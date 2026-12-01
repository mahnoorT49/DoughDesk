import mongoose from 'mongoose';

//schema
const material = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: false},
	name: {type: String, required: true, unique: false},
	unit: {type: String},
	price: {type: Number, min: 0},
	purchaseQuantity: {type: Number, min: 0},
	stock: {type: Number, min: 0},
	lowStockLevel: {type: Number, min: 0}
}, { timestamps: true });

//make product name unique for each user
material.index({user: 1, name: 1}, {unique: true});

const Material = mongoose.model('Material', material);
export default Material;
