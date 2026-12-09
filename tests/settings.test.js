// Run with: node --test tests/settings.test.js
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

function fakeDb({ users = [], materials = [], products = [], logs = [] }) {
	User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;
	Material.find = async (filter) =>
		materials.filter((m) => !filter?.user || String(m.user) === String(filter.user));
	Product.find = async (filter) =>
		products.filter((p) => !filter?.user || String(p.user) === String(filter.user));
	StockLog.find = async (filter) =>
		logs.filter((l) => !filter?.user || String(l.user) === String(filter.user));

	const removeByUser = (arr, userId) => {
		for (let i = arr.length - 1; i >= 0; i--) {
			if (String(arr[i].user) === String(userId)) arr.splice(i, 1);
		}
	};
	Material.deleteMany = async (filter) => removeByUser(materials, filter.user);
	Product.deleteMany = async (filter) => removeByUser(products, filter.user);
	StockLog.deleteMany = async (filter) => removeByUser(logs, filter.user);
}

test('Settings: export data and delete all inventory for logged-in user only', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const u1 = '66f000000000000000000001';
	const u2 = '66f000000000000000000002';

	const materials = [
		{ _id: 'm1', user: u1, name: 'Flour', unit: 'kg', price: 200, purchaseQuantity: 1, stock: 12, lowStockLevel: 5 },
		{ _id: 'm2', user: u2, name: 'Other Flour', unit: 'kg', price: 100, purchaseQuantity: 1, stock: 1, lowStockLevel: 1 },
	];
	const products = [
		{
			_id: 'p1',
			user: u1,
			name: 'Vanilla Cake',
			production: 8,
			stock: 4,
			labourCost: 500,
			otherCost: 200,
			sellingPrice: 251.25,
			recipe: [{ material: 'm1', quantity: 1, unit: 'kg' }],
		},
		{ _id: 'p2', user: u2, name: 'Other Cake', production: 1, stock: 1, recipe: [] },
	];
	const logs = [
		{ _id: 'l1', user: u1, type: 'use', material: 'm1', quantity: 2, unit: 'kg', note: 'Batch', createdAt: '2026-11-26T10:00:00.000Z' },
		{ _id: 'l2', user: u2, type: 'use', material: 'm2', quantity: 1, unit: 'kg', note: '', createdAt: '2026-11-26T10:00:00.000Z' },
	];

	fakeDb({
		users: [{ _id: u1, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials,
		products,
		logs,
	});

	const s = await startTestServer();
	const loginRes = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'baker@doughdesk.test', password: 'pass123' }),
	});
	const { token } = await loginRes.json();
	const headers = { Authorization: `Bearer ${token}` };

	// 1. Export data
	const expRes = await fetch(`${s.baseUrl}/api/settings/export`, { headers });
	assert.equal(expRes.status, 200);
	const exp = await expRes.json();
	assert.equal(exp.userEmail, 'baker@doughdesk.test');
	assert.equal(exp.materials.length, 1);
	assert.equal(exp.materials[0].averageCost, 200);
	assert.equal(exp.products.length, 1);
	assert.equal(exp.products[0].recipe[0].material.name, 'Flour');
	assert.equal(exp.logs.length, 1);
	assert.equal(exp.logs[0].itemName, 'Flour');

	// 2. Delete all inventory for u1 (u2 stays untouched)
	const delRes = await fetch(`${s.baseUrl}/api/settings/inventory`, {
		method: 'DELETE',
		headers,
	});
	assert.equal(delRes.status, 200);
	assert.equal(materials.length, 1);
	assert.equal(materials[0].user, u2);
	assert.equal(products.length, 1);
	assert.equal(products[0].user, u2);
	assert.equal(logs.length, 1);
	assert.equal(logs[0].user, u2);

	s.stop();
});
