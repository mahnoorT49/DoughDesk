// utils/costingHandler.js
// Costing page handler (GET only): fetches products and materials from pure CRUD routes via fetch(),
// runs costingService calculations, and returns the product cost summary or detailed breakdown.
import { calculateProductCost, calculateProfitPercent } from '../services/costingService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';

async function fetchProductsAndMaterials(baseUrl, userId, authHeader) {
	const [products, materials] = await Promise.all([
		crudRequest(`${baseUrl}/api/crud/products?user=${encodeURIComponent(userId)}`, { authHeader }),
		crudRequest(`${baseUrl}/api/crud/materials?user=${encodeURIComponent(userId)}`, { authHeader }),
	]);
	return { products, materials };
}

function findProductByNameOrId(products, rawParam) {
	const target = String(rawParam || '').trim();
	return (
		products.find((p) => String(p.name).trim().toLowerCase() === target.toLowerCase()) ||
		products.find((p) => String(p._id) === target) ||
		null
	);
}

/**
 * GET /api/costing
 * Returns every product with its total cost and cost per unit.
 */
export async function getCostingList(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const { products, materials } = await fetchProductsAndMaterials(baseUrl, req.userId, authHeader);

		const sorted = [...products].sort((a, b) =>
			String(a.name || '').localeCompare(String(b.name || ''))
		);

		res.status(200).json(
			sorted.map((p) => {
				const cost = calculateProductCost(p, materials);
				return {
					_id: p._id,
					name: p.name,
					totalCost: cost.totalCost,
					costPerUnit: cost.costPerUnit,
				};
			})
		);
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * GET /api/costing/:idOrName
 * Returns the full cost breakdown for a product searched by name (or id) in the URL params.
 */
export async function getCostingBreakdown(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const { products, materials } = await fetchProductsAndMaterials(baseUrl, req.userId, authHeader);

		const product = findProductByNameOrId(products, req.params.idOrName);
		if (!product) {
			return res.status(404).json({ message: 'Product not found' });
		}

		const cost = calculateProductCost(product, materials);
		const profitPercentage = calculateProfitPercent(cost.costPerUnit, product.sellingPrice);

		res.status(200).json({
			product: {
				_id: product._id,
				name: product.name,
				productionQuantity: Number(product.production ?? product.productionQuantity ?? 0),
				profitPercentage,
			},
			lines: cost.lines,
			warnings: cost.warnings,
			materialCost: cost.materialCost,
			labourCost: cost.labourCost,
			otherCosts: cost.otherCosts,
			totalCost: cost.totalCost,
			costPerUnit: cost.costPerUnit,
			sellingPrice: cost.sellingPrice,
			profitPerUnit: cost.profitPerUnit,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
