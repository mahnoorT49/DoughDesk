// utils/inventoryHandler.js
// Inventory page handler: orchestrates reading inventory, recording production (+ optional wastage)
// after checking material availability in costingService, and recording finished product sales.
import { getSameCategoryUnits } from '../config/units.js';
import { checkProductionMaterials, resolveProductPricing } from '../services/costingService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';

const round3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;

function formatInventoryMaterial(m) {
	const price = Number(m.price ?? 0);
	const purchaseQuantity = Number(m.purchaseQuantity ?? 0);
	return {
		_id: m._id,
		name: m.name,
		unit: m.unit,
		interchangeableUnits: getSameCategoryUnits(m.unit),
		stockQuantity: Number(m.stock ?? 0),
		averageCost: purchaseQuantity > 0 ? Math.round((price / purchaseQuantity) * 100) / 100 : 0,
		lowStockLevel: Number(m.lowStockLevel ?? 0),
	};
}

function formatInventoryProduct(p, materials) {
	const pricing = resolveProductPricing(p, materials);
	const recipeMaterials = (p.recipe || [])
		.map((r) => materials.find((m) => String(m._id) === String(r.material)))
		.filter(Boolean)
		.map((m) => ({
			_id: m._id,
			name: m.name,
			unit: m.unit,
			interchangeableUnits: getSameCategoryUnits(m.unit),
		}));

	return {
		_id: p._id,
		name: p.name,
		stockQuantity: Number(p.stock ?? 0),
		productionQuantity: Number(p.production ?? 0),
		costPerUnit: pricing.cost.costPerUnit,
		sellingPrice: pricing.hasStoredProfit ? pricing.sellingPrice : (p.sellingPrice ?? null),
		recipeMaterials,
	};
}

function findTargetByIdOrName(list, raw) {
	if (!raw) return null;
	const target = String(raw).trim();
	return (
		list.find((item) => String(item._id) === target) ||
		list.find((item) => String(item.name).trim().toLowerCase() === target.toLowerCase()) ||
		null
	);
}

/**
 * GET /api/inventory
 */
export async function getInventory(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userId = encodeURIComponent(req.userId);

		const [materials, products, stockLogs] = await Promise.all([
			crudRequest(`${baseUrl}/api/crud/materials?user=${userId}`, { authHeader }),
			crudRequest(`${baseUrl}/api/crud/products?user=${userId}`, { authHeader }),
			crudRequest(`${baseUrl}/api/crud/stocklogs?user=${userId}`, { authHeader }),
		]);

		const sortedMaterials = [...materials].sort((a, b) =>
			String(a.name || '').localeCompare(String(b.name || ''))
		);
		const sortedProducts = [...products].sort((a, b) =>
			String(a.name || '').localeCompare(String(b.name || ''))
		);

		const itemNames = new Map();
		sortedMaterials.forEach((m) => itemNames.set(String(m._id), m.name));
		sortedProducts.forEach((p) => itemNames.set(String(p._id), p.name));

		const logs = [...stockLogs]
			.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
			.slice(0, 20)
			.map((l) => ({
				_id: l._id,
				type: l.type,
				itemName: itemNames.get(String(l.material || l.product)) || '(deleted item)',
				quantity: l.quantity,
				unit: l.unit,
				note: l.note,
				createdAt: l.createdAt,
			}));

		res.status(200).json({
			materials: sortedMaterials.map(formatInventoryMaterial),
			products: sortedProducts.map((p) => formatInventoryProduct(p, sortedMaterials)),
			logs,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * POST /api/inventory/produce
 * Body: { product, quantity, hasWastage, wastage: [{ material, quantity, unit, note }], note }
 */
export async function recordProduction(req, res) {
	try {
		const { product: rawProduct, quantity, hasWastage, wastage, note } = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userQuery = encodeURIComponent(req.userId);

		const [products, materials] = await Promise.all([
			crudRequest(`${baseUrl}/api/crud/products?user=${userQuery}`, { authHeader }),
			crudRequest(`${baseUrl}/api/crud/materials?user=${userQuery}`, { authHeader }),
		]);

		const product = findTargetByIdOrName(products, rawProduct);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const wastageItems = hasWastage === false ? [] : (Array.isArray(wastage) ? wastage : []);
		const check = checkProductionMaterials(product, quantity, materials, wastageItems);
		if (!check.ok) {
			return res.status(400).json({ message: check.message });
		}

		// 1. Subtract recipe + wastage amounts from materials via pure CRUD PUT route
		for (const deduction of check.materialDeductions) {
			await crudRequest(
				`${baseUrl}/api/crud/materials?name=${encodeURIComponent(deduction.material.name)}&user=${userQuery}`,
				{
					method: 'PUT',
					authHeader,
					body: { stock: deduction.newStock },
				}
			);
		}

		// 2. Add produced units to finished product stock via pure CRUD PUT route
		const producedQty = Number(quantity);
		const newProductStock = round3(Number(product.stock ?? 0) + producedQty);
		await crudRequest(
			`${baseUrl}/api/crud/products?name=${encodeURIComponent(product.name)}&user=${userQuery}`,
			{
				method: 'PUT',
				authHeader,
				body: { stock: newProductStock },
			}
		);

		// 3. Record 'use' logs (recipe + wastage) and 'produce' log via pure CRUD POST route
		for (const entry of [...check.recipeLogs, ...check.wastageLogs]) {
			await crudRequest(`${baseUrl}/api/crud/stocklogs`, {
				method: 'POST',
				authHeader,
				body: { user: req.userId, type: 'use', ...entry },
			});
		}

		const produceLog = await crudRequest(`${baseUrl}/api/crud/stocklogs`, {
			method: 'POST',
			authHeader,
			body: {
				user: req.userId,
				type: 'produce',
				product: product._id,
				quantity: producedQty,
				unit: 'piece',
				quantityInStockUnit: producedQty,
				note,
			},
		});

		res.status(201).json({
			message: 'Production recorded',
			product: {
				_id: product._id,
				name: product.name,
				stockQuantity: newProductStock,
			},
			log: {
				_id: produceLog._id,
				type: 'produce',
				itemName: product.name,
				quantity: producedQty,
				unit: 'piece',
				note,
				createdAt: produceLog.createdAt,
			},
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * POST /api/inventory/sell
 * Body: { product, quantity }
 */
export async function sellProduct(req, res) {
	try {
		const { product: rawProduct, quantity, note } = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userQuery = encodeURIComponent(req.userId);

		const products = await crudRequest(`${baseUrl}/api/crud/products?user=${userQuery}`, { authHeader });
		const product = findTargetByIdOrName(products, rawProduct);
		if (!product) return res.status(404).json({ message: 'Product not found' });

		const soldQty = Number(quantity);
		const currentStock = Number(product.stock ?? 0);
		if (!Number.isFinite(soldQty) || soldQty <= 0) {
			return res.status(400).json({ message: 'Quantity sold must be more than 0' });
		}
		if (soldQty > currentStock) {
			return res.status(400).json({
				message: `Not enough ${product.name} in stock: have ${currentStock}`,
			});
		}

		const newStock = round3(currentStock - soldQty);
		await crudRequest(
			`${baseUrl}/api/crud/products?name=${encodeURIComponent(product.name)}&user=${userQuery}`,
			{
				method: 'PUT',
				authHeader,
				body: { stock: newStock },
			}
		);

		const sellLog = await crudRequest(`${baseUrl}/api/crud/stocklogs`, {
			method: 'POST',
			authHeader,
			body: {
				user: req.userId,
				type: 'sell',
				product: product._id,
				quantity: soldQty,
				unit: 'piece',
				quantityInStockUnit: soldQty,
				note,
			},
		});

		res.status(200).json({
			message: 'Sale recorded',
			product: {
				_id: product._id,
				name: product.name,
				stockQuantity: newStock,
			},
			log: {
				_id: sellLog._id,
				type: 'sell',
				itemName: product.name,
				quantity: soldQty,
				unit: 'piece',
				note: sellLog.note,
				createdAt: sellLog.createdAt,
			},
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
