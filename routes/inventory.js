import { Router } from 'express';
import reqAuth from '../config/auth_handler.js';
import { materialRestockHandler } from '../utils/materialHandler.js';
import { getInventory, recordProduction, sellProduct } from '../utils/inventoryHandler.js';

const InventoryRoutes = Router();
InventoryRoutes.use('/', reqAuth);

InventoryRoutes.get('/', getInventory);
InventoryRoutes.post('/restock', materialRestockHandler);
InventoryRoutes.post('/produce', recordProduction);
InventoryRoutes.post('/sell', sellProduct);

export default InventoryRoutes;
