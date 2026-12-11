// api/index.js
// Vercel Serverless entry point: connects to MongoDB once per cold start and delegates to Express.
import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import { connectToMongoDB } from '../config/db.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import { createApp } from '../server.js';
import { purgeExpiredAccounts } from '../utils/profileHandler.js';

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
