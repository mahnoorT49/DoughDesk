import {Router} from 'express';
import MaterialController from '../controllers/MaterialController.js';
import reqAuth from '../config/auth_handler.js';

const MaterialRoutes = Router();
MaterialRoutes.use('/', reqAuth);

MaterialRoutes.get('/', (req, res) => {
	if (req.query.name) {
		MaterialController.readMaterialByName(req, res);
	}
	else {
		MaterialController.readMaterial(req, res);
	}
});

MaterialRoutes.post('/', (req, res) => {
	MaterialController.createMaterial(req, res);
});

MaterialRoutes.put('/', (req, res) => {
	MaterialController.updateMaterial(req, res);
});

MaterialRoutes.delete('/', (req, res) => {
	MaterialController.deleteMaterial(req, res);
});


