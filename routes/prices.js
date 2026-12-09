import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { searchPrices } from '../utils/priceHandler.js';

const PriceRoutes = Router();
PriceRoutes.use('/', reqAuth);

PriceRoutes.get('/', searchPrices); // GET /api/prices?q=flour

export default PriceRoutes;
