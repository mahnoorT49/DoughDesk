import StockLog from '../models/StockLog.js';

//create
const createStockLog = async(req, res) => {
	try {
		if ((req.body.type == 'use' && !req.body.material) ||
		(req.body.type == 'produce' && !req.body.product)) {
			let e = new Error('Bad Request');
			e.status = 400;
			throw e;
		}
		let newStockLog = new StockLog({
			user: req.body.user,
			type: req.body.type,
			material: req.body.material,
			product: req.body.product,
			quantity: req.body.quantity,
			unit: req.body.unit,
			quantityInStockUnit: req.body.quantityInStockUnit,
			note: req.body.note
		});
		await StockLog.create(newStockLog);
		res.status(201).json(newStockLog);
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//get all
const getStockLog = async(req, res) => {
	try {
		return (await StockLog.find({ user: req.query.user })
		.sort({ updatedAt: -1 })
		.populate('material')
		.populate('product'));
	}
	catch (err) {
		throw err;
	}
};

//read
const readStockLog = async(req, res) => {
	try {
		res.status(200).send(await StockLog.find({ user: req.query.user }));
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//get by type
const readStockLogByType = async(req, res) => {
	try {
		res.status(200).send(await StockLog.find({ user: req.query.user, type: req.query.type }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//get by id
const readStockLogById = async(req, res) => {
	try {
		res.status(200).send(await StockLog.findById(req.query.id));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//update
const updateStockLog = async(req, res) => {
	try {
		let is = await StockLog.exists({ name: req.query.name, material: req.query.material, product: req.query.product });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await StockLog.findOneAndUpdate({ name: req.query.name, material: req.query.material, product: req.query.product }, {$set: req.body});
		res.status(201).json({message: 'StockLog updated'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete
const deleteStockLog = async(req, res) => {
	try {
		let is = await StockLog.exists({ name: req.query.name, material: req.query.material, product: req.query.product });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await StockLog.findOneAndDelete({ name: req.query.name, material: req.query.material, product: req.query.product });
		res.status(200).json({message: 'StockLog removed'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete all logs of a user
const deleteAllStockLogs = async(req, res) => {
	try {
		let is = await StockLog.exists({ user: req.query.user });
		if (!is) {
			let e = new Error('Not found');
			e.status = 404;
			throw e;
		}
		await StockLog.remove({ user: req.query.user });
		res.status(200).json({message: 'StockLog removed'});
	}
	catch(err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//exports
export default {
	createStockLog,
	getStockLog,
	readStockLog,
	readStockLogByType,
	readStockLogById,
	updateStockLog,
	deleteStockLog,
	deleteAllStockLogs
};
