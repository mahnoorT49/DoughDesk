import StockLog from '../models/StockLog.js';

//create
const createStockLog = async(req, res) => {
	try {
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
		res.status(500).json({message: err.message});
	}
};

//read
const readStockLog = async(req, res) => {
	try {
		res.status(200).send(await StockLog.find());
	}
	catch (err) {
		res.status(500).json({message: err.message});
	}
};

//get by id
const readStockLogById = async(req, res) => {
	try {
		res.status(200).send(await StockLog.findById(req.query.id));
	}
	catch (err) {
		res.status(400).json({message: err.message});
	}
};

//update
const updateStockLog = async(req, res) => {
	try {
		let is = await StockLog.exists({_id: req.query._id});
		if (!is) {
			throw new Error('Not found');
		}
		await StockLog.findByIdAndUpdate(req.query.id, req.body);
		res.status(201).json({message: 'StockLog updated'});
	}
	catch(err) {
		res.status(400).json({message: err.message});
	}
};

//delete
const deleteStockLog = async(req, res) => {
	try {
		let is = await StockLog.exists({_id: req.query._id});
		if (!is) {
			throw new Error('Not found');
		}
		await StockLog.findByIdAndDelete(req.query._id);
		res.status(200).json({message: 'StockLog removed'});
	}
	catch(err) {
		res.status(400).json({message: err.message});
	}
};

//exports
module.exports = {
	createStockLog,
	readStockLog,
	readStockLogById,
	updateStockLog,
	deleteStockLog
};
