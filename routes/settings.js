import {Router} from 'express';
import {readMaterial, deleteAllMaterials} from '../controllers/MaterialController.js';
import {readProduct, deleteAllProducts} from '../controllers/ProductController.js';
import {readStockLog, deleteAllStockLogs} from '../controllers/StockLogController.js';
import {deleteUser} from '../controllers/UserController.js';
import reqAuth from '../config/auth_handler.js';

const SettingsRoutes = Router();
SettingsRoutes.use('/export', reqAuth);
SettingsRoutes.use('/inventory', reqAuth);
SettingsRoutes.use('/account', reqAuth);

SettingsRoutes.get('/export', (req, res) => {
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

SettingsRoutes.delete('/inventory', (req, res) => {
	deleteMaterial(req, res);
	deleteProduct(req, res);
	deleteStockLog(req, res);
});

SettingsRoutes.delete('/account', (req, res) => {
	deleteMaterial(req, res);
	deleteProduct(req, res);
	deleteStockLog(req, res);
	deleteUser(req, res);
});


