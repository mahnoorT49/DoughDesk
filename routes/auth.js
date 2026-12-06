import {Router} from 'express';
import UserController from '../controllers/UserController.js';
import reqAuth from '../config/auth_handler.js';

const AuthRoutes = Router();
AuthRoutes.use('/me', reqAuth);
AuthRoutes.use('/password', reqAuth);

AuthRoutes.post('/register', (req, res) => {
	UserController.createUser(req, res);
});

AuthRoutes.post('/login', (req, res) => {
	logInUser(req, res);
});

AuthRoutes.get('/me', (req, res) => {
	UserController.readUserByEmail();
});

AuthRoutes.put('/password', (req, res) => {
	UserController.updateUser(req, res);
});


