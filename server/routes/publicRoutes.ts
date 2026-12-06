import { Router } from 'express';
import {
  listPublicCourses,
  publicStudentRegister,
  recordOnlineLoginAttendance,
} from '../controllers/publicIntegrationController.ts';
import { requireDb } from '../middleware/auth.ts';

const router = Router();

router.use(requireDb);

// Public integration endpoints for Phase 2 public student portal
router.get('/courses', listPublicCourses);
router.post('/register', publicStudentRegister);
router.post('/attendance/login', recordOnlineLoginAttendance);

export default router;
