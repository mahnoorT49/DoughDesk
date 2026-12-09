import mongoose from 'mongoose';

//schema
const user = new mongoose.Schema({
	name: {type: String, required: true},
	email: {type: String, required: true, unique: true},
	password: {type: String, required: true},
	bakeryName: {type: String, default: ''},
}, { timestamps: true });

const User = mongoose.model('User', user);
export default User;
