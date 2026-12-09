import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { exportUserData, deleteAllInventory } from '../utils/settingsHandler.js';

const SettingsRoutes = Router();
SettingsRoutes.use('/', reqAuth);

SettingsRoutes.get('/export', exportUserData);
SettingsRoutes.delete('/inventory', deleteAllInventory);

export default SettingsRoutes;
