// Run with: node --test tests/vercel.test.js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.DEV_AUTO_LOGIN = 'false';

import serverApp, { createApp } from '../server.js';
import apiHandler from '../api/index.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { getBaseUrl } from '../utils/apiClient.js';

const servers = [];
after(() => {
	servers.forEach((server) => {
		server.closeAllConnections();
		server.close();
	});
});

async function listenApp(app) {
	const srv = app.listen(0);
	servers.push(srv);
	await new Promise((resolve) => srv.once('listening', resolve));
	return { baseUrl: `http://localhost:${srv.address().port}`, stop: () => srv.close() };
}

test('server.js and api/index.js export an Express app function for Vercel', () => {
	assert.equal(typeof serverApp, 'function');
	assert.equal(typeof apiHandler, 'function');
});

test('getBaseUrl respects x-forwarded-proto and x-forwarded-host behind Vercel proxy', () => {
	const prev = process.env.API_BASE_URL;
	delete process.env.API_BASE_URL;
	const fakeReq = {
		protocol: 'http',
		headers: {
			'x-forwarded-proto': 'https',
			'x-forwarded-host': 'doughdesk-api.vercel.app',
		},
		get: (name) => (name === 'host' ? 'localhost:5000' : ''),
	};
	assert.equal(getBaseUrl(fakeReq), 'https://doughdesk-api.vercel.app');
	if (prev !== undefined) process.env.API_BASE_URL = prev;
});

test('OPTIONS preflight on serverlessApp returns 204 with Access-Control-Max-Age without waiting for Mongo', async () => {
	const prevUri = process.env.MONGODB_URI;
	delete process.env.MONGODB_URI;
	const s = await listenApp(serverApp);
	try {
		const res = await fetch(`${s.baseUrl}/api/dashboard`, { method: 'OPTIONS' });
		assert.equal(res.status, 204);
		assert.equal(res.headers.get('access-control-max-age'), '86400');
	} finally {
		if (prevUri !== undefined) process.env.MONGODB_URI = prevUri;
		s.stop();
	}
});

test('All main endpoints work in-process with zero self-HTTP calls, 401 on bad/missing token, and 404 on unknown items', async () => {
	const origMatFind = Material.find;
	const origProdFind = Product.find;
	const origLogFind = StockLog.find;
	Material.find = async () => [];
	Product.find = async () => [];
	StockLog.find = async () => [];

	const s = await listenApp(createApp());
	const origFetch = globalThis.fetch;
	const token = jsonwebtoken.sign({ id: '66f000000000000000000001', email: 'u@test.com' }, 'test-secret');

	try {
		// 1. Missing and bad tokens give 401 across all private endpoints
		for (const ep of ['/api/dashboard', '/api/materials', '/api/products', '/api/inventory', '/api/costing']) {
			const noTok = await origFetch(`${s.baseUrl}${ep}`);
			assert.equal(noTok.status, 401, `${ep} missing token`);
			const badTok = await origFetch(`${s.baseUrl}${ep}`, { headers: { Authorization: 'Bearer bad' } });
			assert.equal(badTok.status, 401, `${ep} bad token`);
		}

		// 2. Replace globalThis.fetch on the server side to prove handlers make ZERO self-HTTP calls
		globalThis.fetch = () => {
			throw new Error('Unexpected self-HTTP fetch call!');
		};

		for (const ep of ['/api/dashboard', '/api/materials', '/api/products', '/api/inventory', '/api/costing']) {
			const res = await origFetch(`${s.baseUrl}${ep}`, { headers: { Authorization: `Bearer ${token}` } });
			assert.equal(res.status, 200, `${ep} returns 200 without self-HTTP`);
		}

		// 3. Unknown id or name still gives 404 with the same message
		const mat404 = await origFetch(`${s.baseUrl}/api/materials/missing-id`, { headers: { Authorization: `Bearer ${token}` } });
		assert.equal(mat404.status, 404);
		assert.equal((await mat404.json()).message, 'Material not found');

		const prod404 = await origFetch(`${s.baseUrl}/api/products/Missing%20Item`, { headers: { Authorization: `Bearer ${token}` } });
		assert.equal(prod404.status, 404);
		assert.equal((await prod404.json()).message, 'Product not found');

		const cost404 = await origFetch(`${s.baseUrl}/api/costing/Missing%20Item`, { headers: { Authorization: `Bearer ${token}` } });
		assert.equal(cost404.status, 404);
		assert.equal((await cost404.json()).message, 'Product not found');
	} finally {
		globalThis.fetch = origFetch;
		Material.find = origMatFind;
		Product.find = origProdFind;
		StockLog.find = origLogFind;
		s.stop();
	}
});
