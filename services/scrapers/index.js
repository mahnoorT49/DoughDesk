// services/scrapers/index.js - runs all stores at the same time.
// One slow or broken store never stops the others (Promise.allSettled).
import sweetSupplies from './sweetSupplies.js';
import shamimBakeHouse from './shamimBakeHouse.js';
import tyFoods from './tyFoods.js';
import bakehouse from './bakehouse.js';
import daraz from './daraz.js';

export const stores = [
  { name: 'Sweet Supplies', search: sweetSupplies },
  { name: 'Shamim Bake House', search: shamimBakeHouse },
  { name: 'TyFoods', search: tyFoods },
  { name: 'Bake House', search: bakehouse },
  { name: 'Daraz', search: daraz },
];

export async function searchAll(query) {
  const settled = await Promise.allSettled(stores.map((s) => s.search(query)));
  const results = [];
  const failedStores = [];
  const errors = {}; // reason per failed store (useful while debugging)
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') results.push(...r.value); // 0 results is NOT a failure
    else {
      failedStores.push(stores[i].name);
      errors[stores[i].name] = r.reason && r.reason.message;
    }
  });
  results.sort((a, b) => a.price - b.price); // cheapest first
  return { results, failedStores, errors };
}

export default searchAll;
