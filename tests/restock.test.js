// Run with:  node --test tests/restock.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { weightedAverage } from '../controllers/MaterialController.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' should be ' + b);

test('empty stock: the new purchase sets the cost (500 g for 80 -> 0.16)', () => {
	close(weightedAverage(0, 0.1, 500, 80), 0.16);
});

test('existing stock is blended with the new purchase', () => {
	// 500 g at 0.16 + 1000 g bought for 200  ->  (80 + 200) / 1500
	close(weightedAverage(500, 0.16, 1000, 200), 280 / 1500);
});
