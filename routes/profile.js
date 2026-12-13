import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { getProfile, updateProfile, changeEmail, changePassword, deleteAccount } from '../utils/profileHandler.js';

const ProfileRoutes = Router();
ProfileRoutes.use('/', reqAuth);

ProfileRoutes.get('/', getProfile);
ProfileRoutes.put('/', updateProfile);
ProfileRoutes.put('/email', changeEmail);
ProfileRoutes.put('/password', changePassword);
ProfileRoutes.delete('/', deleteAccount);

export default ProfileRoutes;
