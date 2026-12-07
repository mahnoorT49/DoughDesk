// Run with:  node --test tests/products.test.js
// Needs: npm install express mongoose jsonwebtoken   (no database, no internet)
// The real routes, controller, login check, costing function and models (with their checks) are used.
// Only the database is replaced by small in-memory lists.
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';

import Material from '../models/Material.js';
import Product from '../models/Product.js';
import ProductRoutes from '../routes/product.js';

// ---------- fake database ----------

let materials = [];   // saved materials (real Material documents)
let products = [];    // saved products (real Product documents)

const matches = (doc, filter) => Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));

// a query you can await (.sort() and .lean() work like the real ones)
const query = (result) => {
	const q = {
		sort: () => { if (Array.isArray(result)) result.sort((a, b) => a.name.localeCompare(b.name)); return q; },
		lean: () => query(Array.isArray(result) ? result.map((d) => d.toObject()) : result && result.toObject()),
		then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
	};
	return q;
};

Material.find = (filter) => query(materials.filter((d) => matches(d, filter)));
Product.find = (filter) => query(products.filter((d) => matches(d, filter)));
Product.findOne = (filter) => query(products.find((d) => matches(d, filter)) || null);
Product.deleteMany = async (filter) => { products = products.filter((d) => !matches(d, filter)); };

// save: run the model's own checks, refuse a duplicate name for the same user (like the unique index)
Product.prototype.save = async function () {
	await this.validate();
	const clash = products.find((d) => d !== this && String(d.user) === String(this.user) && d.name === this.name);
	if (clash) throw Object.assign(new Error('duplicate key'), { code: 11000 });
	if (!products.includes(this)) products.push(this);
	return this;
};
Product.prototype.deleteOne = async function () {
	products = products.filter((d) => d !== this);
};

const USER_A = '6b1700000000000000000001';
const USER_B = '6b1700000000000000000002';

// adds a material straight into the fake database
const addMaterial = (user, extra) => {
	const m = new Material({ user, name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1, ...extra });
	materials.push(m);
	return m;
};

let flour, sugar;
beforeEach(() => {
	materials = [];
	products = [];
	flour = addMaterial(USER_A, { name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1 });   // 150 per kg
	sugar = addMaterial(USER_A, { name: 'Sugar', unit: 'kg', price: 200, purchaseQuantity: 1 });   // 200 per kg
});

// ---------- helpers ----------

const servers = [];
after(() => servers.forEach((server) => { server.closeAllConnections(); server.close(); }));

const tokenFor = (id) => jsonwebtoken.sign({ id }, 'test-secret');

async function startServer() {
	const app = express();
	app.use(express.json());
	app.use('/api/products', ProductRoutes);
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	const base = 'http://localhost:' + server.address().port + '/api/products';

	async function call(method, path, body, userId = USER_A) {
		const headers = {};
		if (userId) headers.Authorization = 'Bearer ' + tokenFor(userId);
		if (body) headers['Content-Type'] = 'application/json';
		const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
		return { status: res.status, json: await res.json() };
	}
	return { call, stop: () => server.close() };
}

// exactly what the Add Product form sends (the worked example: total 275, 10 units, 27.5 each)
const formBody = (extra = {}) => ({
	name: 'Cookies', stockQuantity: 0, productionQuantity: 10, labourCost: 100, otherCosts: 50, profitPercentage: 20,
	recipe: [
		{ material: flour._id.toString(), quantityUsed: 500, unit: 'g' },     // 0.5 kg x 150 = 75
		{ material: sugar._id.toString(), quantityUsed: 0.25, unit: 'kg' }    // 0.25 kg x 200 = 50
	],
	...extra
});

// ---------- login ----------

test('every products route needs a login', async () => {
	const s = await startServer();
	const id = new mongoose.Types.ObjectId().toString();
	for (const [method, path] of [['GET', ''], ['GET', '/' + id], ['POST', ''], ['PUT', '/' + id], ['DELETE', '/' + id]]) {
		const r = await s.call(method, path, method === 'POST' ? formBody() : undefined, null);
		assert.equal(r.status, 401, method + ' ' + path);
	}
	s.stop();
});

// ---------- add (the Add Product form) ----------

test('POST: saves the product, works out the cost per unit and the selling price', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', formBody({ name: '  Cookies  ' }));
	assert.equal(r.status, 201);
	assert.equal(r.json.name, 'Cookies');               // spaces trimmed
	assert.equal(r.json.costPerUnit, 27.5);             // (75 + 50 + 100 + 50) / 10
	assert.equal(r.json.profitPercentage, 20);
	assert.equal(r.json.sellingPrice, 34.38);           // 27.5 x 100 / (100 - 20) = 34.375
	assert.equal(r.json.stockQuantity, 0);
	assert.equal(r.json.recipe.length, 2);
	assert.equal(r.json.recipe[0].material.name, 'Flour');   // names, not just ids
	assert.equal(r.json.recipe[0].unit, 'g');
	assert.equal(r.json.__v, undefined);
	assert.equal(products.length, 1);
	s.stop();
});

test('POST: labour, other costs, stock and profit are optional and default to 0; a recipe can be empty', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', { name: 'Plain', productionQuantity: 4 });
	assert.equal(r.status, 201);
	assert.equal(r.json.labourCost, 0);
	assert.equal(r.json.otherCosts, 0);
	assert.equal(r.json.stockQuantity, 0);
	assert.deepEqual(r.json.recipe, []);
	assert.equal(r.json.costPerUnit, 0);
	s.stop();
});

test('POST: the owner is the logged-in user, even if the body says someone else', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', formBody({ user: USER_B }));
	assert.equal(r.status, 201);
	assert.equal(r.json.user, USER_A);
	assert.equal((await s.call('GET', '', null, USER_B)).json.length, 0);
	s.stop();
});

test('POST: wrong input gives 400 with a readable message, and nothing is saved', async () => {
	const s = await startServer();
	const cases = [
		[{ name: '' }, /Name is required/],
		[{ name: '   ' }, /Name is required/],
		[{ productionQuantity: 0 }, /Units per batch/],
		[{ productionQuantity: -2 }, /Units per batch/],
		[{ productionQuantity: '' }, /Units per batch/],
		[{ productionQuantity: 'abc' }, /Units per batch/],
		[{ labourCost: -1 }, /Labour cost/],
		[{ otherCosts: 'abc' }, /Other costs/],
		[{ stockQuantity: -1 }, /Stock quantity/],
		[{ profitPercentage: -5 }, /Profit percentage/],
		[{ profitPercentage: 100 }, /Profit percentage/],
		[{ recipe: 'flour' }, /Recipe must be a list/],
		[{ recipe: [{ material: 'nope', quantityUsed: 1, unit: 'kg' }] }, /material in the recipe was not found/],
		[{ recipe: [{ material: new mongoose.Types.ObjectId().toString(), quantityUsed: 1, unit: 'kg' }] }, /material in the recipe was not found/],
		[{ recipe: [{ material: flour._id.toString(), quantityUsed: 0, unit: 'kg' }] }, /Flour: quantity must be more than 0/],
		[{ recipe: [{ material: flour._id.toString(), quantityUsed: 'x', unit: 'kg' }] }, /Flour: quantity/],
		[{ recipe: [{ material: flour._id.toString(), quantityUsed: 1, unit: 'cups' }] }, /Flour: unit must match kg/],
		[{ recipe: [{ material: flour._id.toString(), quantityUsed: 1, unit: 'ml' }] }, /Flour: unit must match kg/],
		[{ recipe: [{ material: flour._id.toString(), quantityUsed: 1, unit: 'kg' }, { material: flour._id.toString(), quantityUsed: 2, unit: 'g' }] }, /only be used once/]
	];
	for (const [change, message] of cases) {
		const r = await s.call('POST', '', formBody(change));
		assert.equal(r.status, 400, JSON.stringify(change));
		assert.match(r.json.message, message);
	}
	assert.equal(products.length, 0);
	s.stop();
});

test('POST: a recipe cannot use another user\'s material', async () => {
	const s = await startServer();
	const theirs = addMaterial(USER_B, { name: 'Secret', unit: 'kg' });
	const r = await s.call('POST', '', formBody({ recipe: [{ material: theirs._id.toString(), quantityUsed: 1, unit: 'kg' }] }));
	assert.equal(r.status, 400);
	assert.match(r.json.message, /not found/);
	s.stop();
});

test('POST: a request with no body gives 400 and does not crash the server', async () => {
	const s = await startServer();
	const r = await s.call('POST', '');
	assert.equal(r.status, 400);
	assert.equal((await s.call('GET', '')).status, 200);   // still alive
	s.stop();
});

test('POST: a duplicate name gives 409; another user can reuse the name', async () => {
	const s = await startServer();
	assert.equal((await s.call('POST', '', formBody())).status, 201);

	const dup = await s.call('POST', '', formBody());
	assert.equal(dup.status, 409);
	assert.equal(dup.json.message, 'A product called "Cookies" already exists');

	const theirFlour = addMaterial(USER_B, { name: 'Flour' });
	const other = await s.call('POST', '', formBody({ recipe: [{ material: theirFlour._id.toString(), quantityUsed: 1, unit: 'kg' }] }), USER_B);
	assert.equal(other.status, 201);
	s.stop();
});

// ---------- list (the Products table) ----------

test('GET list: only my products, sorted by name, with the columns the table needs', async () => {
	const s = await startServer();
	await s.call('POST', '', formBody({ name: 'Cookies' }));
	await s.call('POST', '', formBody({ name: 'Brownies', stockQuantity: 12 }));
	const theirs = addMaterial(USER_B, { name: 'Flour' });
	await s.call('POST', '', formBody({ name: 'Secret', recipe: [{ material: theirs._id.toString(), quantityUsed: 1, unit: 'kg' }] }), USER_B);

	const r = await s.call('GET', '');
	assert.equal(r.status, 200);
	assert.deepEqual(r.json.map((p) => p.name), ['Brownies', 'Cookies']);
	assert.equal(r.json[0].stockQuantity, 12);       // "Quantity"
	assert.equal(r.json[0].costPerUnit, 27.5);       // "Cost"
	assert.equal(r.json[0].sellingPrice, 34.38);     // "Price"
	assert.equal(r.json[0].productionQuantity, 10);
	assert.ok(r.json[0]._id);
	s.stop();
});

test('GET list: a new user gets an empty list', async () => {
	const s = await startServer();
	const r = await s.call('GET', '', null, USER_B);
	assert.equal(r.status, 200);
	assert.deepEqual(r.json, []);
	s.stop();
});

test('GET list: the cost follows the current material price', async () => {
	const s = await startServer();
	await s.call('POST', '', formBody());
	flour.price = 300;   // flour doubles: 0.5 kg now costs 150, so the batch costs 350
	flour.averageCost = 300;
	const r = await s.call('GET', '');
	assert.equal(r.json[0].costPerUnit, 35);
	s.stop();
});

// ---------- read one (the View page) ----------

test('GET one: my product works with material names; someone else\'s, an unknown id and a bad id give 404', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	const r = await s.call('GET', '/' + mine._id);
	assert.equal(r.status, 200);
	assert.equal(r.json.name, 'Cookies');
	assert.equal(r.json.recipe[1].material.name, 'Sugar');
	assert.equal(r.json.recipe[1].quantityUsed, 0.25);
	assert.equal(r.json.costPerUnit, 27.5);

	assert.equal((await s.call('GET', '/' + mine._id, null, USER_B)).status, 404);
	assert.equal((await s.call('GET', '/' + new mongoose.Types.ObjectId())).status, 404);
	const bad = await s.call('GET', '/123');
	assert.equal(bad.status, 404);
	assert.equal(bad.json.message, 'Product not found');
	s.stop();
});

// ---------- edit ----------

test('PUT: changes the product and recalculates; stock is kept when the body has none', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody({ stockQuantity: 7 }))).json;

	const body = formBody({ name: 'Big Cookies', productionQuantity: 5, profitPercentage: 50 });
	delete body.stockQuantity;
	const r = await s.call('PUT', '/' + mine._id, body);
	assert.equal(r.status, 200);
	assert.equal(r.json._id, mine._id);
	assert.equal(r.json.name, 'Big Cookies');
	assert.equal(r.json.costPerUnit, 55);              // 275 / 5
	assert.equal(r.json.sellingPrice, 110);            // 55 x 100 / 50
	assert.equal(r.json.stockQuantity, 7);             // not reset
	assert.equal(products.length, 1);
	s.stop();
});

test('PUT: someone else\'s product gives 404; bad input gives 400 and changes nothing; a taken name gives 409', async () => {
	const s = await startServer();
	const cookies = (await s.call('POST', '', formBody())).json;
	await s.call('POST', '', formBody({ name: 'Brownies' }));

	assert.equal((await s.call('PUT', '/' + cookies._id, formBody(), USER_B)).status, 404);
	assert.equal((await s.call('PUT', '/123', formBody())).status, 404);

	const bad = await s.call('PUT', '/' + cookies._id, formBody({ labourCost: -1 }));
	assert.equal(bad.status, 400);
	assert.equal((await s.call('GET', '/' + cookies._id)).json.labourCost, 100);

	const taken = await s.call('PUT', '/' + cookies._id, formBody({ name: 'Brownies' }));
	assert.equal(taken.status, 409);

	assert.equal((await s.call('PUT', '/' + cookies._id)).status, 400);   // no body
	s.stop();
});

// ---------- delete (the Delete button) ----------

test('DELETE: removes the product', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	const r = await s.call('DELETE', '/' + mine._id);
	assert.equal(r.status, 200);
	assert.equal(r.json.message, 'Product deleted');
	assert.equal((await s.call('GET', '/' + mine._id)).status, 404);
	assert.deepEqual((await s.call('GET', '')).json, []);
	s.stop();
});

test('DELETE: someone else\'s product and unknown ids give 404 and nothing is deleted', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	assert.equal((await s.call('DELETE', '/' + mine._id, null, USER_B)).status, 404);
	assert.equal((await s.call('DELETE', '/' + new mongoose.Types.ObjectId())).status, 404);
	assert.equal((await s.call('DELETE', '/123')).status, 404);
	assert.equal(products.length, 1);
	s.stop();
});
