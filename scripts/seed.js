// Fills MongoDB with a demo user and sample data matching the Dashboard screenshot.
// Run: npm run seed
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectToMongoDB, disconnectFromMongoDB } from '../config/db.js';
import User from '../models/User.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';

await connectToMongoDB();
if (mongoose.connection.readyState !== 1) {
	console.error('MongoDB did not connect. Whitelist your IP in MongoDB Atlas -> Network Access and try again.');
	process.exit(1);
}
await Promise.all([Material.init(), Product.init()]);

const old = await User.findOne({ email: 'demo@doughdesk.test' });
if (old) {
	await Promise.all([Material, Product, StockLog].map((M) => M.deleteMany({ user: old._id })));
	await old.deleteOne();
}

const user = await User.create({
	name: 'Demo Baker',
	email: 'demo@doughdesk.test',
	password: await bcrypt.hash('demo1234', 10),
});

const [flour, sugar, butter] = await Material.create([
	{ user: user._id, name: 'Flour', unit: 'kg', price: 200, purchaseQuantity: 1, stock: 20, lowStockLevel: 5 },
	{ user: user._id, name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1, stock: 3, lowStockLevel: 5 },
	{ user: user._id, name: 'Butter', unit: 'kg', price: 1800, purchaseQuantity: 1, stock: 0, lowStockLevel: 2 },
	{ user: user._id, name: 'Eggs', unit: 'dozen', price: 400, purchaseQuantity: 1, stock: 4, lowStockLevel: 1 },
]);

const [cake] = await Product.create([
	{
		user: user._id,
		name: 'Vanilla Cake',
		production: 8,
		stock: 8,
		labourCost: 300,
		otherCost: 150,
		sellingPrice: 450,
		recipe: [
			{ material: flour._id, quantity: 500, unit: 'g' },
			{ material: sugar._id, quantity: 300, unit: 'g' },
			{ material: butter._id, quantity: 250, unit: 'g' },
		],
	},
	{
		user: user._id,
		name: 'Cookies',
		production: 24,
		stock: 0,
		labourCost: 200,
		otherCost: 100,
		sellingPrice: 60,
		recipe: [
			{ material: flour._id, quantity: 400, unit: 'g' },
		],
	},
]);

await StockLog.create([
	{ user: user._id, type: 'use', material: flour._id, quantity: 2, unit: 'kg', quantityInStockUnit: 2, createdAt: new Date('2026-11-26T14:30:00') },
	{ user: user._id, type: 'produce', product: cake._id, quantity: 8, unit: 'piece', quantityInStockUnit: 8, createdAt: new Date('2026-11-25T20:10:00') },
]);

console.log('Demo data created. Demo login: demo@doughdesk.test / demo1234');
await disconnectFromMongoDB();
