import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Material from '../models/Material.js';
import { UNITS, sameKind } from '../config/units.js';
import { toNumber, numberOrZero } from '../config/validate.js';
import { calculateProductCost, calculateSellingPrice } from '../services/costingService.js';

// Checks what the client sent. Returns { error } or { data }.
// "materials" is the logged-in user's materials, used to check the recipe.
const readBody = (body, materials) => {
	const name = typeof body.name === 'string' ? body.name.trim() : '';
	if (!name) return { error: 'Name is required' };

	const productionQuantity = toNumber(body.productionQuantity);
	if (productionQuantity === null || productionQuantity <= 0) return { error: 'Units per batch must be more than 0' };

	const labourCost = numberOrZero(body.labourCost);
	if (labourCost === null || labourCost < 0) return { error: 'Labour cost must be a number, 0 or more' };

	const otherCosts = numberOrZero(body.otherCosts);
	if (otherCosts === null || otherCosts < 0) return { error: 'Other costs must be a number, 0 or more' };

	const stockQuantity = numberOrZero(body.stockQuantity);
	if (stockQuantity === null || stockQuantity < 0) return { error: 'Stock quantity must be a number, 0 or more' };

	// profit is a share of the selling price, so 100% or more is impossible
	const profitPercentage = numberOrZero(body.profitPercentage);
	if (profitPercentage === null || profitPercentage < 0 || profitPercentage >= 100) {
		return { error: 'Profit percentage must be a number from 0 to less than 100' };
	}

	// the recipe: a list of { material, quantityUsed, unit }
	const items = body.recipe === undefined ? [] : body.recipe;
	if (!Array.isArray(items)) return { error: 'Recipe must be a list of materials' };

	const recipe = [];
	for (const item of items) {
		const row = item || {};
		const material = mongoose.isValidObjectId(row.material)
			? materials.find((m) => String(m._id) === String(row.material))
			: null;
		if (!material) return { error: 'A material in the recipe was not found' };
		if (recipe.some((r) => String(r.material) === String(material._id))) {
			return { error: 'Each material can only be used once in a recipe (' + material.name + ' is repeated)' };
		}

		const quantityUsed = toNumber(row.quantityUsed);
		if (quantityUsed === null || quantityUsed <= 0) return { error: material.name + ': quantity must be more than 0' };
		if (!UNITS.includes(row.unit) || !sameKind(row.unit, material.unit)) {
			return { error: material.name + ': unit must match ' + material.unit + ' (for example g and kg go together)' };
		}
		recipe.push({ material: material._id, quantityUsed, unit: row.unit });
	}

	const data = { name, productionQuantity, labourCost, otherCosts, stockQuantity, profitPercentage, recipe };

	// selling price = cost per unit plus the profit percentage (0 if the cost cannot be worked out)
	const cost = calculateProductCost(data, materials);
	data.sellingPrice = calculateSellingPrice(cost.costPerUnit, profitPercentage) || 0;

	return { data };
};

// The logged-in user's product with this id, or null.
// A bad id, an unknown id and another user's id all give null (so the client gets a 404).
const findMine = async (req) => {
	if (!mongoose.isValidObjectId(req.params.id)) return null;
	return Product.findOne({ _id: req.params.id, user: req.userId });
};

// One product the way the client wants it: recipe items show the material's name and unit, plus costPerUnit
const present = (product, materials) => {
	const { __v, ...plain } = product.toObject ? product.toObject() : product;
	const cost = calculateProductCost(plain, materials);
	return {
		...plain,
		recipe: plain.recipe.map((r) => {
			const m = materials.find((x) => String(x._id) === String(r.material));
			return {
				material: m ? { _id: m._id, name: m.name, unit: m.unit } : { _id: r.material, name: 'Deleted material', unit: '' },
				quantityUsed: r.quantityUsed,
				unit: r.unit
			};
		}),
		costPerUnit: cost.costPerUnit
	};
};

// One place to turn an error into a response
const sendError = (res, err, name) => {
	if (err.code === 11000) return res.status(409).json({ message: 'A product called "' + name + '" already exists' });
	if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
	res.status(err.status || 500).json({ message: err.message || 'Server Error' });
};

// GET /api/products   (the Products table: Name, Quantity, Cost, Price)
const readProducts = async (req, res) => {
	try {
		const products = await Product.find({ user: req.userId }).sort({ name: 1 }).lean();
		const materials = await Material.find({ user: req.userId }).lean();

		res.status(200).json(products.map((p) => ({
			_id: p._id,
			name: p.name,
			stockQuantity: p.stockQuantity,
			productionQuantity: p.productionQuantity,
			sellingPrice: p.sellingPrice,
			costPerUnit: calculateProductCost(p, materials).costPerUnit
		})));
	}
	catch (err) {
		sendError(res, err);
	}
};

// GET /api/products/:id
const readProduct = async (req, res) => {
	try {
		const product = await findMine(req);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const materials = await Material.find({ user: req.userId }).lean();
		res.status(200).json(present(product, materials));
	}
	catch (err) {
		sendError(res, err);
	}
};

// POST /api/products
const createProduct = async (req, res) => {
	const body = req.body || {};   // req.body is undefined when no JSON was sent
	try {
		const materials = await Material.find({ user: req.userId }).lean();
		const { error, data } = readBody(body, materials);
		if (error) return res.status(400).json({ message: error });

		// the owner always comes from the login token, never from the request body
		const product = new Product({ ...data, user: req.userId });
		await product.save();
		res.status(201).json(present(product, materials));
	}
	catch (err) {
		sendError(res, err, body.name);
	}
};

// PUT /api/products/:id
const updateProduct = async (req, res) => {
	const body = req.body || {};
	try {
		const product = await findMine(req);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const materials = await Material.find({ user: req.userId }).lean();
		const { error, data } = readBody(body, materials);
		if (error) return res.status(400).json({ message: error });

		// editing a product must not reset its stock (stock changes through produce)
		if (body.stockQuantity === undefined) delete data.stockQuantity;
		product.set(data);
		await product.save();
		res.status(200).json(present(product, materials));
	}
	catch (err) {
		sendError(res, err, body.name);
	}
};

// DELETE /api/products/:id
const deleteProduct = async (req, res) => {
	try {
		const product = await findMine(req);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		await product.deleteOne();
		res.status(200).json({ message: 'Product deleted' });
	}
	catch (err) {
		sendError(res, err);
	}
};

// used by Settings ("delete all my inventory")
const deleteAllProducts = async (req, res) => {
	try {
		await Product.deleteMany({ user: req.userId });
		res.status(200).json({ message: 'Products deleted' });
	}
	catch (err) {
		sendError(res, err);
	}
};

export { readProducts, readProduct, createProduct, updateProduct, deleteProduct, deleteAllProducts };
export default { readProducts, readProduct, createProduct, updateProduct, deleteProduct, deleteAllProducts };
