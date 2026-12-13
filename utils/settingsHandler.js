// utils/settingsHandler.js
// Settings page handler: exports all user data (materials, products, activity logs)
// via pure CRUD fetch() calls, and deletes all user inventory data on request.
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { getBaseUrl, crudRequest } from './apiClient.js';
import { getSessionEmail } from './session.js';

/**
 * GET /api/settings/export
 * Returns { userEmail, exportedAt, materials, products, logs } matching Settings.jsx CSV & backup builders.
 */
export async function exportUserData(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userId = encodeURIComponent(req.userId);

		const [rawMaterials, rawProducts, rawLogs] = await Promise.all([
			crudRequest(`${baseUrl}/api/crud/materials?user=${userId}`, { authHeader }),
			crudRequest(`${baseUrl}/api/crud/products?user=${userId}`, { authHeader }),
			crudRequest(`${baseUrl}/api/crud/stocklogs?user=${userId}`, { authHeader }),
		]);

		const materials = [...rawMaterials]
			.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
			.map((m) => {
				const price = Number(m.price ?? 0);
				const purchaseQuantity = Number(m.purchaseQuantity ?? 0);
				return {
					_id: m._id,
					name: m.name,
					unit: m.unit,
					averageCost: purchaseQuantity > 0 ? Math.round((price / purchaseQuantity) * 100) / 100 : 0,
					stockQuantity: Number(m.stock ?? 0),
					lowStockLevel: Number(m.lowStockLevel ?? 0),
				};
			});

		const matMap = new Map(materials.map((m) => [String(m._id), m]));
		const products = [...rawProducts]
			.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
			.map((p) => ({
				_id: p._id,
				name: p.name,
				stockQuantity: Number(p.stock ?? 0),
				productionQuantity: Number(p.production ?? 0),
				labourCost: Number(p.labourCost ?? 0),
				otherCosts: Number(p.otherCost ?? 0),
				sellingPrice: Number(p.sellingPrice ?? 0),
				recipe: (p.recipe || []).map((r) => {
					const m = matMap.get(String(r.material));
					return {
						material: m ? { _id: m._id, name: m.name, unit: m.unit } : r.material,
						quantityUsed: Number(r.quantity ?? r.quantityUsed ?? 0),
						unit: r.unit,
					};
				}),
			}));

		const nameMap = new Map();
		materials.forEach((m) => nameMap.set(String(m._id), m.name));
		products.forEach((p) => nameMap.set(String(p._id), p.name));

		const logs = [...rawLogs]
			.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
			.map((l) => ({
				_id: l._id,
				type: l.type,
				itemName: nameMap.get(String(l.material || l.product)) || '(deleted item)',
				quantity: l.quantity,
				unit: l.unit,
				note: l.note || '',
				createdAt: l.createdAt,
			}));

		res.status(200).json({
			userEmail: req.userEmail || getSessionEmail(req.userId),
			exportedAt: new Date().toISOString(),
			materials,
			products,
			logs,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * DELETE /api/settings/inventory
 * Permanently deletes all materials, products, and stock logs for the logged-in user.
 */
export async function deleteAllInventory(req, res) {
	try {
		await Promise.all([
			Material.deleteMany({ user: req.userId }),
			Product.deleteMany({ user: req.userId }),
			StockLog.deleteMany({ user: req.userId }),
		]);

		res.status(200).json({ message: 'All inventory data deleted' });
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
