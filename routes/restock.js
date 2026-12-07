import {Router} from 'express';
import MaterialController from '../controllers/MaterialController.js';
import reqAuth from '../config/auth_handler.js';

const RestockRoutes = Router();
RestockRoutes.use('/', reqAuth);

// POST /api/inventory/restock
RestockRoutes.post('/', (req, res) => {
	MaterialController.restockMaterial(req, res);
});

export default RestockRoutes;
