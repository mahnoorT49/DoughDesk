// Run with:  node --test tests/mahnoor.test.js   (no database, no internet)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDashboard } from '../services/dashboardService.js';
import { comparePrices } from '../services/priceService.js';

const mat = (name, stockQuantity, lowStockLevel) => ({ _id: name, name, unit: 'kg', stockQuantity, lowStockLevel });

test('dashboard: new user gets zeros and empty lists', () => {
  const d = buildDashboard([], 0, []);
  assert.deepEqual(d, { materialCount: 0, productCount: 0, lowStock: [], outOfStock: [], recentLogs: [] });
});

test('dashboard: low stock and out of stock never overlap', () => {
  const d = buildDashboard(
    [mat('Flour', 12, 5), mat('Sugar', 3, 5), mat('Salt', 5, 5), mat('Butter', 0, 2), mat('Yeast', 0, 0), mat('Oil', 2, 0)],
    3, []);
  assert.deepEqual(d.lowStock.map((m) => m.name), ['Sugar', 'Salt']); // at or below the level
  assert.deepEqual(d.outOfStock.map((m) => m.name), ['Butter', 'Yeast']);
  assert.equal(d.materialCount, 6);
  assert.equal(d.productCount, 3);
});

test('prices: live results are returned as they are', async () => {
  const live = async () => ({ results: [{ store: 'A', title: 'Flour', price: 100, link: 'x' }], failedStores: ['B'] });
  const r = await comparePrices('flour', live);
  assert.equal(r.usingSamples, false);
  assert.deepEqual(r.failedStores, ['B']);
  assert.equal(r.results.length, 1);
});

test('prices: every store fails -> empty results, failed stores named', async () => {
  const dead = async () => ({ results: [], failedStores: ['A', 'B'] });
  const r = await comparePrices('flour', dead);
  assert.deepEqual(r.results, []);
  assert.deepEqual(r.failedStores, ['A', 'B']);
  assert.equal(r.usingSamples, false);
});

test('prices: a thrown error never escapes', async () => {
  const boom = async () => { throw new Error('network down'); };
  const r = await comparePrices('sugar', boom);
  assert.deepEqual(r.results, []);
});
