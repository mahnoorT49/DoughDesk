// services/dashboardService.js - works out the Dashboard numbers from plain data.

const logToJson = (log, itemNames) => {
	let itemName = log.itemName;
	if (!itemName && log.material && typeof log.material === 'object' && log.material.name) {
		itemName = log.material.name;
	}
	if (!itemName && log.product && typeof log.product === 'object' && log.product.name) {
		itemName = log.product.name;
	}
	if (!itemName) {
		const refId = log.material || log.product;
		itemName = (refId && itemNames.get(String(refId))) || '(deleted item)';
	}

	return {
		_id: log._id,
		type: log.type,
		itemName,
		quantity: log.quantity,
		unit: log.unit,
		note: log.note,
		createdAt: log.createdAt,
	};
};

/**
 * Build the Dashboard payload expected by the frontend.
 *
 * @param {Array}        materials        User's materials (supports `stock` from original schema or `stockQuantity`)
 * @param {Array|number} productsOrCount  User's products array (preferred) or product count
 * @param {Array}        logs             User's stock logs
 */
export function buildDashboard(materials = [], productsOrCount = [], logs = []) {
	const products = Array.isArray(productsOrCount) ? productsOrCount : [];
	const productCount = Array.isArray(productsOrCount) ? products.length : (Number(productsOrCount) || 0);

	// Low stock: alert level > 0, some stock left, and at or below alert level
	const lowStock = [];
	// Out of stock: stock is 0 (never overlaps with lowStock)
	const outOfStock = [];

	for (const m of materials) {
		const stock = Number(m.stock ?? m.stockQuantity ?? 0);
		const level = Number(m.lowStockLevel ?? 0);

		if (stock === 0) {
			outOfStock.push({ _id: m._id, name: m.name, unit: m.unit });
		} else if (level > 0 && stock <= level) {
			lowStock.push({
				_id: m._id,
				name: m.name,
				unit: m.unit,
				stockQuantity: stock,
				lowStockLevel: level,
			});
		}
	}

	const itemNames = new Map();
	for (const m of materials) itemNames.set(String(m._id), m.name);
	for (const p of products) itemNames.set(String(p._id), p.name);

	const recentLogs = [...logs]
		.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
		.slice(0, 5)
		.map((log) => logToJson(log, itemNames));

	return {
		materialCount: materials.length,
		productCount,
		lowStock,
		outOfStock,
		recentLogs,
	};
}
