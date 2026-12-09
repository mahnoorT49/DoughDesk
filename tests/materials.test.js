// Run with: node --test tests/materials.test.js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.JWT_SECRET = 'test-secret';
process.env.DEV_AUTO_LOGIN = 'false';

import { createApp } from '../server.js';
import User from '../models/User.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';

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

function fakeDb({ users = [], materials = [], products = [] }) {
	User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;

	Material.find = async (filter) =>
		materials.filter((m) =>
			(!filter?.user || String(m.user) === String(filter.user)) &&
			(!filter?.name || m.name === filter.name)
		);
	Material.exists = async (filter) =>
		materials.some((m) =>
			(!filter?.user || String(m.user) === String(filter.user)) &&
			(!filter?.name || m.name === filter.name)
		);
	Material.create = async (doc) => {
		const plain = doc.toObject ? doc.toObject() : doc;
		const saved = { ...plain, _id: String(plain._id || `m${materials.length + 1}`) };
		materials.push(saved);
		return saved;
	};
	Material.findOneAndUpdate = async (filter, update) => {
		const item = materials.find((m) => String(m.user) === String(filter.user) && m.name === filter.name);
		if (item && update?.$set) Object.assign(item, update.$set);
		return item || null;
	};
	Material.findOneAndDelete = async (filter) => {
		const idx = materials.findIndex((m) => String(m.user) === String(filter.user) && m.name === filter.name);
		if (idx === -1) return null;
		return materials.splice(idx, 1)[0];
	};

	Product.find = async (filter) =>
		products.filter((p) => !filter?.user || String(p.user) === String(filter.user));
}

async function loginAs(baseUrl, email, password) {
	const res = await fetch(`${baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email, password }),
	});
	return (await res.json()).token;
}

test('GET /api/materials/units returns weight, volume, and units categories', async () => {
	const s = await startTestServer();
	const res = await fetch(`${s.baseUrl}/api/materials/units`);
	assert.equal(res.status, 200);
	const data = await res.json();

	assert.deepEqual(data.map.weight, ['kg', 'g', 'lb', 'oz']);
	assert.deepEqual(data.map.volume, ['l', 'ml']);
	assert.deepEqual(data.map.units, ['unit', 'dozen']);
	assert.equal(data.categories.length, 3);
	s.stop();
});

test('POST, GET, PUT (by name or id, only 3 fields), and DELETE /api/materials work end-to-end', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const userId = '66f000000000000000000001';
	const materials = [];
	const products = [];

	fakeDb({
		users: [{ _id: userId, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials,
		products,
	});

	const s = await startTestServer();
	const token = await loginAs(s.baseUrl, 'baker@doughdesk.test', 'pass123');
	const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

	// 1. Register material with only name, unit, lowStockLevel
	const createRes = await fetch(`${s.baseUrl}/api/materials`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ name: 'Milk', unit: 'ml', lowStockLevel: 500 }),
	});
	assert.equal(createRes.status, 201);
	const created = await createRes.json();
	assert.equal(created.material.name, 'Milk');
	assert.equal(created.material.unit, 'ml');
	assert.equal(created.material.unitCategory, 'volume');
	assert.equal(created.material.lowStockLevel, 500);
	assert.equal(created.material.stockQuantity, 0);

	// 2. Edit by selected name (body.currentName) -> resolves to id/name and updates only the 3 fields
	const editByNameRes = await fetch(`${s.baseUrl}/api/materials`, {
		method: 'PUT',
		headers,
		body: JSON.stringify({ currentName: 'Milk', name: 'Whole Milk', unit: 'l', lowStockLevel: 2, stock: 999 }),
	});
	assert.equal(editByNameRes.status, 200);
	const edited1 = await editByNameRes.json();
	assert.equal(edited1.material.name, 'Whole Milk');
	assert.equal(edited1.material.unit, 'l');
	assert.equal(edited1.material.lowStockLevel, 2);
	assert.equal(edited1.material.stockQuantity, 0);

	// 3. Edit by :id -> also works cleanly
	const editByIdRes = await fetch(`${s.baseUrl}/api/materials/${created.material._id}`, {
		method: 'PUT',
		headers,
		body: JSON.stringify({ lowStockLevel: 3 }),
	});
	assert.equal(editByIdRes.status, 200);
	const edited2 = await editByIdRes.json();
	assert.equal(edited2.material.lowStockLevel, 3);

	// 4. List materials
	const listRes = await fetch(`${s.baseUrl}/api/materials`, { headers });
	assert.equal(listRes.status, 200);
	const list = await listRes.json();
	assert.equal(list.length, 1);
	assert.equal(list[0].name, 'Whole Milk');

	// 5. Block delete if used in a product recipe
	products.push({ _id: 'p1', user: userId, name: 'Custard', recipe: [{ material: created.material._id, quantity: 1, unit: 'l' }] });
	const blockedDel = await fetch(`${s.baseUrl}/api/materials?name=Whole%20Milk`, {
		method: 'DELETE',
		headers,
	});
	assert.equal(blockedDel.status, 409);

	// 6. Remove recipe usage and delete cleanly
	products.length = 0;
	const delRes = await fetch(`${s.baseUrl}/api/materials/${created.material._id}`, {
		method: 'DELETE',
		headers,
	});
	assert.equal(delRes.status, 200);

	const listAfter = await (await fetch(`${s.baseUrl}/api/materials`, { headers })).json();
	assert.equal(listAfter.length, 0);

	s.stop();
});
