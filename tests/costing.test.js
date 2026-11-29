// Run with:  node --test tests/costing.test.js
// Uses Node's built-in test runner. No database, no internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProductCost,
  calculateSellingPrice,
  calculateProfitPercent,
} from '../services/costingService.js';

// Materials as plain objects (what .lean() returns)
const materials = [
  { _id: 'm1', name: 'Flour', unit: 'kg',    price: 150, purchaseQuantity: 1 },
  { _id: 'm2', name: 'Sugar', unit: 'kg',    price: 200, purchaseQuantity: 1 },
  { _id: 'm3', name: 'Cream', unit: 'kg',    price: 500, purchaseQuantity: 1 },
  { _id: 'm4', name: 'Milk',  unit: 'litre', price: 220, purchaseQuantity: 1 },
  { _id: 'm5', name: 'Eggs',  unit: 'dozen', price: 360, purchaseQuantity: 1 },
];

// Product in the API/contract (camelCase) shape
const cookies = {
  name: 'Cookies',
  labourCost: 100,
  otherCosts: 50,
  productionQuantity: 10,
  sellingPrice: 40,
  recipe: [
    { material: 'm1', quantityUsed: 500, unit: 'g' },
    { material: 'm2', quantityUsed: 250, unit: 'g' },
  ],
};

test('worked example: 125 material, 275 total, 27.5 per unit, 12.5 profit', () => {
  const r = calculateProductCost(cookies, materials);
  assert.equal(r.lines[0].cost, 75);
  assert.equal(r.lines[1].cost, 50);
  assert.equal(r.materialCost, 125);
  assert.equal(r.totalCost, 275);
  assert.equal(r.costPerUnit, 27.5);
  assert.equal(r.profitPerUnit, 12.5);
  assert.deepEqual(r.warnings, []);
});

test("works with Khadija's Product field names (otherCost, production)", () => {
  const dbStyle = {
    name: 'Cookies',
    labourCost: 100,
    otherCost: 50,
    production: 10,
    sellingPrice: 40,
    recipe: [
      { ObjectId: 'm1', quantity: 500, unit: 'g' },
      { ObjectId: 'm2', quantity: 250, unit: 'g' },
    ],
  };
  const r = calculateProductCost(dbStyle, materials);
  assert.equal(r.totalCost, 275);
  assert.equal(r.costPerUnit, 27.5);
});

test('grams against a kg-priced material', () => {
  const p = { ...cookies, labourCost: 0, otherCosts: 0,
    recipe: [{ material: 'm1', quantityUsed: 1000, unit: 'g' }] };
  assert.equal(calculateProductCost(p, materials).materialCost, 150);
});

test('ml against a litre-priced material ("litre" is translated to "l")', () => {
  const p = { ...cookies, labourCost: 0, otherCosts: 0,
    recipe: [{ material: 'm4', quantityUsed: 500, unit: 'ml' }] };
  assert.equal(calculateProductCost(p, materials).materialCost, 110);
});

test('pieces against a dozen-priced material: 6 pieces = half a dozen = 180', () => {
  // NEEDS the fix in config/units.js: `let units = {unit: 12, dozen: 1};`
  // (the current table gives 72 instead of 0.5)
  const p = { ...cookies, labourCost: 0, otherCosts: 0,
    recipe: [{ material: 'm5', quantityUsed: 6, unit: 'piece' }] };
  assert.equal(calculateProductCost(p, materials).materialCost, 180);
});

test('ml against kg: line skipped, warning added, no crash', () => {
  const p = { ...cookies, recipe: [...cookies.recipe, { material: 'm3', quantityUsed: 200, unit: 'ml' }] };
  const r = calculateProductCost(p, materials);
  assert.equal(r.lines.length, 2);
  assert.equal(r.totalCost, 275);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /Cream.*ml.*kg/);
});

test('missing material: skipped with a warning', () => {
  const p = { ...cookies, recipe: [...cookies.recipe, { material: 'gone', quantityUsed: 1, unit: 'kg' }] };
  const r = calculateProductCost(p, materials);
  assert.equal(r.lines.length, 2);
  assert.equal(r.totalCost, 275);
  assert.equal(r.warnings.length, 1);
});

test('populated material object ({ _id, name }) works as well as a plain id', () => {
  const p = { ...cookies, recipe: [{ material: { _id: 'm1', name: 'Flour' }, quantityUsed: 500, unit: 'g' }] };
  assert.equal(calculateProductCost(p, materials).lines[0].cost, 75);
});

test('empty recipe: material cost 0, labour and other still counted', () => {
  const r = calculateProductCost({ ...cookies, recipe: [] }, materials);
  assert.equal(r.materialCost, 0);
  assert.equal(r.totalCost, 150);
});

test('production quantity 0 or missing: costPerUnit and profit are null', () => {
  for (const productionQuantity of [0, undefined]) {
    const r = calculateProductCost({ ...cookies, productionQuantity }, materials);
    assert.equal(r.costPerUnit, null);
    assert.equal(r.profitPerUnit, null);
    assert.equal(r.totalCost, 275);
  }
});

test('no selling price: profitPerUnit is null', () => {
  const r = calculateProductCost({ ...cookies, sellingPrice: 0 }, materials);
  assert.equal(r.costPerUnit, 27.5);
  assert.equal(r.profitPerUnit, null);
});

test('missing purchaseQuantity: skipped with a warning (no divide by zero)', () => {
  const bad = [{ _id: 'm1', name: 'Flour', unit: 'kg', price: 150 }];
  const r = calculateProductCost(cookies, bad);
  assert.equal(r.lines.length, 0);
  assert.ok(r.warnings.length >= 1);
});

test('money is rounded to 2 decimals', () => {
  const p = { ...cookies, labourCost: 100, otherCosts: 0, productionQuantity: 3,
    recipe: [{ material: 'm1', quantityUsed: 333, unit: 'g' }] };
  const r = calculateProductCost(p, materials);
  assert.equal(r.lines[0].cost, 49.95);
  assert.equal(r.costPerUnit, 49.98);
});

test('undefined product / materials do not crash', () => {
  const r = calculateProductCost(undefined, undefined);
  assert.equal(r.totalCost, 0);
  assert.equal(r.costPerUnit, null);
});

// ---------- selling price formula: f = (100 * c) / (100 - p) ----------
test('selling price: cost 27.5 with 20% profit = 34.38', () => {
  assert.equal(calculateSellingPrice(27.5, 20), 34.38);
});

test('selling price: cost 80 with 50% profit = 160 (profit is half the price)', () => {
  assert.equal(calculateSellingPrice(80, 50), 160);
});

test('selling price: 0% profit = cost', () => {
  assert.equal(calculateSellingPrice(27.5, 0), 27.5);
});

test('selling price: impossible inputs return null', () => {
  assert.equal(calculateSellingPrice(27.5, 100), null); // would divide by zero
  assert.equal(calculateSellingPrice(27.5, 120), null);
  assert.equal(calculateSellingPrice(27.5, -5), null);
  assert.equal(calculateSellingPrice(null, 20), null);
  assert.equal(calculateSellingPrice(27.5, 'abc'), null);
});

test('profit percent is the reverse of the selling price formula', () => {
  assert.equal(calculateProfitPercent(80, 160), 50);
  assert.equal(calculateProfitPercent(27.5, 40), 31.25);
  assert.equal(calculateProfitPercent(27.5, 0), null);
  assert.equal(calculateProfitPercent(null, 40), null);
  // round trip: price from 20% -> back to ~20%
  assert.equal(calculateProfitPercent(100, calculateSellingPrice(100, 20)), 20);
});