// Run with: node --test tests/vercel.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/index.js';
import { getBaseUrl } from '../utils/apiClient.js';

test('api/index.js exports a Vercel handler function', () => {
	assert.equal(typeof handler, 'function');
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
