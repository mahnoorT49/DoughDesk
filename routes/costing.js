import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { getCostingList, getCostingBreakdown } from '../utils/costingHandler.js';

const CostingRoutes = Router();
CostingRoutes.use('/', reqAuth);

CostingRoutes.get('/', getCostingList);
CostingRoutes.get('/:idOrName', getCostingBreakdown);

export default CostingRoutes;
