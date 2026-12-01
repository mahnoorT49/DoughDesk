import User from '../models/User.js';

//create
const createUser = async(req, res) => {
	try {
		let newUser = new User({
			name: req.body.name,
			email: req.body.email,
			password: req.body.password
		});
		await User.create(newUser);
		res.status(201).json(newUser);
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//read
const readUser = async(req, res) => {
	try {
		res.status(200).send(await User.find());
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
};

//get by email
const readUserByEmail = async(req, res) => {
	try {
		res.status(200).send(await User.find({ email: req.query.email }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//get by name
const readUserByName = async(req, res) => {
	try {
		res.status(200).send(await User.find({ name: req.query.name }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//update
const updateUser = async(req, res) => {
	try {
		let is = await User.exists({ email: req.query.email });
		if (!is) {
			throw new Error('Not found');
		}
		await User.findOneAndUpdate({ email: req.query.email }, { $set: req.body });
		res.status(201).json({message: 'User updated'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//delete
const deleteUser = async(req, res) => {
	try {
		let is = await User.exists({ email: req.query.email });
		if (!is) {
			throw new Error('Not found');
		}
		await User.findOneAndDelete({ email: req.query.email });
		res.status(200).json({message: 'User removed'});
	}
	catch(err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//exports
export default {
	createUser,
	readUser,
	readUserByEmail,
	readUserByName,
	updateUser,
	deleteUser
};
