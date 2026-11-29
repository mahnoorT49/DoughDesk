// GET /api/prices?q=flour - price comparison across online stores
import { comparePrices } from '../services/priceService.js';

const searchPrices = async (req, res) => {
	try {
		const query = String(req.query.q || '').trim();
		if (!query) {
			return res.status(400).json({ message: 'Type a material name to search for' });
		}
		if (query.length > 60) {
			return res.status(400).json({ message: 'Search text is too long' });
		}
		res.status(200).json(await comparePrices(query));
	}
	catch (err) {
		res.status(500).json({ message: err.message });
	}
};

export { searchPrices };
