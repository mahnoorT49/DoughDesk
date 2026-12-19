import mongoose from 'mongoose';

//item in recipe
let item = new mongoose.Schema({
	material: {type: mongoose.Schema.Types.ObjectId, ref: 'Material'},
	quantity: {type: Number, min: 0},
	unit: {type: String}
});

//schema
const product = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: false},
	name: {type: String, required: true, unique: false},
	stock: {type: Number, min: 0},
	production: {type: Number, min: 0},
	labourCost: {type: Number, min: 0},
	otherCost: {type: Number, min: 0},
	profitPercentage: {type: Number, min: 0},
	sellingPrice: {type: Number, min: 0},
	recipe: {type: [item]}
}, { timestamps: true });

//make product name unique for each user
product.index({user: 1, name: 1}, {unique: true});

const Product = mongoose.model('Product', product);
export default Product;
