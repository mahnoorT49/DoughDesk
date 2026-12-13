import { Router } from 'express';
import StockLogController from '../controllers/StockLogController.js';
import reqAuth from '../config/auth_handler.js';

const StockLogRoutes = Router();
StockLogRoutes.use('/', reqAuth);

// Enforce user isolation on all direct stocklog endpoints (overrides Express 5 req.query getter)
StockLogRoutes.use((req, res, next) => {
	Object.defineProperty(req, 'query', {
		value: { ...req.query, user: req.userId },
		writable: true,
		configurable: true,
		enumerable: true,
	});
	if (req.body && typeof req.body === 'object') {
		req.body.user = req.userId;
	}
	next();
});

StockLogRoutes.get('/', (req, res) => {
	if (req.query.type) {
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
