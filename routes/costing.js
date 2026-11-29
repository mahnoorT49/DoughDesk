import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { readCosting, readCostingByProduct, calculateCosting } from '../controllers/CostingController.js';

const router = Router();
router.use(requireAuth);

router.get('/', readCosting);
router.post('/calculate', calculateCosting);   // must stay above '/:productId'
router.get('/:productId', readCostingByProduct);

export default router;
