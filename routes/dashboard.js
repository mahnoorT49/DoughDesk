import { Router } from 'express';
import DashboardController from '../controllers/DashboardController.js';
import reqAuth from '../config/auth_handler.js';

const DashboardRoutes = Router();
DashboardRoutes.use('/', reqAuth);

DashboardRoutes.get('/', (req, res) => {
	DashboardController.readDashboard(req, res);
});

export default DashboardRoutes;
