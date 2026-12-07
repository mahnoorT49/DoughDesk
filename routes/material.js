import {Router} from 'express';
import MaterialController from '../controllers/MaterialController.js';
import reqAuth from '../config/auth_handler.js';

const MaterialRoutes = Router();
MaterialRoutes.use('/', reqAuth);

MaterialRoutes.get('/', (req, res) => {
	MaterialController.readMaterials(req, res);
});

MaterialRoutes.get('/:id', (req, res) => {
	MaterialController.readMaterial(req, res);
});

MaterialRoutes.post('/', (req, res) => {
	MaterialController.createMaterial(req, res);
});

MaterialRoutes.put('/:id', (req, res) => {
	MaterialController.updateMaterial(req, res);
});

MaterialRoutes.delete('/:id', (req, res) => {
	MaterialController.deleteMaterial(req, res);
});

export default MaterialRoutes;
