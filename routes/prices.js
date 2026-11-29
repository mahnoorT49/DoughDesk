import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { searchPrices } from '../controllers/PriceController.js';

const router = Router();
router.use(requireAuth);

router.get('/', searchPrices);   // GET /api/prices?q=flour

export default router;
