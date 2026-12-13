import { Router } from 'express';
import {
  staffLogin,
  staffLogout,
  staffSession,
  staffSignup,
} from '../controllers/staffAuthController.ts';
import { requireDb, requireStaff } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';

const router = Router();

router.post('/signup', requireDb, authRateLimiter, staffSignup);
router.post('/login', requireDb, authRateLimiter, staffLogin);
router.get('/session', requireDb, requireStaff, staffSession);
router.post('/logout', staffLogout);

export default router;
