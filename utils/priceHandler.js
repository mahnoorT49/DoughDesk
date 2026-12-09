// utils/priceHandler.js
// Price comparison page handler: searches supported online stores via priceService.
import { comparePrices } from '../services/priceService.js';

/**
 * GET /api/prices?q=flour
 */
export async function searchPrices(req, res) {
	try {
		const query = String(req.query.q || '').trim();
		if (!query) {
			return res.status(400).json({ message: 'Type a material name to search for' });
		}

		const data = await comparePrices(query);
		res.status(200).json(data);
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
