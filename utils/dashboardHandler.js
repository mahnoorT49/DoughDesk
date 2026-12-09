// utils/dashboardHandler.js
// Dashboard page handler: fetches raw records from the pure CRUD routes,
// passes them to dashboardService to compute counts/alerts/activity, and returns the response.
import { buildDashboard } from '../services/dashboardService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';
import { getSessionEmail } from './session.js';

export async function fetchUserMaterials(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/materials?user=${encodeURIComponent(userId)}`, { authHeader });
}

export async function fetchUserProducts(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/products?user=${encodeURIComponent(userId)}`, { authHeader });
}

export async function fetchUserStockLogs(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/stocklogs?user=${encodeURIComponent(userId)}`, { authHeader });
}

/**
 * GET /api/dashboard
 */
export async function getDashboard(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userId = req.userId;
		const userEmail = req.userEmail || getSessionEmail();

		const [materials, products, stockLogs] = await Promise.all([
			fetchUserMaterials(baseUrl, userId, authHeader),
			fetchUserProducts(baseUrl, userId, authHeader),
			fetchUserStockLogs(baseUrl, userId, authHeader),
		]);

		const dashboard = buildDashboard(materials, products, stockLogs);

		res.status(200).json({
			userEmail,
			...dashboard,
		});
	} catch (error) {
		console.error('Dashboard handler failed:', error);
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
