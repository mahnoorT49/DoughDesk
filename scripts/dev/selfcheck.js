// Checks the three controllers against the fake data, without Express:
//   node --import ./scripts/dev/register.js scripts/dev/selfcheck.js
import assert from 'node:assert/strict';
import { readDashboard } from '../../controllers/DashboardController.js';
import { readCosting, readCostingByProduct, calculateCosting } from '../../controllers/CostingController.js';
import { searchPrices } from '../../controllers/PriceController.js';
import { IDS } from './fakeData.js';

// call a controller with a fake request and capture status + body
async function call(controller, { params = {}, query = {}, body = {} } = {}) {
  let out = {};
  const res = { status(code) { out.status = code; return res; }, json(body) { out.body = body; return res; } };
  await controller({ userId: 'u1', params, query, body }, res);
  return out;
}
let n = 0;
const ok = (name) => console.log(`ok ${++n} - ${name}`);

let r = await call(readDashboard);
assert.equal(r.status, 200);
assert.equal(r.body.materialCount, 5);          // the other user's material is not counted
assert.equal(r.body.productCount, 3);
assert.deepEqual(r.body.lowStock.map((m) => m.name), ['Cocoa', 'Sugar']);
assert.deepEqual(r.body.outOfStock.map((m) => m.name), ['Butter']);
assert.equal(r.body.recentLogs.length, 5);
assert.equal(r.body.recentLogs[0].itemName, 'Flour'); // newest first
ok('dashboard: counts, low stock, out of stock, 5 newest logs, own data only');

r = await call(readCosting);
assert.equal(r.status, 200);
assert.equal(r.body.length, 3);
const cake = r.body.find((p) => p.name === 'Chocolate cake');
assert.equal(cake.totalCost, 275);
assert.equal(cake.costPerUnit, 27.5);
assert.equal(r.body.find((p) => p.name === 'Empty batch').costPerUnit, null);
ok('costing list: worked example 275 / 27.5, production 0 gives null');

r = await call(readCostingByProduct, { params: { productId: IDS.cake } });
assert.equal(r.status, 200);
assert.equal(r.body.materialCost, 125);
assert.equal(r.body.profitPerUnit, 12.5);
assert.equal(r.body.lines.length, 2);
assert.deepEqual(r.body.warnings, []);
ok('cost breakdown: lines, 125 material cost, profit per unit 12.5');

r = await call(readCostingByProduct, { params: { productId: IDS.brownies } });
assert.equal(r.status, 200);
assert.equal(r.body.warnings.length, 1);          // ml cannot be converted to kg
ok('cost breakdown: incompatible unit gives a warning, still 200');

for (const id of ['123', 'bbbbbbbbbbbbbbbbbbbbbb99', 'cccccccccccccccccccccccc']) {
  r = await call(readCostingByProduct, { params: { productId: id } });
  assert.equal(r.status, 404);
}
ok('cost breakdown: bad id, other user\'s id and unknown id all give 404');

r = await call(calculateCosting, { body: {
  recipe: [{ material: IDS.flour, quantityUsed: 500, unit: 'g' }, { material: IDS.sugar, quantityUsed: 250, unit: 'g' }],
  labourCost: 100, otherCosts: 50, productionQuantity: 10, sellingPrice: 40, profitPercent: 20 } });
assert.equal(r.status, 200);
assert.equal(r.body.totalCost, 275);
assert.equal(r.body.costPerUnit, 27.5);
assert.equal(r.body.profitPerUnit, 12.5);
assert.equal(r.body.suggestedSellingPrice, 34.38);
ok('calculator: saved materials, 275 / 27.5, profit 12.5, suggested price for 20% profit');

r = await call(calculateCosting, { body: { labourCost: -1 } });
assert.equal(r.status, 400);
r = await call(calculateCosting, { body: { recipe: [{ material: 'other', quantityUsed: 1, unit: 'kg' }] } });
assert.equal(r.status, 400); // another user's material is not found
ok('calculator: form mistakes and other users\' materials give 400');

r = await call(searchPrices, { query: { q: '   ' } });
assert.equal(r.status, 400);
ok('prices: empty search gives 400');

console.log(`\nAll ${n} checks passed`);
