import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { getDashboard } from '../utils/dashboardHandler.js';

const DashboardRoutes = Router();
DashboardRoutes.use('/', reqAuth);

DashboardRoutes.get('/', getDashboard);

export default DashboardRoutes;
