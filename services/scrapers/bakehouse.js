// services/scrapers/bakehouse.js
// Uses Shopify's predictive search JSON endpoint (1 fast request instead of paging /products.json).
import { httpClient, finalize, absoluteUrl, parsePrice, TIMEOUT_MS, HEADERS } from './helpers.js';

async function search(query) {
	const res = await httpClient.get('https://bakehouse.pk/search/suggest.json', {
		params: {
			q: query,
			'resources[type]': 'product',
			'resources[limit]': 10,
		},
		timeout: TIMEOUT_MS,
		signal: AbortSignal.timeout(TIMEOUT_MS),
		headers: { ...HEADERS, Accept: 'application/json' },
	});

	const products = res.data?.resources?.results?.products || [];
	const items = products
		.map((p) => ({
			title: String(p.title || '').trim(),
			price: parsePrice(p.price),
			link: absoluteUrl(p.url, 'https://bakehouse.pk'),
		}))
		.filter((it) => it.title && !isNaN(it.price));

	return finalize(items, query, 'Bake House');
}

export default search;
