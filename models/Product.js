import mongoose from 'mongoose';
import { UNITS } from '../config/units.js';

//item in recipe
const item = new mongoose.Schema({
	material: {type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true},
	quantityUsed: {type: Number, required: true, min: 0},
	unit: {type: String, required: true, enum: UNITS}
}, {_id: false});

//schema
const product = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},
	name: {type: String, required: true, trim: true},
	stockQuantity: {type: Number, default: 0, min: 0},
	productionQuantity: {type: Number, required: true, min: 0},
	labourCost: {type: Number, default: 0, min: 0},
	otherCosts: {type: Number, default: 0, min: 0},
	profitPercentage: {type: Number, default: 0, min: 0},   // what the user types in the form
	sellingPrice: {type: Number, default: 0, min: 0},       // worked out from the cost and the profit percentage when saved
	recipe: {type: [item], default: []}
}, {timestamps: true});

//make product name unique for each user
product.index({user: 1, name: 1}, {unique: true});

const Product = mongoose.model('Product', product);
export default Product;
