// routes/crud.js
// Pure CRUD route wiring directly to the untouched original controllers (no business logic).
import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import MaterialController from '../controllers/MaterialController.js';
import ProductController from '../controllers/ProductController.js';
import StockLogController from '../controllers/StockLogController.js';

const CrudRoutes = Router();
CrudRoutes.use('/', reqAuth);

// Materials CRUD
CrudRoutes.get('/materials', (req, res) => {
	if (req.query.name) MaterialController.readMaterialByName(req, res);
	else MaterialController.readMaterial(req, res);
});
CrudRoutes.post('/materials', (req, res) => MaterialController.createMaterial(req, res));
CrudRoutes.put('/materials', (req, res) => MaterialController.updateMaterial(req, res));
CrudRoutes.delete('/materials', (req, res) => MaterialController.deleteMaterial(req, res));

// Products CRUD
CrudRoutes.get('/products', (req, res) => {
	if (req.query.name) ProductController.readProductByName(req, res);
	else ProductController.readProduct(req, res);
});
CrudRoutes.post('/products', (req, res) => ProductController.createProduct(req, res));
CrudRoutes.put('/products', (req, res) => ProductController.updateProduct(req, res));
CrudRoutes.delete('/products', (req, res) => ProductController.deleteProduct(req, res));

// StockLogs CRUD
CrudRoutes.get('/stocklogs', (req, res) => {
	if (req.query.id) StockLogController.readStockLogById(req, res);
	else if (req.query.type) StockLogController.readStockLogByType(req, res);
	else StockLogController.readStockLog(req, res);
});
CrudRoutes.post('/stocklogs', (req, res) => StockLogController.createStockLog(req, res));
CrudRoutes.put('/stocklogs', (req, res) => StockLogController.updateStockLog(req, res));
CrudRoutes.delete('/stocklogs', (req, res) => StockLogController.deleteStockLog(req, res));

export default CrudRoutes;
