// GET /api/dashboard - the numbers for the Dashboard page
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { buildDashboard } from '../services/dashboardService.js';

const readDashboard = async (req, res) => {
	try {
		// every query is limited to the logged-in user (req.userId is set by requireAuth)
		const materials = await Material.find({ user: req.userId }).sort({ name: 1 }).lean();
		const productCount = await Product.countDocuments({ user: req.userId });
		const logs = await StockLog.find({ user: req.userId }).sort({ createdAt: -1 }).limit(5).lean();

		res.status(200).json(buildDashboard(materials, productCount, logs));
	}
	catch (err) {
		res.status(500).json({ message: err.message });
	}
};

export { readDashboard };
