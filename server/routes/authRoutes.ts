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

const router = Router();

router.get('/setup-status', getSetupStatus);
router.post('/setup', setupFirstAdmin);
router.post('/login', loginAdmin);
router.get('/session', getSession);
router.post('/logout', logoutAdmin);
router.put('/profile', requireAdmin, updateProfile);
router.put('/password', requireAdmin, changePassword);

export default router;
