// api/index.js
// Vercel Serverless entry point: connects to MongoDB once per cold start and delegates to Express.
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectToMongoDB } from '../config/db.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import { createApp } from '../server.js';
import { purgeExpiredAccounts } from '../utils/profileHandler.js';

const app = createApp();
let readyPromise = null;

async function ensureReady() {
	if (mongoose.connection.readyState === 1 && readyPromise) {
		return readyPromise;
	}
	readyPromise = (async () => {
		await connectToMongoDB();
		if (mongoose.connection.readyState !== 1) {
			throw new Error('Could not connect to MongoDB');
		}
		await Promise.all([Material.init(), Product.init()]);
		await purgeExpiredAccounts();
	})().catch((err) => {
		readyPromise = null;
		throw err;
	});
	return readyPromise;
}

export default async function handler(req, res) {
	await ensureReady();
	return app(req, res);
}
