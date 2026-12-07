// Run with:  node --test tests/dashboard.test.js
// Needs: npm install express mongoose jsonwebtoken   (no database, no internet)
// The real route, controller, login check and models are used.
// Only the database queries (find / countDocuments) are replaced with fake data.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';

import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import DashboardRoutes from '../routes/dashboard.js';

// ---------- helpers ----------

// every server started by a test is closed at the end, even if a test fails,
// so the test run always finishes by itself
const servers = [];
after(() => servers.forEach((server) => { server.closeAllConnections(); server.close(); }));

// Start the real route on a free port. Returns the address and a stop function.
async function startServer() {
	const app = express();
	app.use('/api/dashboard', DashboardRoutes);
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	return { url: 'http://localhost:' + server.address().port + '/api/dashboard', stop: () => server.close() };
}

const tokenFor = (id) => jsonwebtoken.sign({ id }, 'test-secret');

// Fake the 3 database calls the controller makes.
// Returns the filters the controller used, so tests can check them.
function fakeDatabase({ materials = [], productCount = 0, logs = [] }) {
	const used = {};
	Material.find = (filter) => {
		used.material = filter;
		return { sort: async () => materials };
	};
	Product.countDocuments = async (filter) => {
		used.product = filter;
		return productCount;
	};
	StockLog.find = (filter) => {
		used.log = filter;
		const chain = {
			sort: () => chain,
			limit: () => chain,
			populate: () => chain,
			then: (resolve, reject) => Promise.resolve(logs).then(resolve, reject)
		};
		return chain;
	};
	return used;
}

// ---------- tests ----------

test('models: all three load together (StockLog no longer clashes with Material)', () => {
	assert.equal(Material.modelName, 'Material');
	assert.equal(Product.modelName, 'Product');
	assert.equal(StockLog.modelName, 'StockLog');
});

test('GET /api/dashboard without a token gives 401', async () => {
	const s = await startServer();
	const res = await fetch(s.url);
	assert.equal(res.status, 401);
	assert.equal((await res.json()).message, 'Please log in');
	s.stop();
});

test('GET /api/dashboard with a wrong token gives 401', async () => {
	const s = await startServer();
	const res = await fetch(s.url, { headers: { Authorization: 'Bearer not-a-real-token' } });
	assert.equal(res.status, 401);
	s.stop();
});

test('GET /api/dashboard: new user gets zeros and empty lists', async () => {
	fakeDatabase({});
	const s = await startServer();
	const res = await fetch(s.url, { headers: { Authorization: 'Bearer ' + tokenFor('u1') } });
	assert.equal(res.status, 200);
	assert.deepEqual(await res.json(), { materialCount: 0, productCount: 0, lowStock: [], outOfStock: [], recentLogs: [] });
	s.stop();
});

test('GET /api/dashboard: the prototype screen (Sugar low, Butter out, 2 products, 2 logs)', async () => {
	const used = fakeDatabase({
		materials: [
			{ _id: 'm1', name: 'Butter', unit: 'kg', stockQuantity: 0, lowStockLevel: 2 },
			{ _id: 'm2', name: 'Flour', unit: 'kg', stockQuantity: 20, lowStockLevel: 5 },
			{ _id: 'm3', name: 'Sugar', unit: 'kg', stockQuantity: 3, lowStockLevel: 5 },
			{ _id: 'm4', name: 'Eggs', unit: 'piece', stockQuantity: 12 }          // no alert level set
		],
		productCount: 2,
		logs: [
			{ _id: 'l1', type: 'use', material: { name: 'Flour' }, quantity: 2, unit: 'kg', note: '', createdAt: '2026-11-26T14:30:00.000Z' },
			{ _id: 'l2', type: 'produce', product: { name: 'Vanilla Cake' }, quantity: 8, unit: 'piece', note: '', createdAt: '2026-11-25T20:10:00.000Z' }
		]
	});

	const s = await startServer();
	const res = await fetch(s.url, { headers: { Authorization: 'Bearer ' + tokenFor('u1') } });
	assert.equal(res.status, 200);
	const d = await res.json();

	assert.equal(d.materialCount, 4);
	assert.equal(d.productCount, 2);
	assert.deepEqual(d.lowStock, [{ _id: 'm3', name: 'Sugar', unit: 'kg', stockQuantity: 3, lowStockLevel: 5 }]);
	assert.deepEqual(d.outOfStock, [{ _id: 'm1', name: 'Butter', unit: 'kg' }]);
	assert.equal(d.recentLogs.length, 2);
	assert.equal(d.recentLogs[0].type, 'use');
	assert.equal(d.recentLogs[0].itemName, 'Flour');
	assert.equal(d.recentLogs[1].type, 'produce');
	assert.equal(d.recentLogs[1].itemName, 'Vanilla Cake');
	assert.equal(d.recentLogs[1].quantity, 8);

	// every query is limited to the logged-in user's id
	assert.deepEqual(used.material, { user: 'u1' });
	assert.deepEqual(used.product, { user: 'u1' });
	assert.deepEqual(used.log, { user: 'u1' });
	s.stop();
});

test('GET /api/dashboard: stock exactly at the alert level is low, never in both lists', async () => {
	fakeDatabase({
		materials: [
			{ _id: 'a', name: 'Salt', unit: 'kg', stockQuantity: 5, lowStockLevel: 5 },
			{ _id: 'b', name: 'Yeast', unit: 'g' },                         // stock never set = out of stock
			{ _id: 'c', name: 'Oil', unit: 'litre', stockQuantity: 2, lowStockLevel: 0 } // alert 0 = no alert
		]
	});
	const s = await startServer();
	const d = await (await fetch(s.url, { headers: { Authorization: 'Bearer ' + tokenFor('u1') } })).json();
	assert.deepEqual(d.lowStock.map((m) => m.name), ['Salt']);
	assert.deepEqual(d.outOfStock.map((m) => m.name), ['Yeast']);
	s.stop();
});

test('GET /api/dashboard: a log whose material was deleted still shows', async () => {
	fakeDatabase({ logs: [{ _id: 'l1', type: 'use', material: null, quantity: 1, unit: 'kg', createdAt: '2026-11-26T14:30:00.000Z' }] });
	const s = await startServer();
	const d = await (await fetch(s.url, { headers: { Authorization: 'Bearer ' + tokenFor('u1') } })).json();
	assert.equal(d.recentLogs[0].itemName, '(deleted item)');
	s.stop();
});

test('GET /api/dashboard: a database error gives 500 with a message', async () => {
	Material.find = () => { throw new Error('db is down'); };
	Product.countDocuments = async () => 0;
	StockLog.find = () => ({});
	const s = await startServer();
	const res = await fetch(s.url, { headers: { Authorization: 'Bearer ' + tokenFor('u1') } });
	assert.equal(res.status, 500);
	assert.equal((await res.json()).message, 'db is down');
	s.stop();
});
