import { Router } from 'express';
import StockLogController from '../controllers/StockLogController.js';
import reqAuth from '../config/auth_handler.js';

const StockLogRoutes = Router();
StockLogRoutes.use('/', reqAuth);

StockLogRoutes.get('/', (req, res) => {
	if (req.query.id) {
		StockLogController.readStockLogById(req, res);
	}
	else if (req.query.type) {
		StockLogController.readStockLogByType(req, res);
	}
	else {
		StockLogController.readStockLog(req, res);
	}
});

StockLogRoutes.post('/', (req, res) => {
	StockLogController.createStockLog(req, res);
});

StockLogRoutes.put('/', (req, res) => {
	StockLogController.updateStockLog(req, res);
});

StockLogRoutes.delete('/', (req, res) => {
	StockLogController.deleteStockLog(req, res);
});

export default StockLogRoutes;
