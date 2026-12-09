import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import {
	getUnitCategories,
	getMaterials,
	getMaterialById,
	registerMaterial,
	editMaterial,
	removeMaterial,
} from '../utils/materialHandler.js';

const MaterialRoutes = Router();

// Public/auth-free helper route so frontend can load unit categories & units for dropdowns
MaterialRoutes.get('/units', getUnitCategories);

MaterialRoutes.use('/', reqAuth);

MaterialRoutes.get('/', getMaterials);
MaterialRoutes.get('/:id', getMaterialById);
MaterialRoutes.post('/', registerMaterial);
MaterialRoutes.put('/', editMaterial);
MaterialRoutes.put('/:id', editMaterial);
MaterialRoutes.delete('/', removeMaterial);
MaterialRoutes.delete('/:id', removeMaterial);

export default MaterialRoutes;
