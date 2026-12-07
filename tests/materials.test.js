// Run with:  node --test tests/materials.test.js
// Needs: npm install express mongoose jsonwebtoken   (no database, no internet)
// The real routes, controller, login check and Material model (with its checks) are used.
// Only the database is replaced by a small in-memory list.
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';

import Material from '../models/Material.js';
import Product from '../models/Product.js';
import MaterialRoutes from '../routes/material.js';

// ---------- fake database ----------

let materials = [];   // saved materials (real Material documents)
let products = [];    // saved products (plain objects, only what the delete check needs)

const matches = (doc, filter) => Object.entries(filter).every(([key, value]) => {
	if (key === 'recipe.material') return doc.recipe.some((r) => String(r.material) === String(value));
	return String(doc[key]) === String(value);
});

// a query you can await (and .sort() first)
const query = (result) => {
	const q = {
		sort: () => { if (Array.isArray(result)) result.sort((a, b) => a.name.localeCompare(b.name)); return q; },
		then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
	};
	return q;
};

Material.find = (filter) => query(materials.filter((d) => matches(d, filter)));
Material.findOne = (filter) => query(materials.find((d) => matches(d, filter)) || null);
Product.findOne = (filter) => query(products.find((d) => matches(d, filter)) || null);

// save: run the model's own checks, refuse a duplicate name for the same user (like the unique index)
Material.prototype.save = async function () {
	await this.validate();
	const clash = materials.find((d) => d !== this && String(d.user) === String(this.user) && d.name === this.name);
	if (clash) throw Object.assign(new Error('duplicate key'), { code: 11000 });
	if (!materials.includes(this)) materials.push(this);
	return this;
};
Material.prototype.deleteOne = async function () {
	materials = materials.filter((d) => d !== this);
};

beforeEach(() => {
	materials = [];
	products = [];
});

// ---------- helpers ----------

// every server started by a test is closed at the end, even if a test fails,
// so the test run always finishes by itself
const servers = [];
after(() => servers.forEach((server) => { server.closeAllConnections(); server.close(); }));

const USER_A = '6b1700000000000000000001';
const USER_B = '6b1700000000000000000002';
const tokenFor = (id) => jsonwebtoken.sign({ id }, 'test-secret');

// start the real routes; returns call(method, path, body, userId)
async function startServer() {
	const app = express();
	app.use(express.json());
	app.use('/api/materials', MaterialRoutes);
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	const base = 'http://localhost:' + server.address().port + '/api/materials';

	async function call(method, path, body, userId = USER_A) {
		const headers = {};
		if (userId) headers.Authorization = 'Bearer ' + tokenFor(userId);
		if (body) headers['Content-Type'] = 'application/json';
		const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
		return { status: res.status, json: await res.json() };
	}
	return { call, stop: () => server.close() };
}

// exactly what the Add Material form sends
const formBody = (extra = {}) => ({
	name: 'Salt', unit: 'g', price: 50, purchaseQuantity: 500, stockQuantity: 0, lowStockLevel: 0, ...extra
});

// ---------- login ----------

test('every materials route needs a login', async () => {
	const s = await startServer();
	const id = new mongoose.Types.ObjectId().toString();
	for (const [method, path] of [['GET', ''], ['GET', '/' + id], ['POST', ''], ['PUT', '/' + id], ['DELETE', '/' + id]]) {
		const r = await s.call(method, path, method === 'POST' ? formBody() : undefined, null);
		assert.equal(r.status, 401, method + ' ' + path);
	}
	s.stop();
});

// ---------- list (the Materials table) ----------

test('GET list: only my materials, sorted by name, with cost and stock for the table', async () => {
	const s = await startServer();
	await s.call('POST', '', formBody({ name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1 }));
	await s.call('POST', '', formBody({ name: 'Eggs', unit: 'dozen', price: 400, purchaseQuantity: 1 }));
	await s.call('POST', '', formBody({ name: 'Secret', unit: 'kg' }), USER_B);

	const r = await s.call('GET', '');
	assert.equal(r.status, 200);
	assert.deepEqual(r.json.map((m) => m.name), ['Eggs', 'Sugar']);
	assert.equal(r.json[0].unit, 'dozen');
	assert.equal(r.json[0].averageCost, 400);   // "PKR 400.00 per dozen"
	assert.equal(r.json[1].averageCost, 180);
	assert.equal(r.json[0].stockQuantity, 0);   // the "In Stock" column
	assert.ok(r.json[0]._id);
	s.stop();
});

test('GET list: a new user gets an empty list', async () => {
	const s = await startServer();
	const r = await s.call('GET', '');
	assert.equal(r.status, 200);
	assert.deepEqual(r.json, []);
	s.stop();
});

// ---------- add (the Add Material form) ----------

test('POST: what the form sends is saved; stock starts at 0; cost per unit is worked out', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', formBody({ name: '  Salt  ', price: 50, purchaseQuantity: 500, lowStockLevel: 100 }));
	assert.equal(r.status, 201);
	assert.equal(r.json.name, 'Salt');                // spaces trimmed
	assert.equal(r.json.unit, 'g');
	assert.equal(r.json.stockQuantity, 0);
	assert.equal(r.json.lowStockLevel, 100);
	assert.equal(r.json.averageCost, 0.1);            // 50 / 500
	assert.equal(materials.length, 1);
	s.stop();
});

test('POST: stock and alert level are optional and default to 0', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', { name: 'Yeast', unit: 'g', price: 120, purchaseQuantity: 100 });
	assert.equal(r.status, 201);
	assert.equal(r.json.stockQuantity, 0);
	assert.equal(r.json.lowStockLevel, 0);
	s.stop();
});

test('POST: the owner is the logged-in user, even if the body says someone else', async () => {
	const s = await startServer();
	const r = await s.call('POST', '', formBody({ user: USER_B }), USER_A);
	assert.equal(r.status, 201);
	assert.equal(r.json.user, USER_A);
	assert.equal((await s.call('GET', '', null, USER_B)).json.length, 0);
	s.stop();
});

test('POST: every unit in the dropdown is accepted, anything else is not', async () => {
	const s = await startServer();
	for (const unit of ['g', 'kg', 'ml', 'litre', 'piece', 'dozen']) {
		const r = await s.call('POST', '', formBody({ name: 'Item ' + unit, unit }));
		assert.equal(r.status, 201, unit);
	}
	const bad = await s.call('POST', '', formBody({ name: 'Cups', unit: 'cups' }));
	assert.equal(bad.status, 400);
	assert.match(bad.json.message, /Unit must be one of/);
	s.stop();
});

test('POST: wrong input gives 400 with a readable message, and nothing is saved', async () => {
	const s = await startServer();
	const cases = [
		[{ name: '' }, /Name is required/],
		[{ name: '   ' }, /Name is required/],
		[{ unit: '' }, /Unit must be one of/],
		[{ price: -5 }, /Price/],
		[{ price: 'abc' }, /Price/],
		[{ price: '' }, /Price/],
		[{ purchaseQuantity: 0 }, /Purchase quantity/],
		[{ purchaseQuantity: -1 }, /Purchase quantity/],
		[{ lowStockLevel: -1 }, /Low stock level/],
		[{ stockQuantity: -3 }, /Stock quantity/]
	];
	for (const [change, message] of cases) {
		const r = await s.call('POST', '', formBody(change));
		assert.equal(r.status, 400, JSON.stringify(change));
		assert.match(r.json.message, message);
	}
	assert.equal(materials.length, 0);
	s.stop();
});

test('POST: a request with no body gives 400 and does not crash the server', async () => {
	const s = await startServer();
	const r = await s.call('POST', '');
	assert.equal(r.status, 400);
	assert.equal((await s.call('GET', '')).status, 200);   // still alive
	s.stop();
});

test('POST: a duplicate name gives 409 (the form shows this message); another user can reuse the name', async () => {
	const s = await startServer();
	assert.equal((await s.call('POST', '', formBody())).status, 201);

	const dup = await s.call('POST', '', formBody());
	assert.equal(dup.status, 409);
	assert.equal(dup.json.message, 'A material called "Salt" already exists');

	assert.equal((await s.call('POST', '', formBody(), USER_B)).status, 201);
	s.stop();
});

// ---------- read one ----------

test('GET one: my material works; someone else\'s, an unknown id and a bad id all give 404', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	assert.equal((await s.call('GET', '/' + mine._id)).json.name, 'Salt');
	assert.equal((await s.call('GET', '/' + mine._id, null, USER_B)).status, 404);
	assert.equal((await s.call('GET', '/' + new mongoose.Types.ObjectId())).status, 404);
	assert.equal((await s.call('GET', '/123')).status, 404);
	s.stop();
});

// ---------- edit ----------

test('PUT: changes the material and sends it back', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	const r = await s.call('PUT', '/' + mine._id, formBody({ name: 'Sea Salt', price: 100, purchaseQuantity: 500, lowStockLevel: 50 }));
	assert.equal(r.status, 200);
	assert.equal(r.json.name, 'Sea Salt');
	assert.equal(r.json.averageCost, 0.2);
	assert.equal(r.json.lowStockLevel, 50);
	assert.equal(r.json._id, mine._id);
	assert.equal(materials.length, 1);
	s.stop();
});

test('PUT: someone else\'s material gives 404; bad input gives 400 and changes nothing; a taken name gives 409', async () => {
	const s = await startServer();
	const salt = (await s.call('POST', '', formBody())).json;
	await s.call('POST', '', formBody({ name: 'Pepper' }));

	assert.equal((await s.call('PUT', '/' + salt._id, formBody(), USER_B)).status, 404);

	const bad = await s.call('PUT', '/' + salt._id, formBody({ price: -1 }));
	assert.equal(bad.status, 400);
	assert.equal((await s.call('GET', '/' + salt._id)).json.price, 50);

	const taken = await s.call('PUT', '/' + salt._id, formBody({ name: 'Pepper' }));
	assert.equal(taken.status, 409);

	assert.equal((await s.call('PUT', '/' + salt._id)).status, 400);   // no body
	s.stop();
});

// ---------- delete (the Delete button) ----------

test('DELETE: removes the material', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	const r = await s.call('DELETE', '/' + mine._id);
	assert.equal(r.status, 200);
	assert.equal(r.json.message, 'Material deleted');
	assert.equal((await s.call('GET', '/' + mine._id)).status, 404);
	assert.deepEqual((await s.call('GET', '')).json, []);
	s.stop();
});

test('DELETE: someone else\'s material and unknown ids give 404 and nothing is deleted', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;

	assert.equal((await s.call('DELETE', '/' + mine._id, null, USER_B)).status, 404);
	assert.equal((await s.call('DELETE', '/' + new mongoose.Types.ObjectId())).status, 404);
	assert.equal((await s.call('DELETE', '/123')).status, 404);
	assert.equal(materials.length, 1);
	s.stop();
});

test('DELETE: a material used in a recipe gives 409 naming the product, and stays', async () => {
	const s = await startServer();
	const flour = (await s.call('POST', '', formBody({ name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1 }))).json;
	products.push({ name: 'Vanilla Cake', user: USER_A, recipe: [{ material: flour._id }] });

	const r = await s.call('DELETE', '/' + flour._id);
	assert.equal(r.status, 409);
	assert.equal(r.json.message, 'Cannot delete: this material is used in the recipe of Vanilla Cake');
	assert.equal(materials.length, 1);

	// once the recipe no longer uses it, it can be deleted
	products = [];
	assert.equal((await s.call('DELETE', '/' + flour._id)).status, 200);
	s.stop();
});

test('DELETE: another user\'s recipe does not block deleting my material', async () => {
	const s = await startServer();
	const mine = (await s.call('POST', '', formBody())).json;
	products.push({ name: 'Their Cake', user: USER_B, recipe: [{ material: mine._id }] });

	assert.equal((await s.call('DELETE', '/' + mine._id)).status, 200);
	s.stop();
});
