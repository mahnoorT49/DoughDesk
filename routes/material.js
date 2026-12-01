import {Router} from 'express';
import MaterialController from '../controllers/MaterialController.js'

const MaterialRoutes = Router();

MaterialRoutes.get('/', (req, res) => {
	if (req.query.name) {
		readMaterialByName(req, res);
	}
	else {
		readMaterial(req, res);
	}
});

MaterialRoutes.post('/', (req, res) => {
	createMaterial(req, res);
});

MaterialRoutes.put('/', (req, res) => {
	updateMaterial(req, res);
});

MaterialRoutes.delete('/', (req, res) => {
	deleteMaterial(req, res);
});


