import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { registerUser, loginUser, getCurrentUser, logoutUser } from '../utils/authHandler.js';

const AuthRoutes = Router();

AuthRoutes.post('/register', registerUser);
AuthRoutes.post('/login', loginUser);
AuthRoutes.post('/logout', logoutUser);
AuthRoutes.get('/me', reqAuth, getCurrentUser);

export default AuthRoutes;
