// Run with: node --test tests/priceRoutes.test.js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jsonwebtoken from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.DEV_AUTO_LOGIN = 'false';

import { createApp } from '../server.js';
import { comparePrices, clearPriceCache } from '../services/priceService.js';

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

test('GET /api/prices requires auth and query param q', async () => {
	const s = await startTestServer();
	const noAuth = await fetch(`${s.baseUrl}/api/prices?q=flour`);
	assert.equal(noAuth.status, 401);

	const token = jsonwebtoken.sign({ id: 'u1', email: 'u1@test.com' }, 'test-secret');
	const emptyQuery = await fetch(`${s.baseUrl}/api/prices`, {
		headers: { Authorization: `Bearer ${token}` },
	});
	assert.equal(emptyQuery.status, 400);
	s.stop();
});

test('comparePrices returns expected shape without touching cache when custom searcher is passed', async () => {
	clearPriceCache();
	const fakeSearch = async (q) => ({
		results: [{ store: 'Bake House', title: `${q} 1kg`, price: 250, link: 'https://bakehouse.pk/products/flour' }],
		failedStores: [],
	});
	const res = await comparePrices('flour', fakeSearch);
	assert.equal(res.query, 'flour');
	assert.equal(res.results.length, 1);
	assert.equal(res.results[0].store, 'Bake House');
	assert.deepEqual(res.failedStores, []);
});
