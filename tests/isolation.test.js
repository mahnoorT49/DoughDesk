// Run with: node --test tests/isolation.test.js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.JWT_SECRET = 'test-secret';
process.env.DEV_AUTO_LOGIN = 'false';

import { createApp } from '../server.js';
import User from '../models/User.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import CrudRoutes from '../routes/crud.js';
import { clearSession } from '../utils/session.js';

const servers = [];
after(() => {
	servers.forEach((server) => {
		server.closeAllConnections();
		server.close();
	});
});

async function startTestServer() {
	const app = createApp();
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	return {
		baseUrl: `http://localhost:${server.address().port}`,
		stop: () => server.close(),
	};
}

test('User isolation & per-user session: /api/crud not public, ?user= cannot leak other user data, concurrent bakeryNames stay isolated', async () => {
	clearSession();
	const hash = await bcrypt.hash('pass123', 10);
	const userA = { _id: '66f0000000000000000000a1', name: 'Alice', email: 'alice@test.com', bakeryName: 'Coffee Castle', password: hash };
	const userB = { _id: '66f0000000000000000000b2', name: 'Bob', email: 'bob@test.com', bakeryName: 'Sweet Crust', password: hash };
	const users = [userA, userB];

	const materials = [
		{ _id: 'mA', user: userA._id, name: 'Alice Flour', unit: 'kg', stock: 5 },
		{ _id: 'mB', user: userB._id, name: 'Bob Sugar', unit: 'kg', stock: 2 },
	];
	const logs = [
		{ _id: 'lA', user: userA._id, type: 'use', material: 'mA', quantity: 1, unit: 'kg', createdAt: new Date().toISOString() },
		{ _id: 'lB', user: userB._id, type: 'use', material: 'mB', quantity: 1, unit: 'kg', createdAt: new Date().toISOString() },
	];

	User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;
	User.findById = (id) => {
		const user = users.find((u) => String(u._id) === String(id)) || null;
		const q = { select: () => q, lean: async () => user, then: (r, j) => Promise.resolve(user).then(r, j) };
		return q;
	};
	Material.find = async (filter) => materials.filter((m) => String(m.user) === String(filter.user));
	Product.find = async () => [];
	StockLog.find = async (filter) => logs.filter((l) => String(l.user) === String(filter.user));

	const s = await startTestServer();

	// 1. Both users log in back-to-back
	const loginA = await (await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'alice@test.com', password: 'pass123' }),
	})).json();
	const loginB = await (await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'bob@test.com', password: 'pass123' }),
	})).json();

	// 2. Public /api/crud is unmounted -> 404
	const pubCrud = await fetch(`${s.baseUrl}/api/crud/materials?user=${userB._id}`, {
		headers: { Authorization: `Bearer ${loginA.token}` },
	});
	assert.equal(pubCrud.status, 404);

	// 3. Even if CrudRoutes is called directly with Bob's ?user=, Alice's JWT overrides it
	const directResult = await new Promise((resolve, reject) => {
		const res = {
			status() { return this; },
			send: resolve,
			json: resolve,
		};
		CrudRoutes.handle(
			{
				method: 'GET',
				url: `/materials?user=${userB._id}`,
				headers: { authorization: `Bearer ${loginA.token}` },
				query: { user: userB._id },
				params: {},
			},
			res,
			reject
		);
	});
	assert.equal(directResult.length, 1);
	assert.equal(directResult[0].name, 'Alice Flour');

	// 4. /api/stocklogs?user=<Bob> only returns Alice's logs
	const stockLogsRes = await fetch(`${s.baseUrl}/api/stocklogs?user=${userB._id}`, {
		headers: { Authorization: `Bearer ${loginA.token}` },
	});
	const aliceLogs = await stockLogsRes.json();
	assert.equal(aliceLogs.length, 1);
	assert.equal(aliceLogs[0]._id, 'lA');

	// 5. Alice and Bob see their OWN bakeryName on Dashboard even after Bob logged in last
	const dashA = await (await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: `Bearer ${loginA.token}` },
	})).json();
	const dashB = await (await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: `Bearer ${loginB.token}` },
	})).json();

	assert.equal(dashA.bakeryName, 'Coffee Castle');
	assert.equal(dashA.title, 'Coffee Castle at a glance');
	assert.equal(dashB.bakeryName, 'Sweet Crust');
	assert.equal(dashB.title, 'Sweet Crust at a glance');

	s.stop();
});
