import {Router} from 'express';
import {readMaterial, updateMaterial} from '../controllers/MaterialController.js';
import {readProduct, deleteAllProducts} from '../controllers/ProductController.js';
import {readStockLog, deleteAllStockLogs} from '../controllers/StockLogController.js';
import reqAuth from '../config/auth_handler.js';

const InventoryRoutes = Router();
InventoryRoutes.use('/', reqAuth);
InventoryRoutes.use('/use', reqAuth);
InventoryRoutes.use('/produce', reqAuth);

InventoryRoutes.get('/', (req, res) => {
	try {
		let info = {
			materials: getMaterial(req, res);
			products: getProduct(req, res);
			stockLog: getStockLog(req, res);
		}
		res.status(200).json(info);
	}
	catch (err) {
		res.status(err.status || 500).json({message: err.message || 'Server Error'});
	}
});

InventoryRoutes.post('/use', (req, res) => {
	updateMaterial(req, res);
});

InventoryRoutes.post('/produce', (req, res) => {
	updateProduct(req, res);
});


