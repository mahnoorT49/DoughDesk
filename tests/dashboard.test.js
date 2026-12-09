// Run with: node --test tests/dashboard.test.js
// Tests the full Dashboard + Session flow:
// routes/auth.js -> utils/authHandler.js -> utils/session.js
// routes/dashboard.js -> utils/dashboardHandler.js -> fetch(/api/materials, /api/products, /api/stocklogs)
// -> untouched original CRUD controllers -> services/dashboardService.js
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
import { getSessionEmail, clearSession } from '../utils/session.js';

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

function fakeDatabase({ users = [], materials = [], products = [], logs = [] }) {
	const queries = {};

	User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;
	User.findById = (id) => ({
		select: () => ({
			lean: async () => users.find((u) => String(u._id) === String(id)) || null,
		}),
	});

	Material.find = async (filter) => {
		queries.material = filter;
		return materials.filter((m) => String(m.user) === String(filter.user));
	};

	Product.find = async (filter) => {
		queries.product = filter;
		return products.filter((p) => String(p.user) === String(filter.user));
	};

	StockLog.find = async (filter) => {
		queries.log = filter;
		return logs.filter((l) => String(l.user) === String(filter.user));
	};

	return queries;
}

test('GET /api/dashboard without token returns 401', async () => {
	const s = await startTestServer();
	const res = await fetch(`${s.baseUrl}/api/dashboard`);
	assert.equal(res.status, 401);
	assert.equal((await res.json()).message, 'Please log in');
	s.stop();
});

test('GET /api/dashboard with invalid token returns 401', async () => {
	const s = await startTestServer();
	const res = await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: 'Bearer invalid-token' },
	});
	assert.equal(res.status, 401);
	s.stop();
});

test('POST /api/auth/login saves user email to exported session and GET /api/dashboard returns screenshot data', async () => {
	clearSession();
	const passwordHash = await bcrypt.hash('demo1234', 10);
	const userId = 'u1';

	const queries = fakeDatabase({
		users: [{ _id: userId, name: 'Demo Baker', email: 'demo@doughdesk.test', password: passwordHash }],
		materials: [
			{ _id: 'm1', user: userId, name: 'Butter', unit: 'kg', stock: 0, lowStockLevel: 2 },
			{ _id: 'm2', user: userId, name: 'Flour', unit: 'kg', stock: 20, lowStockLevel: 5 },
			{ _id: 'm3', user: userId, name: 'Sugar', unit: 'kg', stock: 3, lowStockLevel: 5 },
			{ _id: 'm4', user: userId, name: 'Eggs', unit: 'dozen', stock: 4, lowStockLevel: 1 },
			{ _id: 'm99', user: 'other-user', name: 'Other', unit: 'kg', stock: 0, lowStockLevel: 1 },
		],
		products: [
			{ _id: 'p1', user: userId, name: 'Vanilla Cake', stock: 8, production: 8 },
			{ _id: 'p2', user: userId, name: 'Cookies', stock: 0, production: 24 },
		],
		logs: [
			{ _id: 'l2', user: userId, type: 'produce', product: 'p1', quantity: 8, unit: 'piece', note: '', createdAt: '2026-11-25T20:10:00.000Z' },
			{ _id: 'l1', user: userId, type: 'use', material: 'm2', quantity: 2, unit: 'kg', note: '', createdAt: '2026-11-26T14:30:00.000Z' },
		],
	});

	const s = await startTestServer();

	// 1. Login
	const loginRes = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'demo@doughdesk.test', password: 'demo1234' }),
	});
	assert.equal(loginRes.status, 200);
	const loginData = await loginRes.json();
	assert.equal(loginData.user.email, 'demo@doughdesk.test');
	assert.ok(loginData.token);

	// Session module stores and exports the logged-in email
	assert.equal(getSessionEmail(), 'demo@doughdesk.test');

	// 2. Call Dashboard (which internally fetches /api/materials, /api/products, /api/stocklogs)
	const dashRes = await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: `Bearer ${loginData.token}` },
	});
	assert.equal(dashRes.status, 200);
	const d = await dashRes.json();

	assert.equal(d.userEmail, 'demo@doughdesk.test');
	assert.equal(d.materialCount, 4);
	assert.equal(d.productCount, 2);
	assert.deepEqual(d.lowStock, [
		{ _id: 'm3', name: 'Sugar', unit: 'kg', stockQuantity: 3, lowStockLevel: 5 },
	]);
	assert.deepEqual(d.outOfStock, [
		{ _id: 'm1', name: 'Butter', unit: 'kg' },
	]);
	assert.equal(d.recentLogs.length, 2);
	assert.equal(d.recentLogs[0].type, 'use');
	assert.equal(d.recentLogs[0].itemName, 'Flour');
	assert.equal(d.recentLogs[0].quantity, 2);
	assert.equal(d.recentLogs[1].type, 'produce');
	assert.equal(d.recentLogs[1].itemName, 'Vanilla Cake');
	assert.equal(d.recentLogs[1].quantity, 8);

	// Verify pure CRUD controllers filtered by the logged-in user
	assert.deepEqual(queries.material, { user: userId });
	assert.deepEqual(queries.product, { user: userId });
	assert.deepEqual(queries.log, { user: userId });

	s.stop();
});

test('GET /api/dashboard: lowStock and outOfStock never overlap, deleted log items show fallback, max 5 recent logs', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const userId = 'u2';

	fakeDatabase({
		users: [{ _id: userId, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials: [
			{ _id: 'a', user: userId, name: 'Salt', unit: 'kg', stock: 5, lowStockLevel: 5 },
			{ _id: 'b', user: userId, name: 'Yeast', unit: 'g' },
			{ _id: 'c', user: userId, name: 'Oil', unit: 'litre', stock: 2, lowStockLevel: 0 },
		],
		products: [],
		logs: [
			{ _id: '1', user: userId, type: 'use', material: null, quantity: 1, unit: 'kg', createdAt: '2026-11-26T10:00:00.000Z' },
			{ _id: '2', user: userId, type: 'use', material: 'a', quantity: 1, unit: 'kg', createdAt: '2026-11-25T10:00:00.000Z' },
			{ _id: '3', user: userId, type: 'use', material: 'a', quantity: 1, unit: 'kg', createdAt: '2026-11-24T10:00:00.000Z' },
			{ _id: '4', user: userId, type: 'use', material: 'a', quantity: 1, unit: 'kg', createdAt: '2026-11-23T10:00:00.000Z' },
			{ _id: '5', user: userId, type: 'use', material: 'a', quantity: 1, unit: 'kg', createdAt: '2026-11-22T10:00:00.000Z' },
			{ _id: '6', user: userId, type: 'use', material: 'a', quantity: 1, unit: 'kg', createdAt: '2026-11-21T10:00:00.000Z' },
		],
	});

	const s = await startTestServer();
	const loginRes = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'baker@doughdesk.test', password: 'pass123' }),
	});
	const { token } = await loginRes.json();

	const res = await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: `Bearer ${token}` },
	});
	assert.equal(res.status, 200);
	const d = await res.json();

	assert.deepEqual(d.lowStock.map((m) => m.name), ['Salt']);
	assert.deepEqual(d.outOfStock.map((m) => m.name), ['Yeast']);
	assert.equal(d.recentLogs.length, 5);
	assert.equal(d.recentLogs[0].itemName, '(deleted item)');

	s.stop();
});
