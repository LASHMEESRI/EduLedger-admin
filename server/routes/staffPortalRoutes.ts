import { Router } from 'express';
import {
  getStaffCourseDetail,
  getStaffNotifications,
  getStaffPortalDashboard,
  getStaffProfile,
  getStaffStudentDetail,
  listStaffAssignedCourses,
  listStaffDoubts,
  listStaffStudents,
  replyToDoubtAsStaff,
  updateDoubtStatusAsStaff,
  updateStaffCourseContent,
  withdrawStaffContentRequest,
} from '../controllers/staffPortalController.ts';
import { requireDb, requireStaff } from '../middleware/auth.ts';

const router = Router();

router.use(requireDb, requireStaff);

router.get('/dashboard', getStaffPortalDashboard);
router.get('/courses', listStaffAssignedCourses);
router.get('/courses/:courseId', getStaffCourseDetail);
router.patch('/courses/:courseId/content', updateStaffCourseContent);
router.delete('/content-requests/:requestId', withdrawStaffContentRequest);
router.get('/students', listStaffStudents);
router.get('/students/:studentId', getStaffStudentDetail);
router.get('/doubts', listStaffDoubts);
router.post('/doubts/:id/reply', replyToDoubtAsStaff);
router.patch('/doubts/:id/status', updateDoubtStatusAsStaff);
router.get('/notifications', getStaffNotifications);
router.get('/profile', getStaffProfile);

export default router;
