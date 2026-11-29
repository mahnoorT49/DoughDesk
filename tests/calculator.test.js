// Run with:  node --test tests/calculator.test.js   (no database, no internet)
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFromForm, InputError } from '../services/costCalculatorService.js';

const saved = [
  { _id: 'm1', name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1 },
  { _id: 'm2', name: 'Sugar', unit: 'kg', price: 200, purchaseQuantity: 1 },
];

test('worked example with saved materials: 275 total, 27.5 per unit', () => {
  const r = calculateFromForm({
    recipe: [{ material: 'm1', quantityUsed: 500, unit: 'g' }, { material: 'm2', quantityUsed: 250, unit: 'g' }],
    labourCost: 100, otherCosts: 50, productionQuantity: 10,
  }, saved);
  assert.equal(r.materialCost, 125);
  assert.equal(r.totalCost, 275);
  assert.equal(r.costPerUnit, 27.5);
  assert.equal(r.profitPerUnit, null);   // no selling price typed
  assert.equal(r.profitPercent, null);
});

test('materials typed by hand work the same way', () => {
  const r = calculateFromForm({
    recipe: [{ name: 'Flour', price: 150, purchaseQuantity: 1, materialUnit: 'kg', quantityUsed: 500, unit: 'g' }],
    labourCost: 100, otherCosts: 50, productionQuantity: 10,
  });
  assert.equal(r.materialCost, 75);
  assert.equal(r.costPerUnit, 22.5);
});

test('selling price gives profit per unit and profit percent', () => {
  const r = calculateFromForm({ labourCost: 100, otherCosts: 0, productionQuantity: 10, sellingPrice: 20 });
  assert.equal(r.costPerUnit, 10);
  assert.equal(r.profitPerUnit, 10);
  assert.equal(r.profitPercent, 50);
});

test('profit percent gives the price to charge: f = 100c / (100 - p)', () => {
  const r = calculateFromForm({ labourCost: 100, productionQuantity: 10, profitPercent: 20 });
  assert.equal(r.suggestedSellingPrice, 12.5);
});

test('units made 0 or missing gives null, not a crash', () => {
  assert.equal(calculateFromForm({ labourCost: 100 }).costPerUnit, null);
  assert.equal(calculateFromForm({ labourCost: 100, productionQuantity: 0, profitPercent: 20 }).suggestedSellingPrice, null);
});

test('incompatible unit gives a warning and the rest still works', () => {
  const r = calculateFromForm({ recipe: [{ material: 'm1', quantityUsed: 200, unit: 'ml' }], labourCost: 10, productionQuantity: 1 }, saved);
  assert.equal(r.warnings.length, 1);
  assert.equal(r.totalCost, 10);
});

test('an empty form calculates to zero', () => {
  const r = calculateFromForm({});
  assert.equal(r.totalCost, 0);
});

test('mistakes in the form give a 400 with a readable message', () => {
  const bad = [
    [{ labourCost: -5 }, /cannot be negative/],
    [{ labourCost: 'abc' }, /must be a number/],
    [{ recipe: 'flour' }, /must be a list/],
    [{ recipe: [{ material: 'zzz', quantityUsed: 1, unit: 'kg' }] }, /not found/],
    [{ recipe: [{ material: 'm1', quantityUsed: 0, unit: 'kg' }] }, /more than 0/],
    [{ recipe: [{ material: 'm1', quantityUsed: 1, unit: 'cups' }] }, /Unit in row 1/],
    [{ recipe: [{ quantityUsed: 1, unit: 'kg' }] }, /Choose a material/],
    [{ recipe: [{ name: 'X', quantityUsed: 1, unit: 'kg' }] }, /Price in row 1 is required/],
    [{ productionQuantity: 5, profitPercent: 100 }, /less than 100/],
  ];
  for (const [body, message] of bad) {
    assert.throws(() => calculateFromForm(body, saved), (e) => e instanceof InputError && e.status === 400 && message.test(e.message));
  }
});
