import mongoose from 'mongoose';

//item in recipe
class item {
	constructor(ObjectId, quantity, unit) {
		this.ObjectId = ObjectId;
		this.quantity = quantity;
		this.unit = unit;
	}
}

//schema
const product = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: false},
	name: {type: String, required: true, unique: false},
	stock: {type: Number, min: 0},
	production: {type: Number, min: 0},
	labourCost: {type: Number, min: 0},
	otherCost: {type: Number, min: 0},
	sellingPrice: {type: Number, min: 0},
	recipe: {type: [item]}
}, { timestamps: true });

//make product name unique for each user
product.index({user: 1, name: 1}, {unique: true});

const Product = mongoose.model('Product', product);
export default Product;
