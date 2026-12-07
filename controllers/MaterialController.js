import mongoose from 'mongoose';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { UNITS, sameKind } from '../config/units.js';
import { toNumber, numberOrZero } from '../config/validate.js';

// Checks what the client sent. Returns { error } or { data }.
const readBody = (body) => {
	const name = typeof body.name === 'string' ? body.name.trim() : '';
	if (!name) return { error: 'Name is required' };
	if (!UNITS.includes(body.unit)) return { error: 'Unit must be one of: ' + UNITS.join(', ') };

	const price = toNumber(body.price);
	if (price === null || price < 0) return { error: 'Price must be a number, 0 or more' };

	const purchaseQuantity = toNumber(body.purchaseQuantity);
	if (purchaseQuantity === null || purchaseQuantity <= 0) return { error: 'Purchase quantity must be more than 0' };

	const stockQuantity = numberOrZero(body.stockQuantity);
	if (stockQuantity === null || stockQuantity < 0) return { error: 'Stock quantity must be a number, 0 or more' };

	const lowStockLevel = numberOrZero(body.lowStockLevel);
	if (lowStockLevel === null || lowStockLevel < 0) return { error: 'Low stock level must be a number, 0 or more' };

	return { data: { name, unit: body.unit, price, purchaseQuantity, stockQuantity, lowStockLevel } };
};

// The logged-in user's material with this id, or null.
// A bad id, an unknown id and another user's id all give null (so the client gets a 404).
const findMine = async (req) => {
	if (!mongoose.isValidObjectId(req.params.id)) return null;
	return Material.findOne({ _id: req.params.id, user: req.userId });
};

// One place to turn an error into a response
const sendError = (res, err, name) => {
	if (err.code === 11000) return res.status(409).json({ message: 'A material called "' + name + '" already exists' });
	if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
	res.status(err.status || 500).json({ message: err.message || 'Server Error' });
};

// GET /api/materials
const readMaterials = async (req, res) => {
	try {
		res.status(200).json(await Material.find({ user: req.userId }).sort({ name: 1 }));
	}
	catch (err) {
		sendError(res, err);
	}
};

// GET /api/materials/:id
const readMaterial = async (req, res) => {
	try {
		const material = await findMine(req);
		if (!material) return res.status(404).json({ message: 'Material not found' });
		res.status(200).json(material);
	}
	catch (err) {
		sendError(res, err);
	}
};

// POST /api/materials
const createMaterial = async (req, res) => {
	const body = req.body || {};   // req.body is undefined when no JSON was sent
	try {
		const { error, data } = readBody(body);
		if (error) return res.status(400).json({ message: error });

		// the owner always comes from the login token, never from the request body
		const material = new Material({ ...data, user: req.userId });
		await material.save();
		res.status(201).json(material);
	}
	catch (err) {
		sendError(res, err, body.name);
	}
};

// PUT /api/materials/:id
const updateMaterial = async (req, res) => {
	const body = req.body || {};
	try {
		const material = await findMine(req);
		if (!material) return res.status(404).json({ message: 'Material not found' });

		const { error, data } = readBody(body);
		if (error) return res.status(400).json({ message: error });

		// editing a material must not reset its stock (stock changes through restock, use and produce)
		if (body.stockQuantity === undefined) delete data.stockQuantity;
		material.set(data);
		await material.save();
		res.status(200).json(material);
	}
	catch (err) {
		sendError(res, err, body.name);
	}
};

// DELETE /api/materials/:id
const deleteMaterial = async (req, res) => {
	try {
		const material = await findMine(req);
		if (!material) return res.status(404).json({ message: 'Material not found' });

		// a material used in a recipe cannot be deleted
		const product = await Product.findOne({ user: req.userId, 'recipe.material': material._id });
		if (product) {
			return res.status(409).json({ message: 'Cannot delete: this material is used in the recipe of ' + product.name });
		}

		await material.deleteOne();
		res.status(200).json({ message: 'Material deleted' });
	}
	catch (err) {
		sendError(res, err);
	}
};

// how many grams / ml / pieces one of each unit is (only compared within the same kind)
const SIZE = { g: 1, kg: 1000, ml: 1, litre: 1000, piece: 1, dozen: 12 };

// Weighted average cost after adding stock:
// (old quantity x old cost per unit + total paid) / (old quantity + new quantity)
const weightedAverage = (oldQuantity, oldCost, addedQuantity, totalPaid) => {
	return (oldQuantity * oldCost + totalPaid) / (oldQuantity + addedQuantity);
};

// POST /api/inventory/restock   body: { material, quantity, unit, cost }   (cost = total paid)
const restockMaterial = async (req, res) => {
	const body = req.body || {};
	try {
		req.params.id = body.material;
		const material = await findMine(req);
		if (!material) return res.status(404).json({ message: 'Material not found' });

		const quantity = toNumber(body.quantity);
		if (quantity === null || quantity <= 0) return res.status(400).json({ message: 'Quantity must be more than 0' });
		const cost = toNumber(body.cost);
		if (cost === null || cost < 0) return res.status(400).json({ message: 'Total paid must be a number, 0 or more' });
		if (!UNITS.includes(body.unit) || !sameKind(body.unit, material.unit)) {
			return res.status(400).json({ message: 'Wrong unit: ' + material.name + ' is measured in ' + material.unit });
		}

		// change the quantity into the material's own unit (e.g. 2 kg -> 2000 g)
		const added = quantity * SIZE[body.unit] / SIZE[material.unit];

		material.averageCost = weightedAverage(material.stockQuantity, material.averageCost || 0, added, cost);
		material.stockQuantity = Math.round((material.stockQuantity + added) * 1000) / 1000;
		await material.save();

		const log = await StockLog.create({
			user: req.userId, type: 'restock', material: material._id,
			quantity, unit: body.unit, quantityInStockUnit: added, note: body.note
		});
		res.status(201).json({ material, log });
	}
	catch (err) {
		sendError(res, err);
	}
};

export { readMaterials, readMaterial, createMaterial, updateMaterial, deleteMaterial, restockMaterial, weightedAverage };
export default { readMaterials, readMaterial, createMaterial, updateMaterial, deleteMaterial, restockMaterial };
