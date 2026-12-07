// Run with:  node --test tests/inventory.test.js
// Needs: npm install express mongoose jsonwebtoken   (no database, no internet)
// The real routes, controllers, login check, costing function and models (with their checks) are used.
// Only the database is replaced by small in-memory lists.
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';

import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import InventoryRoutes from '../routes/inventory.js';

// ---------- fake database ----------

let materials = [];
let products = [];
let logs = [];   // oldest first

const matches = (doc, filter) => Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));

// a query you can await (.sort() by name, .limit() and .lean() work like the real ones)
const query = (result, byName = true) => {
	const q = {
		sort: () => { if (byName && Array.isArray(result)) result.sort((a, b) => a.name.localeCompare(b.name)); return q; },
		limit: (n) => query(result.slice(0, n), byName),
		lean: () => query(Array.isArray(result) ? result.map((d) => d.toObject()) : result && result.toObject(), byName),
		then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
	};
	return q;
};

Material.find = (filter) => query(materials.filter((d) => matches(d, filter)));
Material.findOne = (filter) => query(materials.find((d) => matches(d, filter)) || null);
Product.find = (filter) => query(products.filter((d) => matches(d, filter)));
Product.findOne = (filter) => query(products.find((d) => matches(d, filter)) || null);
StockLog.find = (filter) => query(logs.filter((d) => matches(d, filter)).reverse(), false);   // newest first

// save: run the model's own checks (the document is already in the list)
Material.prototype.save = async function () { await this.validate(); return this; };
Product.prototype.save = async function () { await this.validate(); return this; };

// create: run the model's own checks, keep the log (createdAt is set here because there is no real save)
StockLog.create = async (data) => {
	const make = async (d) => {
		const log = new StockLog(d);
		await log.validate();
		log.createdAt = new Date();
		logs.push(log);
		return log;
	};
	if (Array.isArray(data)) {
		const made = [];
		for (const d of data) made.push(await make(d));
		return made;
	}
	return make(data);
};

const USER_A = '6b1700000000000000000001';
const USER_B = '6b1700000000000000000002';

// documents that look like they were loaded from the database (not "new", nothing modified)
const addMaterial = (user, name, unit, price, stockQuantity, extra = {}) => {
	const m = Material.hydrate({
		_id: new mongoose.Types.ObjectId(), user, name, unit, price, purchaseQuantity: 1, stockQuantity,
		lowStockLevel: 0, averageCost: price, ...extra
	});
	materials.push(m);
	return m;
};
const addProduct = (user, name, recipe, extra = {}) => {
	const p = Product.hydrate({
		_id: new mongoose.Types.ObjectId(), user, name, stockQuantity: 0, productionQuantity: 10,
		labourCost: 100, otherCosts: 50, sellingPrice: 40, recipe, ...extra
	});
	products.push(p);
	return p;
};

let flour, sugar, cookies;
beforeEach(() => {
	materials = [];
	products = [];
	logs = [];
	flour = addMaterial(USER_A, 'Flour', 'kg', 200, 5);   // 200 per kg, 5 kg in stock
	sugar = addMaterial(USER_A, 'Sugar', 'kg', 180, 3);   // 180 per kg, 3 kg in stock
	// one batch = 10 cookies = 500 g flour + 0.25 kg sugar
	cookies = addProduct(USER_A, 'Cookies', [
		{ material: flour._id, quantityUsed: 500, unit: 'g' },
		{ material: sugar._id, quantityUsed: 0.25, unit: 'kg' }
	]);
});

// ---------- helpers ----------

const servers = [];
after(() => servers.forEach((server) => { server.closeAllConnections(); server.close(); }));

const tokenFor = (id) => jsonwebtoken.sign({ id }, 'test-secret');

async function startServer() {
	const app = express();
	app.use(express.json());
	app.use('/api/inventory', InventoryRoutes);
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	const base = 'http://localhost:' + server.address().port + '/api/inventory';

	async function call(method, path, body, userId = USER_A) {
		const headers = {};
		if (userId) headers.Authorization = 'Bearer ' + tokenFor(userId);
		if (body) headers['Content-Type'] = 'application/json';
		const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
		return { status: res.status, json: await res.json() };
	}
	return { call, stop: () => server.close() };
}

const stockOf = (m) => materials.find((x) => x._id === m._id).stockQuantity;

// ---------- login ----------

test('every inventory route needs a login', async () => {
	const s = await startServer();
	for (const [method, path] of [['GET', ''], ['POST', '/restock'], ['POST', '/use'], ['POST', '/sell'], ['POST', '/produce']]) {
		const r = await s.call(method, path, method === 'POST' ? {} : undefined, null);
		assert.equal(r.status, 401, method + ' ' + path);
	}
	s.stop();
});

// ---------- the page (GET) ----------

test('GET: materials, products and recent activity for the page; only my data', async () => {
	const s = await startServer();
	addMaterial(USER_B, 'Secret', 'kg', 1, 1);
	addProduct(USER_B, 'Not mine', []);
	await s.call('POST', '/restock', { material: flour._id.toString(), quantity: 1, unit: 'kg', cost: 200 });

	const r = await s.call('GET', '');
	assert.equal(r.status, 200);
	assert.deepEqual(r.json.materials.map((m) => m.name), ['Flour', 'Sugar']);
	assert.equal(r.json.materials[0].stockQuantity, 6);
	assert.equal(r.json.materials[0].averageCost, 200);   // "PKR 200.00 per kg"
	assert.equal(r.json.materials[0].unit, 'kg');

	assert.deepEqual(r.json.products.map((p) => p.name), ['Cookies']);
	// materials 0.5 x 200 + 0.25 x 180 = 145, plus 150 = 295, over 10 units
	assert.equal(r.json.products[0].costPerUnit, 29.5);
	assert.equal(r.json.products[0].sellingPrice, 40);
	assert.equal(r.json.products[0].stockQuantity, 0);

	assert.equal(r.json.logs.length, 1);
	assert.equal(r.json.logs[0].type, 'restock');
	assert.equal(r.json.logs[0].itemName, 'Flour');
	assert.equal(r.json.logs[0].quantity, 1);
	assert.equal(r.json.logs[0].unit, 'kg');
	assert.ok(r.json.logs[0].createdAt);
	s.stop();
});

test('GET: a new user gets empty lists, not an error', async () => {
	const s = await startServer();
	const r = await s.call('GET', '', null, USER_B);
	assert.equal(r.status, 200);
	assert.deepEqual(r.json, { materials: [], products: [], logs: [] });
	s.stop();
});

test('GET: Recent Activity shows the latest 20, newest first', async () => {
	const s = await startServer();
	for (let i = 1; i <= 25; i++) {
		await s.call('POST', '/restock', { material: flour._id.toString(), quantity: i, unit: 'g', cost: 1 });
	}
	const r = await s.call('GET', '');
	assert.equal(r.json.logs.length, 20);
	assert.equal(r.json.logs[0].quantity, 25);
	assert.equal(r.json.logs[19].quantity, 6);
	s.stop();
});

// ---------- Add Stock (restock) ----------

test('restock: adds the stock and blends the cost (weighted average)', async () => {
	const s = await startServer();
	// 5 kg at 200, then 3 kg bought for 750 (250 per kg): (5 x 200 + 750) / 8 = 218.75
	const r = await s.call('POST', '/restock', { material: flour._id.toString(), quantity: 3, unit: 'kg', cost: 750 });
	assert.equal(r.status, 201);
	assert.equal(r.json.material.stockQuantity, 8);
	assert.equal(r.json.material.averageCost, 218.75);
	assert.equal(r.json.log.type, 'restock');
	assert.equal(logs.length, 1);
	s.stop();
});

test('restock: a different unit of the same kind is converted (500 g onto a kg material)', async () => {
	const s = await startServer();
	const r = await s.call('POST', '/restock', { material: flour._id.toString(), quantity: 500, unit: 'g', cost: 100 });
	assert.equal(r.status, 201);
	assert.equal(r.json.material.stockQuantity, 5.5);
	assert.equal(r.json.log.quantity, 500);          // the log keeps what was typed
	assert.equal(r.json.log.unit, 'g');
	assert.equal(r.json.log.quantityInStockUnit, 0.5);
	s.stop();
});

test('restock: wrong input gives an error and changes nothing', async () => {
	const s = await startServer();
	const ok = { material: flour._id.toString(), quantity: 1, unit: 'kg', cost: 100 };
	const cases = [
		[{ unit: 'ml' }, 400, /Wrong unit: Flour is measured in kg/],
		[{ unit: 'cups' }, 400, /Wrong unit/],
		[{ quantity: 0 }, 400, /Quantity must be more than 0/],
		[{ quantity: 'abc' }, 400, /Quantity/],
		[{ cost: -1 }, 400, /Total paid/],
		[{ cost: '' }, 400, /Total paid/],
		[{ material: undefined }, 404, /Material not found/],
		[{ material: '123' }, 404, /Material not found/],
		[{ material: new mongoose.Types.ObjectId().toString() }, 404, /Material not found/]
	];
	for (const [change, status, message] of cases) {
		const r = await s.call('POST', '/restock', { ...ok, ...change });
		assert.equal(r.status, status, JSON.stringify(change));
		assert.match(r.json.message, message);
	}
	// someone else's material
	assert.equal((await s.call('POST', '/restock', ok, USER_B)).status, 404);
	assert.equal((await s.call('POST', '/restock')).status, 404);   // no body
	assert.equal(stockOf(flour), 5);
	assert.equal(logs.length, 0);
	s.stop();
});

// ---------- Record Production ----------

test('produce: adds the products, takes the materials out of stock and logs everything', async () => {
	const s = await startServer();
	// 20 cookies = 2 batches = 1000 g flour (1 kg) and 0.5 kg sugar
	const r = await s.call('POST', '/produce', { product: cookies._id.toString(), quantity: 20 });
	assert.equal(r.status, 201);
	assert.equal(r.json.product.stockQuantity, 20);
	assert.equal(r.json.product.costPerUnit, 29.5);
	assert.equal(r.json.log.type, 'produce');
	assert.equal(r.json.log.itemName, 'Cookies');
	assert.equal(r.json.log.quantity, 20);

	assert.equal(stockOf(flour), 4);
	assert.equal(stockOf(sugar), 2.5);
	assert.equal(products[0].stockQuantity, 20);

	// Recent Activity: production on top, then what was used
	const page = (await s.call('GET', '')).json;
	assert.deepEqual(page.logs.map((l) => l.type), ['produce', 'use', 'use']);
	assert.deepEqual(page.logs.map((l) => l.itemName), ['Cookies', 'Sugar', 'Flour']);
	const flourLog = page.logs[2];
	assert.equal(flourLog.quantity, 1000);   // in the recipe's own unit
	assert.equal(flourLog.unit, 'g');
	assert.equal(page.logs[1].quantity, 0.5);
	assert.equal(page.products[0].stockQuantity, 20);
	s.stop();
});

test('produce: producing twice adds up', async () => {
	const s = await startServer();
	await s.call('POST', '/produce', { product: cookies._id.toString(), quantity: 5 });
	await s.call('POST', '/produce', { product: cookies._id.toString(), quantity: 5 });
	assert.equal(products[0].stockQuantity, 10);
	assert.equal(stockOf(flour), 4.5);   // 5 - 0.25 - 0.25
	s.stop();
});

test('produce: not enough of one material gives 400 and nothing at all changes', async () => {
	const s = await startServer();
	sugar.stockQuantity = 0.1;   // sugar is the one that runs out
	const r = await s.call('POST', '/produce', { product: cookies._id.toString(), quantity: 20 });
	assert.equal(r.status, 400);
	assert.match(r.json.message, /Not enough Sugar in stock: need 0.5 kg, have 0.1 kg/);

	assert.equal(stockOf(flour), 5);   // flour was fine, but it was not taken either
	assert.equal(stockOf(sugar), 0.1);
	assert.equal(products[0].stockQuantity, 0);
	assert.equal(logs.length, 0);
	s.stop();
});

test('produce: exactly the amount in stock is allowed', async () => {
	const s = await startServer();
	flour.stockQuantity = 1;   // 20 cookies need exactly 1 kg
	const r = await s.call('POST', '/produce', { product: cookies._id.toString(), quantity: 20 });
	assert.equal(r.status, 201);
	assert.equal(stockOf(flour), 0);
	s.stop();
});

test('produce: wrong input gives an error and changes nothing', async () => {
	const s = await startServer();
	const id = cookies._id.toString();
	const cases = [
		[{ product: id, quantity: 0 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: -3 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: 1.5 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: 'abc' }, 400, /Quantity must be a whole number/],
		[{ product: id }, 400, /Quantity must be a whole number/],
		[{ quantity: 5 }, 404, /Product not found/],
		[{ product: '123', quantity: 5 }, 404, /Product not found/],
		[{ product: new mongoose.Types.ObjectId().toString(), quantity: 5 }, 404, /Product not found/]
	];
	for (const [body, status, message] of cases) {
		const r = await s.call('POST', '/produce', body);
		assert.equal(r.status, status, JSON.stringify(body));
		assert.match(r.json.message, message);
	}
	assert.equal((await s.call('POST', '/produce', { product: id, quantity: 5 }, USER_B)).status, 404);   // not their product
	assert.equal((await s.call('POST', '/produce')).status, 404);                                          // no body
	assert.equal(stockOf(flour), 5);
	assert.equal(products[0].stockQuantity, 0);
	assert.equal(logs.length, 0);
	s.stop();
});

test('produce: a product with units per batch 0, or a recipe unit that does not fit, gives 400', async () => {
	const s = await startServer();
	const noBatch = addProduct(USER_A, 'No batch', [], { productionQuantity: 0 });
	let r = await s.call('POST', '/produce', { product: noBatch._id.toString(), quantity: 5 });
	assert.equal(r.status, 400);
	assert.match(r.json.message, /Set units per batch for No batch first/);

	const bad = addProduct(USER_A, 'Bad recipe', [{ material: flour._id, quantityUsed: 100, unit: 'ml' }]);
	r = await s.call('POST', '/produce', { product: bad._id.toString(), quantity: 5 });
	assert.equal(r.status, 400);
	assert.match(r.json.message, /Wrong unit for Flour/);

	assert.equal(stockOf(flour), 5);
	assert.equal(logs.length, 0);
	s.stop();
});

test('produce: a product with no recipe just adds stock (one log entry)', async () => {
	const s = await startServer();
	const plain = addProduct(USER_A, 'Plain', []);
	const r = await s.call('POST', '/produce', { product: plain._id.toString(), quantity: 3 });
	assert.equal(r.status, 201);
	assert.equal(r.json.product.stockQuantity, 3);
	assert.equal(logs.length, 1);
	s.stop();
});

// ---------- Use (ingredients used outside a recipe) ----------

test('use: takes the material out of stock and logs it as "Used"', async () => {
	const s = await startServer();
	const r = await s.call('POST', '/use', { material: flour._id.toString(), quantity: 500, unit: 'g', note: 'spilled' });
	assert.equal(r.status, 201);
	assert.equal(r.json.material.stockQuantity, 4.5);   // 5 kg - 500 g
	assert.equal(r.json.log.type, 'use');
	assert.equal(r.json.log.itemName, 'Flour');
	assert.equal(r.json.log.quantity, 500);             // the log keeps what was typed
	assert.equal(r.json.log.unit, 'g');
	assert.equal(r.json.log.note, 'spilled');
	assert.equal(logs[0].quantityInStockUnit, 0.5);

	const page = (await s.call('GET', '')).json;
	assert.equal(page.logs[0].type, 'use');
	assert.equal(page.logs[0].itemName, 'Flour');
	assert.equal(page.materials[0].stockQuantity, 4.5);
	s.stop();
});

test('use: the exact amount in stock is allowed, a note is optional', async () => {
	const s = await startServer();
	const r = await s.call('POST', '/use', { material: sugar._id.toString(), quantity: 3, unit: 'kg' });
	assert.equal(r.status, 201);
	assert.equal(stockOf(sugar), 0);
	s.stop();
});

test('use: wrong input gives an error and changes nothing', async () => {
	const s = await startServer();
	const ok = { material: flour._id.toString(), quantity: 1, unit: 'kg' };
	const cases = [
		[{ quantity: 6 }, 400, /Not enough Flour in stock: need 6 kg, have 5 kg/],
		[{ quantity: 5001, unit: 'g' }, 400, /Not enough Flour in stock: need 5.001 kg, have 5 kg/],
		[{ unit: 'ml' }, 400, /Wrong unit: Flour is measured in kg/],
		[{ unit: 'cups' }, 400, /Wrong unit/],
		[{ unit: undefined }, 400, /Wrong unit/],
		[{ quantity: 0 }, 400, /Quantity must be more than 0/],
		[{ quantity: -1 }, 400, /Quantity must be more than 0/],
		[{ quantity: 'abc' }, 400, /Quantity must be more than 0/],
		[{ material: undefined }, 404, /Material not found/],
		[{ material: '123' }, 404, /Material not found/],
		[{ material: new mongoose.Types.ObjectId().toString() }, 404, /Material not found/]
	];
	for (const [change, status, message] of cases) {
		const r = await s.call('POST', '/use', { ...ok, ...change });
		assert.equal(r.status, status, JSON.stringify(change));
		assert.match(r.json.message, message);
	}
	assert.equal((await s.call('POST', '/use', ok, USER_B)).status, 404);   // someone else's material
	assert.equal((await s.call('POST', '/use')).status, 404);               // no body
	assert.equal(stockOf(flour), 5);
	assert.equal(logs.length, 0);
	s.stop();
});

// ---------- Sell (sold products leave the stock) ----------

test('sell: takes the sold products out of stock and logs it as "Sold"', async () => {
	const s = await startServer();
	cookies.stockQuantity = 20;
	const r = await s.call('POST', '/sell', { product: cookies._id.toString(), quantity: 8, note: 'market stall' });
	assert.equal(r.status, 201);
	assert.equal(r.json.product.stockQuantity, 12);
	assert.equal(r.json.product.costPerUnit, 29.5);
	assert.equal(r.json.log.type, 'sell');
	assert.equal(r.json.log.itemName, 'Cookies');
	assert.equal(r.json.log.quantity, 8);
	assert.equal(r.json.log.note, 'market stall');
	assert.equal(stockOf(flour), 5);   // selling does not touch the materials

	const page = (await s.call('GET', '')).json;
	assert.equal(page.logs[0].type, 'sell');
	assert.equal(page.logs[0].itemName, 'Cookies');
	assert.equal(page.products[0].stockQuantity, 12);
	s.stop();
});

test('sell: the exact amount in stock is allowed, one more is not', async () => {
	const s = await startServer();
	cookies.stockQuantity = 5;
	const tooMany = await s.call('POST', '/sell', { product: cookies._id.toString(), quantity: 6 });
	assert.equal(tooMany.status, 400);
	assert.equal(tooMany.json.message, 'Not enough Cookies in stock: have 5');
	assert.equal(products[0].stockQuantity, 5);
	assert.equal(logs.length, 0);

	assert.equal((await s.call('POST', '/sell', { product: cookies._id.toString(), quantity: 5 })).status, 201);
	assert.equal(products[0].stockQuantity, 0);
	s.stop();
});

test('sell: wrong input gives an error and changes nothing', async () => {
	const s = await startServer();
	cookies.stockQuantity = 10;
	const id = cookies._id.toString();
	const cases = [
		[{ product: id, quantity: 0 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: -2 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: 1.5 }, 400, /Quantity must be a whole number/],
		[{ product: id, quantity: 'abc' }, 400, /Quantity must be a whole number/],
		[{ product: id }, 400, /Quantity must be a whole number/],
		[{ quantity: 1 }, 404, /Product not found/],
		[{ product: '123', quantity: 1 }, 404, /Product not found/],
		[{ product: new mongoose.Types.ObjectId().toString(), quantity: 1 }, 404, /Product not found/]
	];
	for (const [body, status, message] of cases) {
		const r = await s.call('POST', '/sell', body);
		assert.equal(r.status, status, JSON.stringify(body));
		assert.match(r.json.message, message);
	}
	assert.equal((await s.call('POST', '/sell', { product: id, quantity: 1 }, USER_B)).status, 404);   // not their product
	assert.equal((await s.call('POST', '/sell')).status, 404);                                          // no body
	assert.equal(products[0].stockQuantity, 10);
	assert.equal(logs.length, 0);
	s.stop();
});
