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
		res.status(500).json({message: err.message});
	}
};

//read
const readMaterial = async(req, res) => {
	try {
		res.status(200).send(await Material.find());
	}
	catch (err) {
		res.status(500).json({message: err.message});
	}
};

//get by id
const readMaterialById = async(req, res) => {
	try {
		res.status(200).send(await Material.findById(req.query.id));
	}
	catch (err) {
		res.status(400).json({message: err.message});
	}
};

//get by name
const readMaterialByNameUser = async(req, res) => {
	try {
		res.status(200).send(await Material.find({ name: req.query.name, user: req.query.user }));
	}
	catch (err) {
		res.status(400).json({message: err.message});
	}
};

//update
const updateMaterial = async(req, res) => {
	try {
		let is = await Material.exists({_id: req.query._id});
		if (!is) {
			throw new Error('Not found');
		}
		await Material.findByIdAndUpdate(req.query.id, req.body);
		res.status(201).json({message: 'Material updated'});
	}
	catch(err) {
		res.status(400).json({message: err.message});
	}
};

//delete
const deleteMaterial = async(req, res) => {
	try {
		let is = await Material.exists({_id: req.query._id});
		if (!is) {
			throw new Error('Not found');
		}
		await Material.findByIdAndDelete(req.query._id);
		res.status(200).json({message: 'Material removed'});
	}
	catch(err) {
		res.status(400).json({message: err.message});
	}
};

//exports
module.exports = {
	createMaterial,
	readMaterial,
	readMaterialById,
	readMaterialByNameUser,
	updateMaterial,
	deleteMaterial
};
