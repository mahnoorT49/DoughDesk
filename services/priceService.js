// services/priceService.js - price comparison logic (no Express, so it is easy to test).

// The scrapers are loaded only when a real search happens (keeps tests light)
const searchStores = async (query) => (await import('./scrapers/index.js')).searchAll(query);

/**
 * Search the stores and build the response for GET /api/prices.
 * Never throws: a failing outside website must not crash the server.
 * If every store fails, results is an empty list and failedStores names them.
 * @param {string} query
 * @param {Function} search  the store searcher (replaced by a fake in tests)
 */
export async function comparePrices(query, search = searchStores) {
  let results = [];
  let failedStores = [];
  try {
    ({ results, failedStores } = await search(query));
  } catch (err) {
    console.error('Price search failed:', err.message);
  }
  // usingSamples is always false now (no saved prices); kept so the API shape stays the same
  return { query, results, failedStores, usingSamples: false };
}
