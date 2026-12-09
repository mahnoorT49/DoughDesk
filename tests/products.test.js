// Run with: node --test tests/products.test.js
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
		products.filter((p) =>
			(!filter?.user || String(p.user) === String(filter.user)) &&
			(!filter?.name || p.name === filter.name)
		);
	Product.exists = async (filter) =>
		products.some((p) =>
			(!filter?.user || String(p.user) === String(filter.user)) &&
			(!filter?.name || p.name === filter.name)
		);
	Product.create = async (doc) => {
		const plain = doc.toObject ? doc.toObject() : doc;
		const saved = { ...plain, _id: String(plain._id || `66f00000000000000000020${products.length + 1}`) };
		products.push(saved);
		return saved;
	};
	Product.findOneAndUpdate = async (filter, update) => {
		const item = products.find((p) => String(p.user) === String(filter.user) && p.name === filter.name);
		if (item && update?.$set) Object.assign(item, update.$set);
		return item || null;
	};
	Product.findOneAndDelete = async (filter) => {
		const idx = products.findIndex((p) => String(p.user) === String(filter.user) && p.name === filter.name);
		if (idx === -1) return null;
		return products.splice(idx, 1)[0];
	};
}

async function loginAs(baseUrl, email, password) {
	const res = await fetch(`${baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email, password }),
	});
	return (await res.json()).token;
}

test('GET /api/products/units?unit=kg returns interchangeable weight units', async () => {
	const s = await startTestServer();
	const res = await fetch(`${s.baseUrl}/api/products/units?unit=kg`);
	assert.equal(res.status, 200);
	const data = await res.json();
	assert.equal(data.category, 'weight');
	assert.deepEqual(data.units, ['kg', 'g', 'lb', 'oz']);
	s.stop();
});

test('POST, GET list, GET detail (by name & id), PUT (by name), DELETE (by name) /api/products', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const userId = '66f000000000000000000001';
	const materials = [
		{ _id: '66f000000000000000000101', user: userId, name: 'Flour', unit: 'kg', price: 200, purchaseQuantity: 1, stock: 20 },
		{ _id: '66f000000000000000000102', user: userId, name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1, stock: 3 },
	];
	const products = [];

	fakeDb({
		users: [{ _id: userId, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials,
		products,
	});

	const s = await startTestServer();
	const token = await loginAs(s.baseUrl, 'baker@doughdesk.test', 'pass123');
	const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

	// 1. Register product (Flour 500 g, Sugar 2.204623 lb = ~1 kg)
	const createRes = await fetch(`${s.baseUrl}/api/products`, {
		method: 'POST',
		headers,
		body: JSON.stringify({
			name: 'Vanilla Cake',
			productionQuantity: 8,
			labourCost: 300,
			otherCosts: 150,
			profitPercentage: 50,
			recipe: [
				{ material: 'Flour', quantityUsed: 500, unit: 'g' },
				{ material: '66f000000000000000000102', quantityUsed: 2.204623, unit: 'lb' },
			],
		}),
	});
	assert.equal(createRes.status, 201);
	const created = await createRes.json();
	// Material cost = (0.5 * 200) + (1 * 180) = 280; total = 280 + 300 + 150 = 730; / 8 = 91.25
	// Selling price at 50% margin = (100 * 91.25) / (100 - 50) = 182.5
	assert.equal(created.product.name, 'Vanilla Cake');
	assert.equal(created.product.stockQuantity, 0);
	assert.equal(created.product.productionQuantity, 8);
	assert.equal(created.product.costPerUnit, 91.25);
	assert.equal(created.product.sellingPrice, 182.5);
	assert.equal(created.product.profitPercentage, 50);
	assert.deepEqual(created.product.recipe[1].interchangeableUnits, ['kg', 'g', 'lb', 'oz']);

	// 2. List view
	const listRes = await fetch(`${s.baseUrl}/api/products`, { headers });
	assert.equal(listRes.status, 200);
	const list = await listRes.json();
	assert.equal(list.length, 1);
	assert.equal(list[0].name, 'Vanilla Cake');
	assert.equal(list[0].costPerUnit, 91.25);
	assert.equal(list[0].sellingPrice, 182.5);

	// 3. View detail by name in URL
	const detailByName = await fetch(`${s.baseUrl}/api/products/Vanilla%20Cake`, { headers });
	assert.equal(detailByName.status, 200);
	const detail = await detailByName.json();
	assert.equal(detail.recipe[0].material.name, 'Flour');
	assert.equal(detail.recipe[1].material.name, 'Sugar');
	assert.equal(detail.recipe[1].unit, 'lb');

	// 4. Edit by name in URL (ignoring stockQuantity if passed)
	const editRes = await fetch(`${s.baseUrl}/api/products/Vanilla%20Cake`, {
		method: 'PUT',
		headers,
		body: JSON.stringify({
			name: 'Classic Vanilla Cake',
			labourCost: 400,
			stock: 999,
		}),
	});
	assert.equal(editRes.status, 200);
	const edited = await editRes.json();
	assert.equal(edited.product.name, 'Classic Vanilla Cake');
	assert.equal(edited.product.labourCost, 400);
	assert.equal(edited.product.stockQuantity, 0);

	// 5. Delete by new name in URL
	const delRes = await fetch(`${s.baseUrl}/api/products/Classic%20Vanilla%20Cake`, {
		method: 'DELETE',
		headers,
	});
	assert.equal(delRes.status, 200);

	const listAfter = await (await fetch(`${s.baseUrl}/api/products`, { headers })).json();
	assert.equal(listAfter.length, 0);

	s.stop();
});
