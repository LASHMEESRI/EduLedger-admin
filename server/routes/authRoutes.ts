import { Router } from 'express';
import {
  changePassword,
  getSession,
  getSetupStatus,
  loginAdmin,
  logoutAdmin,
  setupFirstAdmin,
  updateProfile,
} from '../controllers/authController.ts';
import { requireAdmin } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';

const router = Router();

router.get('/setup-status', getSetupStatus);
router.post('/setup', authRateLimiter, setupFirstAdmin);
router.post('/login', authRateLimiter, loginAdmin);
router.get('/session', getSession);
router.post('/logout', logoutAdmin);
router.put('/profile', requireAdmin, updateProfile);
router.put('/password', requireAdmin, changePassword);

export default router;
