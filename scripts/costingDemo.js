// Run with:  npm run demo   (or: node scripts/costingDemo.js)
// Prints the worked example, a warning case, and the selling price formula.
import {
  calculateProductCost,
  calculateSellingPrice,
  calculateProfitPercent,
} from '../services/costingService.js';

const materials = [
  { _id: 'm1', name: 'Flour', unit: 'kg', price: 150, purchaseQuantity: 1 },
  { _id: 'm2', name: 'Sugar', unit: 'kg', price: 200, purchaseQuantity: 1 },
  { _id: 'm3', name: 'Cream', unit: 'kg', price: 500, purchaseQuantity: 1 },
];

const cookies = {
  name: 'Cookies', labourCost: 100, otherCosts: 50, productionQuantity: 10, sellingPrice: 40,
  recipe: [
    { material: 'm1', quantityUsed: 500, unit: 'g' },
    { material: 'm2', quantityUsed: 250, unit: 'g' },
    { material: 'm3', quantityUsed: 200, unit: 'ml' }, // cannot convert ml -> kg: gives a warning
  ],
};

const result = calculateProductCost(cookies, materials);
console.log('--- Cost of Cookies ---');
console.log(result);

const c = result.costPerUnit;
console.log('\n--- Selling price formula f = (100*c)/(100-p) ---');
for (const p of [10, 20, 30, 50]) {
  console.log(`cost ${c}, profit ${p}%  ->  price ${calculateSellingPrice(c, p)}`);
}
console.log(`\nCurrent price ${result.sellingPrice} gives a profit of ${calculateProfitPercent(c, result.sellingPrice)}%`);
