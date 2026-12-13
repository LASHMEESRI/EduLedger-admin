import { Router } from 'express';
import { verifyPublicCertificate } from '../controllers/certificateController.ts';
import {
  createDoubt,
  enrollInCourse,
  getPublicCourseById,
  getStudentQuiz,
  listMyCertificates,
  listMyDoubts,
  listPublicCourses,
  publicStudentRegister,
  recordOnlineLoginAttendance,
  replyToMyDoubt,
  submitStudentQuiz,
  updateStudentCourseProgress,
} from '../controllers/publicIntegrationController.ts';
import {
  listPublicApprovedReviews,
  submitPublicReview,
} from '../controllers/reviewController.ts';
import {
  getStudentProfile,
  studentLogin,
  studentSignup,
} from '../controllers/studentAuthController.ts';
import { requireDb, requireStudent } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';

const router = Router();

router.use(requireDb);

// Public read-only endpoints for LearnSphere User portal
router.get('/courses', listPublicCourses);
router.get('/courses/:courseId', getPublicCourseById);
router.get('/reviews', listPublicApprovedReviews);
router.get('/certificates/verify/:certificateId', verifyPublicCertificate);

// Student authentication endpoints (rate-limited, strictly Student-scoped)
router.post('/student/signup', authRateLimiter, studentSignup);
router.post('/student/login', authRateLimiter, studentLogin);
router.get('/student/me', requireStudent, getStudentProfile);

// Legacy guest registration endpoint (kept for backward compatibility)
router.post('/register', authRateLimiter, publicStudentRegister);

// Student-authenticated LMS endpoints
router.post('/enroll', requireStudent, enrollInCourse);
router.patch('/enrollments/:courseId/progress', requireStudent, updateStudentCourseProgress);
router.get('/courses/:courseId/quiz', requireStudent, getStudentQuiz);
router.post('/courses/:courseId/quiz/submit', requireStudent, submitStudentQuiz);
router.get('/certificates/me', requireStudent, listMyCertificates);
router.get('/doubts', requireStudent, listMyDoubts);
router.post('/doubts', requireStudent, createDoubt);
router.post('/doubts/:id/reply', requireStudent, replyToMyDoubt);
router.post('/reviews', requireStudent, submitPublicReview);
router.post('/attendance/login', requireStudent, recordOnlineLoginAttendance);

export default router;
