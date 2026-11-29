// Production costs, worked out fresh from current material prices. Nothing is saved.
import mongoose from 'mongoose';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import { calculateProductCost } from '../services/costingService.js';
import { calculateFromForm, toBreakdown } from '../services/costCalculatorService.js';

// GET /api/costing - every product with its total cost and cost per unit
const readCosting = async (req, res) => {
	try {
		const products = await Product.find({ user: req.userId }).sort({ name: 1 }).lean();
		const materials = await Material.find({ user: req.userId }).lean();

		res.status(200).json(products.map((p) => {
			const cost = calculateProductCost(p, materials);
			return { _id: p._id, name: p.name, totalCost: cost.totalCost, costPerUnit: cost.costPerUnit };
		}));
	}
	catch (err) {
		res.status(500).json({ message: err.message });
	}
};

// GET /api/costing/:productId - the full cost breakdown
const readCostingByProduct = async (req, res) => {
	try {
		// a bad id, an unknown id and another user's id all give the same 404
		if (!mongoose.isValidObjectId(req.params.productId)) {
			return res.status(404).json({ message: 'Product not found' });
		}
		const product = await Product.findOne({ _id: req.params.productId, user: req.userId }).lean();
		if (!product) {
			return res.status(404).json({ message: 'Product not found' });
		}
		const materials = await Material.find({ user: req.userId }).lean();
		const cost = calculateProductCost(product, materials);

		res.status(200).json({
			product: { _id: product._id, name: product.name, productionQuantity: product.productionQuantity ?? product.production },
			...toBreakdown(cost),
		});
	}
	catch (err) {
		res.status(500).json({ message: err.message });
	}
};

// POST /api/costing/calculate - the Costing page calculator. Saves nothing.
const calculateCosting = async (req, res) => {
	try {
		const materials = await Material.find({ user: req.userId }).lean();
		res.status(200).json(calculateFromForm(req.body, materials));
	}
	catch (err) {
		// InputError carries status 400 (a mistake in the form); anything else is a server error
		res.status(err.status || 500).json({ message: err.message });
	}
};

export { readCosting, readCostingByProduct, calculateCosting };
