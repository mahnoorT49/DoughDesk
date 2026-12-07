import mongoose from 'mongoose';
import { UNITS } from '../config/units.js';

//schema
const material = new mongoose.Schema({
	user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},
	name: {type: String, required: true, trim: true},
	unit: {type: String, required: true, enum: UNITS},
	price: {type: Number, required: true, min: 0},
	purchaseQuantity: {type: Number, required: true, min: 0},
	stockQuantity: {type: Number, default: 0, min: 0},
	lowStockLevel: {type: Number, default: 0, min: 0},

	// weighted average cost of one unit (in this material's unit), updated on every restock.
	// Materials saved before this field existed fall back to price / purchaseQuantity.
	averageCost: {
		type: Number,
		min: 0,
		get: function (value) {
			if (value !== undefined && value !== null) return value;
			return this.purchaseQuantity > 0 ? this.price / this.purchaseQuantity : null;
		}
	}
}, {
	timestamps: true,
	id: false,
	toJSON: {getters: true, versionKey: false}
});

// a new material, or a changed price / purchase quantity, sets the starting cost per unit.
// (a restock changes averageCost directly, so it is not touched here)
material.pre('validate', function () {
	const priceChanged = this.isNew || this.isModified('price') || this.isModified('purchaseQuantity');
	if (priceChanged && this.purchaseQuantity > 0) {
		this.averageCost = this.price / this.purchaseQuantity;
	}
});

//make material name unique for each user
material.index({user: 1, name: 1}, {unique: true});

const Material = mongoose.model('Material', material);
export default Material;
