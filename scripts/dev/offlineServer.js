// Offline dev server for Postman testing when MongoDB Atlas is unreachable.
// Run: npm run dev:offline
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { createApp } from '../../server.js';
import User from '../../models/User.js';
import Material from '../../models/Material.js';
import Product from '../../models/Product.js';
import StockLog from '../../models/StockLog.js';

const demoUserId = '66f000000000000000000001';
const passwordHash = await bcrypt.hash('demo1234', 10);

const users = [
	{
		_id: demoUserId,
		name: 'Demo Baker',
		email: 'demo@doughdesk.test',
		password: passwordHash,
	},
];

const materials = [
	{ _id: '66f000000000000000000101', user: demoUserId, name: 'Flour', unit: 'kg', price: 200, purchaseQuantity: 1, stock: 20, lowStockLevel: 5 },
	{ _id: '66f000000000000000000102', user: demoUserId, name: 'Sugar', unit: 'kg', price: 180, purchaseQuantity: 1, stock: 3, lowStockLevel: 5 },
	{ _id: '66f000000000000000000103', user: demoUserId, name: 'Butter', unit: 'kg', price: 1800, purchaseQuantity: 1, stock: 0, lowStockLevel: 2 },
	{ _id: '66f000000000000000000104', user: demoUserId, name: 'Eggs', unit: 'dozen', price: 400, purchaseQuantity: 1, stock: 4, lowStockLevel: 1 },
];

const products = [
	{
		_id: '66f000000000000000000201',
		user: demoUserId,
		name: 'Vanilla Cake',
		production: 8,
		stock: 8,
		labourCost: 300,
		otherCost: 150,
		sellingPrice: 450,
		recipe: [
			{ material: '66f000000000000000000101', quantity: 500, unit: 'g' },
			{ material: '66f000000000000000000102', quantity: 300, unit: 'g' },
			{ material: '66f000000000000000000103', quantity: 250, unit: 'g' },
		],
	},
	{
		_id: '66f000000000000000000202',
		user: demoUserId,
		name: 'Cookies',
		production: 24,
		stock: 0,
		labourCost: 200,
		otherCost: 100,
		sellingPrice: 60,
		recipe: [{ material: '66f000000000000000000101', quantity: 400, unit: 'g' }],
	},
];

const stockLogs = [
	{
		_id: '66f000000000000000000301',
		user: demoUserId,
		type: 'use',
		material: '66f000000000000000000101',
		quantity: 2,
		unit: 'kg',
		quantityInStockUnit: 2,
		note: '',
		createdAt: '2026-11-26T14:30:00.000Z',
	},
	{
		_id: '66f000000000000000000302',
		user: demoUserId,
		type: 'produce',
		product: '66f000000000000000000201',
		quantity: 8,
		unit: 'piece',
		quantityInStockUnit: 8,
		note: '',
		createdAt: '2026-11-25T20:10:00.000Z',
	},
];

// Stub Mongoose read/create methods in memory without changing any model or controller files
User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;
User.findById = (id) => {
	const user = users.find((u) => String(u._id) === String(id)) || null;
	const q = {
		select: () => q,
		lean: async () => user,
		then: (resolve, reject) => Promise.resolve(user).then(resolve, reject),
	};
	return q;
};
User.findByIdAndUpdate = async (id, update) => {
	const user = users.find((u) => String(u._id) === String(id));
	if (user && update?.$set) Object.assign(user, update.$set);
	return user || null;
};
User.findByIdAndDelete = async (id) => {
	const idx = users.findIndex((u) => String(u._id) === String(id));
	return idx === -1 ? null : users.splice(idx, 1)[0];
};
User.create = async (data) => {
	const created = { _id: `66f0000000000000000000${users.length + 1}`, ...data };
	users.push(created);
	return created;
};

Material.find = async (filter) =>
	materials.filter((m) =>
		(!filter?.user || String(m.user) === String(filter.user)) &&
		(!filter?.name || m.name === filter.name)
	);
Material.exists = async (filter) =>
	materials.some((m) =>
		(!filter?.user || String(m.user) === String(filter.user)) &&
		(!filter?.name || m.name === filter.name)
	);
Material.create = async (doc) => {
	const created = { ...(doc.toObject ? doc.toObject() : doc), _id: doc._id || `66f0000000000000000001${materials.length + 10}` };
	materials.push(created);
	return created;
};
Material.findOneAndUpdate = async (filter, update) => {
	const item = materials.find((m) => String(m.user) === String(filter.user) && m.name === filter.name);
	if (item && update?.$set) Object.assign(item, update.$set);
	return item || null;
};
Material.findOneAndDelete = async (filter) => {
	const idx = materials.findIndex((m) => String(m.user) === String(filter.user) && m.name === filter.name);
	if (idx === -1) return null;
	return materials.splice(idx, 1)[0];
};

Product.find = async (filter) =>
	products.filter((p) =>
		(!filter?.user || String(p.user) === String(filter.user)) &&
		(!filter?.name || p.name === filter.name)
	);
Product.exists = async (filter) =>
	products.some((p) =>
		(!filter?.user || String(p.user) === String(filter.user)) &&
		(!filter?.name || p.name === filter.name)
	);
Product.create = async (doc) => {
	const created = { ...(doc.toObject ? doc.toObject() : doc), _id: doc._id || `66f0000000000000000002${products.length + 10}` };
	products.push(created);
	return created;
};
Product.findOneAndUpdate = async (filter, update) => {
	const item = products.find((p) => String(p.user) === String(filter.user) && p.name === filter.name);
	if (item && update?.$set) Object.assign(item, update.$set);
	return item || null;
};
Product.findOneAndDelete = async (filter) => {
	const idx = products.findIndex((p) => String(p.user) === String(filter.user) && p.name === filter.name);
	if (idx === -1) return null;
	return products.splice(idx, 1)[0];
};

StockLog.find = async (filter) =>
	stockLogs.filter((l) => !filter?.user || String(l.user) === String(filter.user));
StockLog.create = async (doc) => {
	const plain = doc.toObject ? doc.toObject() : doc;
	const created = {
		...plain,
		_id: plain._id || `66f0000000000000000003${stockLogs.length + 10}`,
		createdAt: plain.createdAt || new Date().toISOString(),
	};
	stockLogs.push(created);
	return created;
};

const app = createApp();
const port = process.env.PORT || 5000;
app.listen(port, () => {
	console.log(`Offline test server running on http://localhost:${port}`);
	console.log('Demo login: demo@doughdesk.test / demo1234');
	console.log(`Dashboard URL: http://localhost:${port}/api/dashboard`);
});
