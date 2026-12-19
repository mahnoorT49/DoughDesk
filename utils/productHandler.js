// utils/productHandler.js
// Products page handler: resolves materials/recipes, computes cost & selling price via costingService,
// exports interchangeable unit groups, and forwards pure CRUD operations to /api/crud/products via fetch().
import {
	UNIT_CATEGORIES,
	getUnitCategory,
	getSameCategoryUnits,
	getUnitCategoriesList,
} from '../config/units.js';
import { resolveProductPricing } from '../services/costingService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';
import { getSessionEmail } from './session.js';

async function fetchProductsAndMaterials(baseUrl, userId, authHeader) {
	const [products, materials] = await Promise.all([
		crudRequest(`${baseUrl}/api/crud/products?user=${encodeURIComponent(userId)}`, { authHeader }),
		crudRequest(`${baseUrl}/api/crud/materials?user=${encodeURIComponent(userId)}`, { authHeader }),
	]);
	return { products, materials };
}

// Resolves a selected product by URL :idOrName, ?name=, or body.currentName
function findProductTarget(products, req) {
	const raw = req.params.idOrName || req.query.name || req.body?.currentName;
	if (!raw) return null;
	const target = String(raw).trim();
	return (
		products.find((p) => String(p._id) === target) ||
		products.find((p) => String(p.name).trim().toLowerCase() === target.toLowerCase()) ||
		null
	);
}

// Resolves recipe material references (accepts either material _id or material name)
function buildRecipe(items = [], materials = []) {
	return items.map((item) => {
		const rawMat = String(item.material || '').trim();
		const mat =
			materials.find((m) => String(m._id) === rawMat) ||
			materials.find((m) => String(m.name).trim().toLowerCase() === rawMat.toLowerCase());

		return {
			material: mat ? mat._id : item.material,
			quantity: Number(item.quantityUsed ?? item.quantity ?? 0),
			unit: item.unit || mat?.unit || '',
		};
	});
}

function formatProductRow(product, materials) {
	const pricing = resolveProductPricing(product, materials);
	return {
		_id: product._id,
		name: product.name,
		stockQuantity: Number(product.stock ?? 0),
		productionQuantity: Number(product.production ?? 0),
		costPerUnit: pricing.cost.costPerUnit,
		sellingPrice: pricing.hasStoredProfit ? pricing.sellingPrice : (product.sellingPrice ?? null),
	};
}

function formatProductDetail(product, materials) {
	const pricing = resolveProductPricing(product, materials);
	const sellingPrice = pricing.hasStoredProfit
		? pricing.sellingPrice
		: (pricing.sellingPrice ?? 0);
	const profitPercentage = pricing.profitPercentage ?? 0;

	return {
		_id: product._id,
		name: product.name,
		stockQuantity: Number(product.stock ?? 0),
		productionQuantity: Number(product.production ?? 0),
		labourCost: Number(product.labourCost ?? 0),
		otherCosts: Number(product.otherCost ?? 0),
		costPerUnit: pricing.cost.costPerUnit,
		profitPercentage,
		sellingPrice,
		recipe: (product.recipe || []).map((r) => {
			const mat = materials.find((m) => String(m._id) === String(r.material));
			return {
				material: mat
					? { _id: mat._id, name: mat.name, unit: mat.unit }
					: { _id: r.material, name: 'Deleted material', unit: '' },
				quantityUsed: Number(r.quantity ?? r.quantityUsed ?? 0),
				unit: r.unit,
				interchangeableUnits: mat ? getSameCategoryUnits(mat.unit) : [],
			};
		}),
		createdAt: product.createdAt,
		updatedAt: product.updatedAt,
	};
}

/**
 * GET /api/products/units
 * Optional ?unit=kg returns interchangeable units for that unit; otherwise returns all unit categories.
 */
export function getProductUnits(req, res) {
	if (req.query.unit) {
		const unit = String(req.query.unit).trim();
		return res.status(200).json({
			unit,
			category: getUnitCategory(unit),
			units: getSameCategoryUnits(unit),
		});
	}

	res.status(200).json({
		categories: getUnitCategoriesList(),
		map: UNIT_CATEGORIES,
	});
}

/**
 * GET /api/products
 */
export async function getProducts(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const { products, materials } = await fetchProductsAndMaterials(baseUrl, req.userId, authHeader);

		const sorted = [...products].sort((a, b) =>
			String(a.name || '').localeCompare(String(b.name || ''))
		);

		if (req.query.name) {
			const target = String(req.query.name).trim().toLowerCase();
			const filtered = sorted.filter((p) => String(p.name).trim().toLowerCase() === target);
			return res.status(200).json(filtered.map((p) => formatProductRow(p, materials)));
		}

		res.status(200).json(sorted.map((p) => formatProductRow(p, materials)));
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * GET /api/products/:idOrName
 * View a single product in detail by ID or by product name in the URL.
 */
export async function getProductDetail(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const { products, materials } = await fetchProductsAndMaterials(baseUrl, req.userId, authHeader);

		const product = findProductTarget(products, req);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		res.status(200).json(formatProductDetail(product, materials));
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * POST /api/products
 * Registers a product using the form fields:
 * name, productionQuantity, labourCost, otherCosts, profitPercentage, recipe.
 */
export async function registerProduct(req, res) {
	try {
		const body = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const materials = await crudRequest(
			`${baseUrl}/api/crud/materials?user=${encodeURIComponent(req.userId)}`,
			{ authHeader }
		);

		const recipe = buildRecipe(body.recipe || [], materials);
		const productInput = {
			user: req.userId,
			name: String(body.name || '').trim(),
			stock: 0,
			production: Number(body.productionQuantity ?? body.production ?? 0),
			labourCost: Number(body.labourCost ?? 0),
			otherCost: Number(body.otherCosts ?? body.otherCost ?? 0),
			recipe,
		};

		const profitPercentage = Number(body.profitPercentage ?? 0);
		productInput.profitPercentage = profitPercentage;
		const initialPricing = resolveProductPricing(productInput, materials, profitPercentage);
		productInput.sellingPrice = initialPricing.sellingPrice ?? 0;

		const created = await crudRequest(`${baseUrl}/api/crud/products`, {
			method: 'POST',
			authHeader,
			body: productInput,
		});

		res.status(201).json({
			userEmail: req.userEmail || getSessionEmail(req.userId),
			product: formatProductDetail(created, materials),
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * PUT /api/products/:idOrName  (or PUT /api/products?name=... or body.currentName)
 * Only edits the product form fields (stock is never modified here).
 */
export async function editProduct(req, res) {
	try {
		const body = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const { products, materials } = await fetchProductsAndMaterials(baseUrl, req.userId, authHeader);

		const current = findProductTarget(products, req);
		if (!current) return res.status(404).json({ message: 'Product not found' });

		const currentPricing = resolveProductPricing(current, materials);
		const existingProfit = currentPricing.profitPercentage ?? 0;

		const updatedFields = {
			name: body.name !== undefined ? String(body.name).trim() : current.name,
			production:
				body.productionQuantity !== undefined || body.production !== undefined
					? Number(body.productionQuantity ?? body.production)
					: Number(current.production ?? 0),
			labourCost: body.labourCost !== undefined ? Number(body.labourCost) : Number(current.labourCost ?? 0),
			otherCost:
				body.otherCosts !== undefined || body.otherCost !== undefined
					? Number(body.otherCosts ?? body.otherCost)
					: Number(current.otherCost ?? 0),
			recipe: body.recipe !== undefined ? buildRecipe(body.recipe, materials) : current.recipe,
		};

		const nextProfit =
			body.profitPercentage !== undefined ? Number(body.profitPercentage) : existingProfit;
		updatedFields.profitPercentage = nextProfit;
		const nextPricing = resolveProductPricing(updatedFields, materials, nextProfit);
		updatedFields.sellingPrice = nextPricing.sellingPrice ?? 0;

		await crudRequest(
			`${baseUrl}/api/crud/products?name=${encodeURIComponent(current.name)}&user=${encodeURIComponent(req.userId)}`,
			{
				method: 'PUT',
				authHeader,
				body: updatedFields,
			}
		);

		const updatedList = await crudRequest(
			`${baseUrl}/api/crud/products?user=${encodeURIComponent(req.userId)}`,
			{ authHeader }
		);
		const updated = updatedList.find((p) => String(p._id) === String(current._id)) || {
			...current,
			...updatedFields,
		};

		res.status(200).json({
			message: 'Product updated',
			product: formatProductDetail(updated, materials),
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * DELETE /api/products/:idOrName  (or DELETE /api/products?name=...)
 */
export async function removeProduct(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const products = await crudRequest(
			`${baseUrl}/api/crud/products?user=${encodeURIComponent(req.userId)}`,
			{ authHeader }
		);

		const current = findProductTarget(products, req);
		if (!current) return res.status(404).json({ message: 'Product not found' });

		await crudRequest(
			`${baseUrl}/api/crud/products?name=${encodeURIComponent(current.name)}&user=${encodeURIComponent(req.userId)}`,
			{
				method: 'DELETE',
				authHeader,
			}
		);

		res.status(200).json({ message: 'Product deleted' });
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
