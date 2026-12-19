// utils/materialHandler.js
// Materials page handler: resolves selected material (by name or id), keeps only the 3 material fields,
// and forwards CRUD operations to /api/crud/materials via fetch().
import { UNIT_CATEGORIES, getUnitCategory, getUnitCategoriesList } from '../config/units.js';
import { convertUnit, resolveProductPricing } from '../services/costingService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';
import { getSessionEmail } from './session.js';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const round3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;

function formatMaterial(m) {
	const stock = Number(m.stock ?? 0);
	const price = Number(m.price ?? 0);
	const purchaseQuantity = Number(m.purchaseQuantity ?? 0);

	return {
		_id: m._id,
		name: m.name,
		unit: m.unit,
		unitCategory: getUnitCategory(m.unit),
		lowStockLevel: Number(m.lowStockLevel ?? 0),
		stockQuantity: stock,
		price,
		purchaseQuantity,
		averageCost: purchaseQuantity > 0 ? Math.round((price / purchaseQuantity) * 100) / 100 : 0,
		createdAt: m.createdAt,
		updatedAt: m.updatedAt,
	};
}

async function fetchMaterialsForUser(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/materials?user=${encodeURIComponent(userId)}`, { authHeader });
}

// Resolves a selected material from :id, ?name=, or body.currentName / body.selectedName
function findMaterialTarget(materials, req) {
	if (req.params.id) {
		return materials.find((m) => String(m._id) === String(req.params.id)) || null;
	}
	const lookupName = req.query.name || req.body?.currentName || req.body?.selectedName;
	if (lookupName) {
		const target = String(lookupName).trim().toLowerCase();
		return materials.find((m) => String(m.name).trim().toLowerCase() === target) || null;
	}
	return null;
}

/**
 * GET /api/materials/units
 * Exports unit categories and dropdown options from config/units.js.
 */
export function getUnitCategories(req, res) {
	res.status(200).json({
		categories: getUnitCategoriesList(),
		map: UNIT_CATEGORIES,
	});
}

/**
 * GET /api/materials
 */
export async function getMaterials(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const materials = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);

		const sorted = [...materials].sort((a, b) =>
			String(a.name || '').localeCompare(String(b.name || ''))
		);

		if (req.query.name) {
			const queryName = String(req.query.name).trim().toLowerCase();
			const filtered = sorted.filter((m) => String(m.name).trim().toLowerCase() === queryName);
			return res.status(200).json(filtered.map(formatMaterial));
		}

		res.status(200).json(sorted.map(formatMaterial));
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * GET /api/materials/:id
 */
export async function getMaterialById(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const materials = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);
		const material = findMaterialTarget(materials, req);
		if (!material) return res.status(404).json({ message: 'Material not found' });

		res.status(200).json(formatMaterial(material));
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * POST /api/materials
 * Registers a material using only name, unit, and lowStockLevel.
 */
export async function registerMaterial(req, res) {
	try {
		const { name, unit, lowStockLevel = 0 } = req.body || {};
		const created = await crudRequest(`${getBaseUrl(req)}/api/crud/materials`, {
			method: 'POST',
			authHeader: req.headers.authorization || '',
			body: {
				user: req.userId,
				name: String(name || '').trim(),
				unit,
				lowStockLevel: Number(lowStockLevel),
				stock: 0,
				price: 0,
				purchaseQuantity: 0,
			},
		});

		res.status(201).json({
			userEmail: req.userEmail || getSessionEmail(req.userId),
			material: formatMaterial(created),
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * PUT /api/materials/:id  (or PUT /api/materials?name=... or body.currentName)
 * Resolves the selected material (name <-> id) and updates only name, unit, and lowStockLevel.
 */
export async function editMaterial(req, res) {
	try {
		const { name, unit, lowStockLevel } = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const materials = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);

		const current = findMaterialTarget(materials, req);
		if (!current) return res.status(404).json({ message: 'Material not found' });

		const updatedFields = {
			name: name !== undefined ? String(name).trim() : current.name,
			unit: unit !== undefined ? unit : current.unit,
			lowStockLevel: lowStockLevel !== undefined ? Number(lowStockLevel) : Number(current.lowStockLevel ?? 0),
		};

		await crudRequest(
			`${baseUrl}/api/crud/materials?name=${encodeURIComponent(current.name)}&user=${encodeURIComponent(req.userId)}`,
			{
				method: 'PUT',
				authHeader,
				body: updatedFields,
			}
		);

		const updatedList = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);
		const updated = updatedList.find((m) => String(m._id) === String(current._id)) || {
			...current,
			...updatedFields,
		};

		res.status(200).json({
			message: 'Material updated',
			material: formatMaterial(updated),
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * DELETE /api/materials/:id  (or DELETE /api/materials?name=...)
 */
export async function removeMaterial(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const [materials, products] = await Promise.all([
			fetchMaterialsForUser(baseUrl, req.userId, authHeader),
			crudRequest(`${baseUrl}/api/crud/products?user=${encodeURIComponent(req.userId)}`, { authHeader }),
		]);

		const current = findMaterialTarget(materials, req);
		if (!current) return res.status(404).json({ message: 'Material not found' });

		const usedInProduct = products.find((p) =>
			Array.isArray(p.recipe) && p.recipe.some((r) => String(r.material) === String(current._id))
		);
		if (usedInProduct) {
			return res.status(409).json({
				message: `Cannot delete: this material is used in the recipe of ${usedInProduct.name}`,
			});
		}

		await crudRequest(
			`${baseUrl}/api/crud/materials?name=${encodeURIComponent(current.name)}&user=${encodeURIComponent(req.userId)}`,
			{
				method: 'DELETE',
				authHeader,
			}
		);

		res.status(200).json({ message: 'Material deleted' });
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

async function syncProductPricesForMaterial(baseUrl, userId, authHeader, materialId, materials) {
	const products = await crudRequest(
		`${baseUrl}/api/crud/products?user=${encodeURIComponent(userId)}`,
		{ authHeader }
	);
	const affected = (products || []).filter((p) => {
		if (p.profitPercentage === undefined || p.profitPercentage === null) return false;
		return (p.recipe || []).some((r) => String(r.material?._id || r.material) === String(materialId));
	});

	await Promise.all(
		affected.map((p) => {
			const pricing = resolveProductPricing(p, materials);
			const nextSellingPrice = pricing.sellingPrice ?? 0;
			if (Number(p.sellingPrice ?? 0) === nextSellingPrice) return null;
			return crudRequest(
				`${baseUrl}/api/crud/products?name=${encodeURIComponent(p.name)}&user=${encodeURIComponent(userId)}`,
				{
					method: 'PUT',
					authHeader,
					body: { sellingPrice: nextSellingPrice },
				}
			);
		})
	);
}

/**
 * POST /api/inventory/restock
 * Converts incoming quantity to the material's saved unit, calculates weighted average cost,
 * and saves updated stock + unit cost through PUT /api/crud/materials.
 */
export async function materialRestockHandler(req, res) {
	try {
		const { material: rawMaterial, name, quantity, unit, cost, note } = req.body || {};
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const materials = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);

		const lookup = String(rawMaterial || name || req.params.id || req.query.name || '').trim();
		const target =
			materials.find((m) => String(m._id) === lookup) ||
			materials.find((m) => String(m.name).trim().toLowerCase() === lookup.toLowerCase()) ||
			null;
		if (!target) return res.status(404).json({ message: 'Material not found' });

		const restockQty = Number(quantity);
		const totalPaid = Number(cost ?? 0);
		const chosenUnit = unit || target.unit;
		const added = convertUnit(restockQty, chosenUnit, target.unit);
		if (added === null || !Number.isFinite(restockQty) || restockQty <= 0) {
			return res.status(400).json({
				message: `Wrong unit or quantity: ${target.name} is measured in ${target.unit}`,
			});
		}

		const oldStock = Number(target.stock ?? 0);
		const oldUnitCost = target.purchaseQuantity > 0 ? Number(target.price) / Number(target.purchaseQuantity) : 0;
		const newStock = round3(oldStock + added);
		const weightedAvgCost = newStock > 0
			? round2((oldStock * oldUnitCost + totalPaid) / newStock)
			: 0;

		await crudRequest(
			`${baseUrl}/api/crud/materials?name=${encodeURIComponent(target.name)}&user=${encodeURIComponent(req.userId)}`,
			{
				method: 'PUT',
				authHeader,
				body: {
					stock: newStock,
					price: weightedAvgCost,
					purchaseQuantity: 1,
				},
			}
		);

		const restockLog = await crudRequest(`${baseUrl}/api/crud/stocklogs`, {
			method: 'POST',
			authHeader,
			body: {
				user: req.userId,
				type: 'restock',
				material: target._id,
				quantity: restockQty,
				unit: chosenUnit,
				quantityInStockUnit: round3(added),
				note: note || `Restocked ${target.name} (PKR ${totalPaid})`,
			},
		});

		const updatedList = await fetchMaterialsForUser(baseUrl, req.userId, authHeader);
		const updated = updatedList.find((m) => String(m._id) === String(target._id)) || {
			...target,
			stock: newStock,
			price: weightedAvgCost,
			purchaseQuantity: 1,
		};

		await syncProductPricesForMaterial(baseUrl, req.userId, authHeader, target._id, updatedList);

		res.status(200).json({
			message: 'Stock added',
			addedInBaseUnit: round3(added),
			material: formatMaterial(updated),
			log: {
				_id: restockLog._id,
				type: 'restock',
				itemName: target.name,
				quantity: restockQty,
				unit: chosenUnit,
				note: restockLog.note,
				createdAt: restockLog.createdAt,
			},
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
