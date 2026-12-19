// Run with: node --test tests/inventory.test.js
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
		materials.filter((m) =>
			(!filter?.user || String(m.user) === String(filter.user)) &&
			(!filter?.name || m.name === filter.name)
		);
	Material.exists = async (filter) =>
		materials.some((m) =>
			(!filter?.user || String(m.user) === String(filter.user)) &&
			(!filter?.name || m.name === filter.name)
		);
	Material.findOneAndUpdate = async (filter, update) => {
		const item = materials.find((m) => String(m.user) === String(filter.user) && m.name === filter.name);
		if (item && update?.$set) Object.assign(item, update.$set);
		return item || null;
	};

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
	Product.findOneAndUpdate = async (filter, update) => {
		const item = products.find((p) => String(p.user) === String(filter.user) && p.name === filter.name);
		if (item && update?.$set) Object.assign(item, update.$set);
		return item || null;
	};

	StockLog.find = async (filter) =>
		logs.filter((l) => !filter?.user || String(l.user) === String(filter.user));
	StockLog.create = async (doc) => {
		const plain = doc.toObject ? doc.toObject() : doc;
		const saved = {
			...plain,
			_id: `66f00000000000000000030${logs.length + 1}`,
			createdAt: new Date().toISOString(),
		};
		logs.push(saved);
		return saved;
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

test('Inventory: restock (unit conversion + weighted avg), produce (costing check + wastage), and sell', async () => {
	const passwordHash = await bcrypt.hash('pass123', 10);
	const userId = '66f000000000000000000001';
	const materials = [
		{ _id: '66f000000000000000000101', user: userId, name: 'Flour', unit: 'kg', price: 200, purchaseQuantity: 1, stock: 1, lowStockLevel: 2 },
		{ _id: '66f000000000000000000102', user: userId, name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1, stock: 5, lowStockLevel: 2 },
		{ _id: '66f000000000000000000103', user: userId, name: 'Butter', unit: 'kg', price: 1800, purchaseQuantity: 1, stock: 2, lowStockLevel: 1 },
	];
	const products = [
		{
			_id: '66f000000000000000000201',
			user: userId,
			name: 'Vanilla Cake',
			production: 8,
			stock: 2,
			labourCost: 300,
			otherCost: 150,
			sellingPrice: 250,
			recipe: [
				{ material: '66f000000000000000000101', quantity: 500, unit: 'g' },
				{ material: '66f000000000000000000102', quantity: 250, unit: 'g' },
			],
		},
	];
	const logs = [];

	fakeDb({
		users: [{ _id: userId, name: 'Baker', email: 'baker@doughdesk.test', password: passwordHash }],
		materials,
		products,
		logs,
	});

	const s = await startTestServer();
	const token = await loginAs(s.baseUrl, 'baker@doughdesk.test', 'pass123');
	const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

	// 1. GET /api/inventory shows interchangeable units & recipeMaterials for wastage dropdown
	const invRes = await fetch(`${s.baseUrl}/api/inventory`, { headers });
	assert.equal(invRes.status, 200);
	const inv = await invRes.json();
	assert.equal(inv.materials.length, 3);
	const sugarRow = inv.materials.find((m) => m.name === 'Sugar');
	assert.deepEqual(sugarRow.interchangeableUnits, ['kg', 'g', 'lb', 'oz']);
	assert.deepEqual(inv.products[0].recipeMaterials.map((r) => r.name), ['Flour', 'Sugar']);

	// 2. Restock Sugar: 500 g for 110 PKR -> converts to 0.5 kg, stock = 5.5, avg = (5*180 + 110)/5.5 = 183.64
	const restockRes = await fetch(`${s.baseUrl}/api/inventory/restock`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ material: 'Sugar', quantity: 500, unit: 'g', cost: 110 }),
	});
	assert.equal(restockRes.status, 200);
	const restocked = await restockRes.json();
	assert.equal(restocked.addedInBaseUnit, 0.5);
	assert.equal(restocked.material.stockQuantity, 5.5);
	assert.equal(restocked.material.averageCost, 183.64);
	assert.equal(restocked.log.type, 'restock');
	assert.equal(logs.length, 1);

	// 3. Produce fails if recipe + wastage exceeds available stock (Flour has 1 kg; 8 cakes need 0.5 kg + 600 g waste = 1.1 kg)
	const badProduce = await fetch(`${s.baseUrl}/api/inventory/produce`, {
		method: 'POST',
		headers,
		body: JSON.stringify({
			product: 'Vanilla Cake',
			quantity: 8,
			hasWastage: true,
			wastage: [{ material: 'Flour', quantity: 600, unit: 'g' }],
		}),
	});
	assert.equal(badProduce.status, 400);
	assert.equal(materials[0].stock, 1); // untouched!

	// 4. Produce fails if wastage material isn't in product recipe (Butter is not in Vanilla Cake recipe)
	const badWasteMat = await fetch(`${s.baseUrl}/api/inventory/produce`, {
		method: 'POST',
		headers,
		body: JSON.stringify({
			product: 'Vanilla Cake',
			quantity: 8,
			hasWastage: true,
			wastage: [{ material: 'Butter', quantity: 100, unit: 'g' }],
		}),
	});
	assert.equal(badWasteMat.status, 400);

	// 5. Produce succeeds with valid wastage (0.5 kg Flour used + 100 g Flour wasted = 0.6 kg deducted -> 0.4 kg left)
	const produceRes = await fetch(`${s.baseUrl}/api/inventory/produce`, {
		method: 'POST',
		headers,
		body: JSON.stringify({
			product: 'Vanilla Cake',
			quantity: 8,
			hasWastage: true,
			wastage: [{ material: 'Flour', quantity: 100, unit: 'g' }],
		}),
	});
	assert.equal(produceRes.status, 201);
	const produced = await produceRes.json();
	assert.equal(produced.product.stockQuantity, 10); // 2 + 8
	assert.equal(materials[0].stock, 0.4); // 1 - 0.6
	assert.equal(materials[1].stock, 5.25); // 5.5 - 0.25
	assert.equal(logs.length, 5); // 1 restock + 2 recipe 'use' + 1 wastage 'use' + 1 'produce'

	// 6. Sell fails if quantity > stock
	const badSell = await fetch(`${s.baseUrl}/api/inventory/sell`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ product: 'Vanilla Cake', quantity: 20 }),
	});
	assert.equal(badSell.status, 400);

	// 7. Sell succeeds and subtracts from product stock + records 'sell' log
	const sellRes = await fetch(`${s.baseUrl}/api/inventory/sell`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ product: 'Vanilla Cake', quantity: 3 }),
	});
	assert.equal(sellRes.status, 200);
	const sold = await sellRes.json();
	assert.equal(sold.product.stockQuantity, 7); // 10 - 3
	assert.equal(sold.log.type, 'sell');
	assert.equal(logs.length, 6); // + 1 'sell'

	// 8. GET /api/inventory returns all 6 StockLog entries in Recent Activity
	const invAfter = await (await fetch(`${s.baseUrl}/api/inventory`, { headers })).json();
	assert.equal(invAfter.logs.length, 6);

	s.stop();
});
