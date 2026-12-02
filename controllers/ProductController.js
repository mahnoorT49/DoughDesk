import Product from '../models/Product.js';

//create
const createProduct = async(req, res) => {
	try {
		let newProduct = new Product({
			user: req.body.user,
			name: req.body.name,
			stock: req.body.stock,
			production: req.body.production,
			labourCost: req.body.labourCost,
			otherCost: req.body.otherCost,
			sellingPrice: req.body.sellingPrice,
			recipe: req.body.recipe
		});
		await Product.create(newProduct);
		res.status(201).json(newProduct);
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//get all
const getProduct = async(req, res) => {
	try {
		return (await Product.find({ user: req.query.user }));
	}
	catch (err) {
		throw err;
	}
};

//read all
const readProduct = async(req, res) => {
	try {
		res.status(200).send(await Product.find({ user: req.query.user }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//get by name
const readProductByName = async(req, res) => {
	try {
		res.status(200).send(await Product.find({ name: req.query.name, user: req.query.user }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//update
const updateProduct = async(req, res) => {
	try {
		let is = await Product.exists({ name: req.query.name, user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Product.findOneAndUpdate({ name: req.query.name, user: req.query.user }, {$set: req.body});
		res.status(201).json({message: 'Product updated'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete
const deleteProduct = async(req, res) => {
	try {
		let is = await Product.exists({ name: req.query.name, user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Product.findOneAndDelete({ name: req.query.name, user: req.query.user });
		res.status(200).json({message: 'Product removed'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete all products of a user
const deleteAllProducts = async(req, res) => {
	try {
		let is = await Product.exists({ user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Product.remove({ user: req.query.user });
		res.status(200).json({message: 'Product removed'});
	}
	catch(err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//exports
export default {
	createProduct,
	getProduct,
	readProduct,
	readProductByName,
	updateProduct,
	deleteProduct,
	deleteAllProducts
};
