import mongoose from 'mongoose';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { UNITS, convertQuantity } from '../config/units.js';
import { toNumber } from '../config/validate.js';
import { calculateProductCost } from '../services/costingService.js';

// stock is kept to 3 decimals so 0.1 + 0.2 does not become 0.30000000000000004
const round3 = (n) => Math.round(n * 1000) / 1000;

// a product the way the Inventory table (and the Products table) shows it
const productRow = (p, materials) => ({
	_id: p._id,
	name: p.name,
	stockQuantity: p.stockQuantity,
	productionQuantity: p.productionQuantity,
	sellingPrice: p.sellingPrice,
	costPerUnit: calculateProductCost(p, materials).costPerUnit
});

// a stock log with the name of the material or product it is about
const logRow = (log, names) => ({
	_id: log._id,
	type: log.type,
	itemName: names.get(String(log.material || log.product)) || '(deleted item)',
	quantity: log.quantity,
	unit: log.unit,
	note: log.note,
	createdAt: log.createdAt
});

// GET /api/inventory   (the whole Inventory page)
const readInventory = async (req, res) => {
	try {
		const materials = await Material.find({ user: req.userId }).sort({ name: 1 });   // documents, so averageCost is included
		const products = await Product.find({ user: req.userId }).sort({ name: 1 }).lean();
		const logs = await StockLog.find({ user: req.userId }).sort({ createdAt: -1, _id: -1 }).limit(20).lean();

		const names = new Map();
		materials.forEach((m) => names.set(String(m._id), m.name));
		products.forEach((p) => names.set(String(p._id), p.name));

		res.status(200).json({
			materials,
			products: products.map((p) => productRow(p, materials)),
			logs: logs.map((log) => logRow(log, names))
		});
	}
	catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
};

// POST /api/inventory/produce   body: { product, quantity }
// The recipe is the amount for one batch (productionQuantity units), so making
// "quantity" units uses recipe amount x quantity / productionQuantity of each material.
const produceProduct = async (req, res) => {
	const body = req.body || {};
	try {
		const product = mongoose.isValidObjectId(body.product)
			? await Product.findOne({ _id: body.product, user: req.userId })
			: null;
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const quantity = toNumber(body.quantity);
		if (quantity === null || !Number.isInteger(quantity) || quantity < 1) {
			return res.status(400).json({ message: 'Quantity must be a whole number, 1 or more' });
		}
		if (!(product.productionQuantity > 0)) {
			return res.status(400).json({ message: 'Set units per batch for ' + product.name + ' first' });
		}

		// 1. work out what this production needs (nothing is changed yet)
		const materials = await Material.find({ user: req.userId });
		const needs = [];
		for (const item of product.recipe) {
			const material = materials.find((m) => String(m._id) === String(item.material));
			if (!material) return res.status(400).json({ message: 'A material in the recipe of ' + product.name + ' no longer exists' });

			const used = item.quantityUsed * quantity / product.productionQuantity;   // in the recipe's unit
			const needed = convertQuantity(used, item.unit, material.unit);           // in the material's unit
			if (needed === null) return res.status(400).json({ message: 'Wrong unit for ' + material.name + ': the recipe uses ' + item.unit + ' but it is measured in ' + material.unit });

			needs.push({ material, item, used: round3(used), needed: round3(needed) });
		}

		// 2. is there enough of everything?
		for (const n of needs) {
			if (n.needed > n.material.stockQuantity) {
				return res.status(400).json({
					message: 'Not enough ' + n.material.name + ' in stock: need ' + n.needed + ' ' + n.material.unit + ', have ' + n.material.stockQuantity + ' ' + n.material.unit
				});
			}
		}

		// 3. everything is fine: take the materials out, add the products, write the log
		for (const n of needs) {
			n.material.stockQuantity = round3(n.material.stockQuantity - n.needed);
			await n.material.save();
		}
		product.stockQuantity = round3(product.stockQuantity + quantity);
		await product.save();

		// "used" entries first and the "produce" entry last, so Recent Activity shows the production on top
		const entries = needs.map((n) => ({
			user: req.userId, type: 'use', material: n.material._id,
			quantity: n.used, unit: n.item.unit, quantityInStockUnit: n.needed,
			note: 'Used to make ' + quantity + ' ' + product.name
		}));
		entries.push({
			user: req.userId, type: 'produce', product: product._id,
			quantity, unit: 'piece', quantityInStockUnit: quantity, note: body.note
		});
		const logs = await StockLog.create(entries);
		const log = logs[logs.length - 1];

		res.status(201).json({
			product: productRow(product, materials),
			log: { _id: log._id, type: log.type, itemName: product.name, quantity: log.quantity, unit: log.unit, note: log.note, createdAt: log.createdAt }
		});
	}
	catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
};

// POST /api/inventory/use   body: { material, quantity, unit, note }
// Takes some of a material out of stock (used outside a recipe, spilled, thrown away...).
const useMaterial = async (req, res) => {
	const body = req.body || {};
	try {
		const material = mongoose.isValidObjectId(body.material)
			? await Material.findOne({ _id: body.material, user: req.userId })
			: null;
		if (!material) return res.status(404).json({ message: 'Material not found' });

		const quantity = toNumber(body.quantity);
		if (quantity === null || quantity <= 0) return res.status(400).json({ message: 'Quantity must be more than 0' });

		// change the quantity into the material's own unit (e.g. 500 g -> 0.5 kg); null means g/ml/piece do not mix
		const needed = UNITS.includes(body.unit) ? convertQuantity(quantity, body.unit, material.unit) : null;
		if (needed === null) return res.status(400).json({ message: 'Wrong unit: ' + material.name + ' is measured in ' + material.unit });

		const used = round3(needed);
		if (used > material.stockQuantity) {
			return res.status(400).json({
				message: 'Not enough ' + material.name + ' in stock: need ' + used + ' ' + material.unit + ', have ' + material.stockQuantity + ' ' + material.unit
			});
		}

		material.stockQuantity = round3(material.stockQuantity - used);
		await material.save();

		const log = await StockLog.create({
			user: req.userId, type: 'use', material: material._id,
			quantity, unit: body.unit, quantityInStockUnit: used, note: body.note
		});
		res.status(201).json({
			material,
			log: { _id: log._id, type: log.type, itemName: material.name, quantity: log.quantity, unit: log.unit, note: log.note, createdAt: log.createdAt }
		});
	}
	catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
};

// POST /api/inventory/sell   body: { product, quantity, note }
// Takes sold products out of stock.
const sellProduct = async (req, res) => {
	const body = req.body || {};
	try {
		const product = mongoose.isValidObjectId(body.product)
			? await Product.findOne({ _id: body.product, user: req.userId })
			: null;
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const quantity = toNumber(body.quantity);
		if (quantity === null || !Number.isInteger(quantity) || quantity < 1) {
			return res.status(400).json({ message: 'Quantity must be a whole number, 1 or more' });
		}
		if (quantity > product.stockQuantity) {
			return res.status(400).json({ message: 'Not enough ' + product.name + ' in stock: have ' + product.stockQuantity });
		}

		product.stockQuantity = round3(product.stockQuantity - quantity);
		await product.save();

		const log = await StockLog.create({
			user: req.userId, type: 'sell', product: product._id,
			quantity, unit: 'piece', quantityInStockUnit: quantity, note: body.note
		});
		const materials = await Material.find({ user: req.userId });
		res.status(201).json({
			product: productRow(product, materials),
			log: { _id: log._id, type: log.type, itemName: product.name, quantity: log.quantity, unit: log.unit, note: log.note, createdAt: log.createdAt }
		});
	}
	catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
};

export { readInventory, produceProduct, useMaterial, sellProduct };
export default { readInventory, produceProduct, useMaterial, sellProduct };
