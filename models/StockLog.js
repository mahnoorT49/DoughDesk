import mongoose from 'mongoose';

//schema
const material = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},
	type: {type: String, enum: ['use', 'produce'], required: true},
	material: {type: mongoose.Schema.Types.ObjectId, ref: 'Material'},
	product: {type: mongoose.Schema.Types.ObjectId, ref: 'Product'},
	quantity: {type: Number, min: 0},
	unit: {type: String, required: true},
	quantityInStockUnit: {type: Number, min: 0},
	note: {type: String}
}, { timestamps: true });

const Material = mongoose.model('Material', material);
export default Material;
