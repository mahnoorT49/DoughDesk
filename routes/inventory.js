import {Router} from 'express';
import InventoryController from '../controllers/InventoryController.js';
import MaterialController from '../controllers/MaterialController.js';
import reqAuth from '../config/auth_handler.js';

const InventoryRoutes = Router();
InventoryRoutes.use('/', reqAuth);

// the whole Inventory page: materials, products and recent activity
InventoryRoutes.get('/', (req, res) => {
	InventoryController.readInventory(req, res);
});

// "Add Stock" button on a material
InventoryRoutes.post('/restock', (req, res) => {
	MaterialController.restockMaterial(req, res);
});

// take some of a material out of stock (used outside a recipe, spilled...)
InventoryRoutes.post('/use', (req, res) => {
	InventoryController.useMaterial(req, res);
});

// take sold products out of stock
InventoryRoutes.post('/sell', (req, res) => {
	InventoryController.sellProduct(req, res);
});

// "Record Production" button
InventoryRoutes.post('/produce', (req, res) => {
	InventoryController.produceProduct(req, res);
});

export default InventoryRoutes;
