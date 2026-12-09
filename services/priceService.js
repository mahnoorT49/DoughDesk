// services/priceService.js - price comparison logic (no Express, so it is easy to test).

// The scrapers are loaded only when a real search happens (keeps tests light)
const searchStores = async (query) => (await import('./scrapers/index.js')).searchAll(query);

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

export function clearPriceCache() {
	cache.clear();
}

/**
 * Search the stores and build the response for GET /api/prices.
 * Never throws: a failing outside website must not crash the server.
 * Uses a 5-minute in-memory cache for repeated live searches.
 */
export async function comparePrices(query, search = searchStores) {
	const useCache = search === searchStores;
	const cacheKey = String(query || '').trim().toLowerCase();

	if (useCache) {
		const cached = cache.get(cacheKey);
		if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
			return cached.payload;
		}
	}

	let results = [];
	let failedStores = [];
	try {
		({ results, failedStores } = await search(query));
	} catch (err) {
		console.error('Price search failed:', err.message);
	}

	const payload = { query, results, failedStores, usingSamples: false };

	if (useCache && (results.length > 0 || failedStores.length === 0)) {
		cache.set(cacheKey, { savedAt: Date.now(), payload });
	}

	return payload;
}
