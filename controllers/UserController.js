import jsonwebtoken from 'jsonwebtoken';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';

//create
const createUser = async(req, res) => {
	try {
		if (await User.find({ email: req.body.email })) {
			res.status(409).send({message: 'Already Exists'});
		}
		
		bcrypt.genSalt(10, (err, salt) =>{
			bcrypt.hash(req.body.password, salt, (err, hashed) => {
				if (err) {
					res.status(500).json({message: 'Server Error'});
				}
				let newUser = new User({
					name: req.body.name,
					email: req.body.email,
					password: hashed;
				});
				await User.create(newUser);
				res.status(201).json({message: 'User created'});
			});
		});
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

//read by email
const readUserByEmail = async(req, res) => {
	try {
		let user = await User.find({ email: req.query.email });
		if (!user) {
			res.status(404).send({message: 'Not Found'});
		}
		res.status(200).send({
			_id: user._id,
			email: user.email,
			name: user.name
		});
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//read by name
const readUserByName = async(req, res) => {
	try {
		res.status(200).send(await User.find({ name: req.query.name }));
	}
	catch (err) {
		res.status(err.status || 400).json({message: err.message || 'Bad Request'});
	}
};

//log in
const logInUser = async(req, res) => {
	try {
		let user = await User.find({ email: req.body.email });
		
		if (!user) {
			res.status(404).send({message: 'Not Found'});
		}
		
		bcrypt.compare(req.body.password, user.password, (err, match) => {
			if (!match) {
				res.status(401).send({message: 'Wrong Password'});
			}
		});
		
		res.status(200).send({
			_id: user._id,
			email: user.email,
			name: user.name,
			token: jsonwebtoken.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' })
		});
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
			res.status(404).send({message: 'Not Found'});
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
			res.status(404).send({message: 'Not Found'});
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
