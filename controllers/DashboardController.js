import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';

// GET /api/dashboard
// Sends everything the Dashboard page shows, only for the logged-in user
const readDashboard = async (req, res) => {
	try {
		// req.userId is set by reqAuth (config/auth_handler.js)
		const materials = await Material.find({ user: req.userId }).sort({ name: 1 });
		const productCount = await Product.countDocuments({ user: req.userId });
		const logs = await StockLog.find({ user: req.userId })
			.sort({ createdAt: -1 })
			.limit(5)
			.populate('material', 'name')
			.populate('product', 'name');

		// split materials into low stock and out of stock
		const lowStock = [];
		const outOfStock = [];
		for (const m of materials) {
			const stock = m.stockQuantity || 0;           // empty means 0
			const level = m.lowStockLevel || 0;   // 0 means no alert

			if (stock === 0) {
				outOfStock.push({ _id: m._id, name: m.name, unit: m.unit });
			}
			else if (level > 0 && stock <= level) {
				// the frontend expects the name "stockQuantity", our model calls it "stock"
				lowStock.push({ _id: m._id, name: m.name, unit: m.unit, stockQuantity: stock, lowStockLevel: level });
			}
		}

		// recent activity: "use" logs have a material, "produce" logs have a product
		const recentLogs = logs.map((log) => {
			const item = log.type === 'use' ? log.material : log.product;
			return {
				_id: log._id,
				type: log.type,
				itemName: item ? item.name : '(deleted item)',
				quantity: log.quantity,
				unit: log.unit,
				note: log.note,
				createdAt: log.createdAt
			};
		});

		res.status(200).json({
			materialCount: materials.length,
			productCount,
			lowStock,
			outOfStock,
			recentLogs
		});
	}
	catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
};

export default { readDashboard };
