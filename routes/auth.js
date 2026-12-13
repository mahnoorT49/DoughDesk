import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { registerUser, loginUser, getCurrentUser, logoutUser } from '../utils/authHandler.js';
import { updateProfile, changeEmail, changePassword } from '../utils/profileHandler.js';

const AuthRoutes = Router();

AuthRoutes.post('/register', registerUser);
AuthRoutes.post('/login', loginUser);
AuthRoutes.post('/logout', logoutUser);
AuthRoutes.get('/me', reqAuth, getCurrentUser);
AuthRoutes.put('/profile', reqAuth, updateProfile);
AuthRoutes.put('/email', reqAuth, changeEmail);
AuthRoutes.put('/password', reqAuth, changePassword);

export default AuthRoutes;
