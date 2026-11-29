import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { readDashboard } from '../controllers/DashboardController.js';

const router = Router();
router.use(requireAuth);

router.get('/', readDashboard);

export default router;
