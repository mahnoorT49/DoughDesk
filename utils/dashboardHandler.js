// utils/dashboardHandler.js
// Dashboard page handler: fetches raw records from the pure CRUD routes,
// passes them to dashboardService to compute counts/alerts/activity, and returns the response.
import mongoose from 'mongoose';
import User from '../models/User.js';
import { buildDashboard } from '../services/dashboardService.js';
import { getBaseUrl, crudRequest } from './apiClient.js';
import { getSession, getSessionEmail } from './session.js';

export async function fetchUserMaterials(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/materials?user=${encodeURIComponent(userId)}`, { authHeader });
}

export async function fetchUserProducts(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/products?user=${encodeURIComponent(userId)}`, { authHeader });
}

export async function fetchUserStockLogs(baseUrl, userId, authHeader) {
	return crudRequest(`${baseUrl}/api/crud/stocklogs?user=${encodeURIComponent(userId)}`, { authHeader });
}

async function resolveBakeryName(userId) {
	const userSession = getSession(userId);
	if (userSession) return userSession.bakeryName || '';

	const canQueryUser = mongoose.connection.readyState === 1 || User.findById !== mongoose.Model.findById;
	if (!canQueryUser) return '';

	const user = await User.findById(userId).select('bakeryName').lean();
	return (user && user.bakeryName) || '';
}

/**
 * GET /api/dashboard
 */
export async function getDashboard(req, res) {
	try {
		const baseUrl = getBaseUrl(req);
		const authHeader = req.headers.authorization || '';
		const userId = req.userId;
		const userEmail = req.userEmail || getSessionEmail(userId);

		const [materials, products, stockLogs, bakeryName] = await Promise.all([
			fetchUserMaterials(baseUrl, userId, authHeader),
			fetchUserProducts(baseUrl, userId, authHeader),
			fetchUserStockLogs(baseUrl, userId, authHeader),
			resolveBakeryName(userId),
		]);

		const dashboard = buildDashboard(materials, products, stockLogs);
		const title = bakeryName ? `${bakeryName} at a glance` : 'At a glance';

		res.status(200).json({
			userEmail,
			bakeryName,
			title,
			...dashboard,
		});
	} catch (error) {
		console.error('Dashboard handler failed:', error);
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
