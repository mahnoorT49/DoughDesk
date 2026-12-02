import Material from '../models/Material.js';

//create
const createMaterial = async(req, res) => {
	try {
		let newMaterial = new Material({
			user: req.body.user,
			name: req.body.name,
			unit: req.body.unit,
			price: req.body.price,
			purchaseQuantity: req.body.purchaseQuantity,
			stock: req.body.stock,
			lowStockLevel: req.body.lowStockLevel
		});
		await Material.create(newMaterial);
		res.status(201).json(newMaterial);
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//get all
const getMaterial = async(req, res) => {
	try {
		return (await Material.find({ user: req.query.user }));
	}
	catch (err) {
		throw err;
	}
};

//read all
const readMaterial = async(req, res) => {
	try {
		res.status(200).send(await Material.find({ user: req.query.user }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//get by name
const readMaterialByName = async(req, res) => {
	try {
		res.status(200).send(await Material.find({ name: req.query.name, user: req.query.user }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//update
const updateMaterial = async(req, res) => {
	try {
		let is = await Material.exists({ name: req.query.name, user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Material.findOneAndUpdate({ name: req.query.name, user: req.query.user }, {$set: req.body});
		res.status(201).json({message: 'Material updated'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete
const deleteMaterial = async(req, res) => {
	try {
		let is = await Material.exists({ name: req.query.name, user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Material.findOneAndDelete({ name: req.query.name, user: req.query.user });
		res.status(200).json({message: 'Material removed'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete all materials of a user
const deleteAllMaterials = async(req, res) => {
	try {
		let is = await Material.exists({ user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await Material.remove({ user: req.query.user });
		res.status(200).json({message: 'Material removed'});
	}
	catch(err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//exports
export default {
	createMaterial,
	getMaterial,
	readMaterial,
	readMaterialByName,
	updateMaterial,
	deleteMaterial,
	deleteAllMaterials
};
