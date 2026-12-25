// DoughDesk API server. Start it with: npm start
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import jsonwebtoken from 'jsonwebtoken';
import mongoose from 'mongoose';
import { connectToMongoDB } from './config/db.js';
import Material from './models/Material.js';
import Product from './models/Product.js';
import User from './models/User.js';
import AuthRoutes from './routes/auth.js';
import CostingRoutes from './routes/costing.js';
import CrudRoutes from './routes/crud.js';
import DashboardRoutes from './routes/dashboard.js';
import InventoryRoutes from './routes/inventory.js';
import MaterialRoutes from './routes/material.js';
import PriceRoutes from './routes/prices.js';
import ProductRoutes from './routes/product.js';
import ProfileRoutes from './routes/profile.js';
import SettingsRoutes from './routes/settings.js';
import StockLogRoutes from './routes/stocklog.js';
import { purgeExpiredAccounts } from './utils/profileHandler.js';
import { setSession } from './utils/session.js';

function corsMiddleware(req, res, next) {
	res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
	res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
	res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
	if (req.method === 'OPTIONS') return res.sendStatus(204);
	next();
}

export function createApp() {
	const app = express();
	app.set('trust proxy', 1);
	app.use(express.json());
	app.set('json spaces', 2);

	// Allow frontend / Postman requests across origins
	app.use(corsMiddleware);

	// Optional DEV_AUTO_LOGIN for quick Postman/browser testing without logging in first
	let demoToken = null;
	app.use(async (req, res, next) => {
		try {
			if (process.env.DEV_AUTO_LOGIN === 'true' && !req.headers.authorization && !req.path.startsWith('/api/auth')) {
				if (!demoToken) {
					const demo = await User.findOne({ email: 'demo@doughdesk.test' });
					if (demo) {
						demoToken = jsonwebtoken.sign({ id: demo._id, email: demo.email }, process.env.JWT_SECRET);
						setSession({
							userId: demo._id,
							email: demo.email,
							name: demo.name,
							bakeryName: demo.bakeryName || '',
							token: demoToken,
						});
					}
				}
				if (demoToken) req.headers.authorization = 'Bearer ' + demoToken;
			}
			next();
		} catch (err) {
			next(err);
		}
	});

	app.get('/', (req, res) => {
		res.status(200).json({ status: 'ok', message: 'DoughDesk API is running' });
	});

	app.use('/api/auth', AuthRoutes);
	app.use('/api/costing', CostingRoutes);
	app.use('/api/crud', CrudRoutes);
	app.use('/api/dashboard', DashboardRoutes);
	app.use('/api/inventory', InventoryRoutes);
	app.use('/api/materials', MaterialRoutes);
	app.use('/api/prices', PriceRoutes);
	app.use('/api/products', ProductRoutes);
	app.use('/api/profile', ProfileRoutes);
	app.use('/api/settings', SettingsRoutes);
	app.use('/api/stocklogs', StockLogRoutes);

	// Unknown /api route -> JSON 404
	app.use('/api', (req, res) => {
		res.status(404).json({ message: 'Route not found' });
	});

	// Global error handler (e.g. invalid JSON body)
	app.use((err, req, res, next) => {
		if (err.type === 'entity.parse.failed') {
			return res.status(400).json({ message: 'Invalid JSON in request' });
		}
		console.error(err);
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	});

	return app;
}

let readyPromise = null;

async function ensureReady() {
	if (mongoose.connection.readyState === 1 && readyPromise) {
		return readyPromise;
	}
	readyPromise = (async () => {
		if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
			throw new Error('Missing MONGODB_URI or JWT_SECRET environment variable');
		}
		await connectToMongoDB();
		if (mongoose.connection.readyState !== 1) {
			throw new Error('Could not connect to MongoDB (check MONGODB_URI and Atlas 0.0.0.0/0 Network Access)');
		}
		await Promise.all([Material.init(), Product.init()]);
		await purgeExpiredAccounts();
	})().catch((err) => {
		readyPromise = null;
		throw err;
	});
	return readyPromise;
}

// Default Express export for Vercel Serverless / Express preset
const serverlessApp = express();
serverlessApp.use(async (req, res, next) => {
	try {
		await ensureReady();
		next();
	} catch (err) {
		console.error('Vercel startup error:', err);
		res.status(500).json({ message: err.message || 'Server startup failed' });
	}
});
serverlessApp.use(createApp());

export default serverlessApp;

async function start() {
	await ensureReady();
	const app = createApp();
	const port = process.env.PORT || 5000;
	app.listen(port, (err) => {
		if (err) {
			console.error('Could not start on port ' + port + ': ' + err.message);
			process.exit(1);
		}
		console.log(`Server listening on http://localhost:${port}`);
	});
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	start();
}
