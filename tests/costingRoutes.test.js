// Run with: node --test tests/costingRoutes.test.js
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
		materials.filter((m) => !filter?.user || String(m.user) === String(filter.user));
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

test('GET /api/costing and GET /api/costing/:idOrName return cost list and full breakdown by product name', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const userId = '66f000000000000000000001';

	fakeDb({
		users: [{ _id: userId, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials: [
			{ _id: 'm1', user: userId, name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1 },
			{ _id: 'm2', user: userId, name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1 },
			{ _id: 'm3', user: userId, name: 'Eggs', unit: 'dozen', price: 400, purchaseQuantity: 1 },
		],
		products: [
			{
				_id: 'p1',
				user: userId,
				name: 'Vanilla Cake',
				production: 8,
				labourCost: 500,
				otherCost: 200,
				sellingPrice: 251.25,
				recipe: [
					{ material: 'm1', quantity: 1, unit: 'kg' },
					{ material: 'm2', quantity: 0.5, unit: 'kg' },
					{ material: 'm3', quantity: 1, unit: 'dozen' },
				],
			},
			{
				_id: 'p2',
				user: userId,
				name: 'Butter Cookies',
				production: 0,
				labourCost: 1000,
				otherCost: 0,
				sellingPrice: 0,
				recipe: [],
			},
		],
	});

	const s = await startTestServer();
	const token = await loginAs(s.baseUrl, 'baker@doughdesk.test', 'pass123');
	const headers = { Authorization: `Bearer ${token}` };

	// 1. List costing summary
	const listRes = await fetch(`${s.baseUrl}/api/costing`, { headers });
	assert.equal(listRes.status, 200);
	const list = await listRes.json();
	assert.equal(list.length, 2);
	assert.deepEqual(list[0], { _id: 'p2', name: 'Butter Cookies', totalCost: 1000, costPerUnit: null });
	assert.deepEqual(list[1], { _id: 'p1', name: 'Vanilla Cake', totalCost: 1340, costPerUnit: 167.5 });

	// 2. View breakdown by product name in URL params
	const breakdownRes = await fetch(`${s.baseUrl}/api/costing/Vanilla%20Cake`, { headers });
	assert.equal(breakdownRes.status, 200);
	const b = await breakdownRes.json();
	assert.equal(b.product.name, 'Vanilla Cake');
	assert.equal(b.product.productionQuantity, 8);
	assert.equal(b.materialCost, 640);
	assert.equal(b.labourCost, 500);
	assert.equal(b.otherCosts, 200);
	assert.equal(b.totalCost, 1340);
	assert.equal(b.costPerUnit, 167.5);
	assert.equal(b.sellingPrice, 251.25);
	assert.equal(b.profitPerUnit, 83.75);
	assert.equal(b.lines.length, 3);

	// 3. Unknown product -> 404
	const notFound = await fetch(`${s.baseUrl}/api/costing/Missing%20Cake`, { headers });
	assert.equal(notFound.status, 404);

	s.stop();
});
