import { Router } from 'express';
import {
  getOfflineAttendanceSheet,
  getStaffAttendance,
  getStudentAttendance,
  saveOfflineAttendance,
  saveStaffAttendance,
} from '../controllers/attendanceController.ts';
import {
  getCertificateSettingsHandler,
  listIssuedCertificates,
  updateCertificateSettingsHandler,
} from '../controllers/certificateController.ts';
import {
  assignTrainer,
  createCourse,
  getCourseById,
  getNextCourseId,
  listCourses,
  restoreCourse,
  seedCatalogFromAdmin,
  softDeleteCourse,
  updateCourse,
} from '../controllers/courseController.ts';
import {
  approveContentRequestAdmin,
  listContentRequestsAdmin,
  rejectContentRequestAdmin,
} from '../controllers/contentRequestController.ts';
import {
  listAllDoubtsAdmin,
  replyToDoubtAsAdmin,
  updateDoubtStatusAsAdmin,
} from '../controllers/doubtController.ts';
import { fetchDashboard } from '../controllers/dashboardController.ts';
import {
  listEnrollments,
  updateEnrollmentProgress,
} from '../controllers/enrollmentController.ts';
import { getFeeOverview, recordPayment } from '../controllers/paymentController.ts';
import { getReportsData } from '../controllers/reportController.ts';
import {
  approveReviewAdmin,
  deleteReviewAdmin,
  listReviewsAdmin,
  rejectReviewAdmin,
} from '../controllers/reviewController.ts';
import {
  approveStaffAccount,
  createStaff,
  getStaffById,
  listStaff,
  listStaffAccountRequests,
  rejectStaffAccount,
  resignStaff,
  restoreStaff,
  updateStaff,
} from '../controllers/staffController.ts';
import {
  createStudent,
  getNextStudentId,
  getStudentById,
  listStudents,
  restoreStudent,
  softDeleteStudent,
  updateStudent,
} from '../controllers/studentController.ts';
import { requireAdmin, requireDb, requireSuperAdmin } from '../middleware/auth.ts';

const router = Router();

// All routes below require connected MongoDB + verified Admin JWT
router.use(requireDb, requireAdmin, requireSuperAdmin);

// Dashboard
router.get('/dashboard', fetchDashboard);

// Staff Management (resignation archival — never permanent deletion)
router.get('/staff/account-requests', listStaffAccountRequests);
router.get('/staff', listStaff);
router.get('/staff/:id', getStaffById);
router.post('/staff', createStaff);
router.put('/staff/:id', updateStaff);
router.post('/staff/:id/resign', resignStaff);
router.delete('/staff/:id', resignStaff);
router.post('/staff/:id/restore', restoreStaff);
router.patch('/staff/:id/account-approve', approveStaffAccount);
router.patch('/staff/:id/account-reject', rejectStaffAccount);

// Course Management & Trainer Assignments
router.get('/courses/next-id', getNextCourseId);
router.post('/courses/seed-learnsphere', seedCatalogFromAdmin);
router.get('/courses', listCourses);
router.get('/courses/:id', getCourseById);
router.post('/courses', createCourse);
router.put('/courses/:id', updateCourse);
router.patch('/courses/:id/assign-trainer', assignTrainer);
router.post('/courses/:id/archive', softDeleteCourse);
router.delete('/courses/:id', softDeleteCourse);
router.post('/courses/:id/restore', restoreCourse);

// Staff Course Content Alteration Approvals
router.get('/content-requests', listContentRequestsAdmin);
router.patch('/content-requests/:id/approve', approveContentRequestAdmin);
router.patch('/content-requests/:id/reject', rejectContentRequestAdmin);

// Student Registration & Directory
router.get('/students/next-id', getNextStudentId);
router.get('/students', listStudents);
router.get('/students/:id', getStudentById);
router.post('/students', createStudent);
router.put('/students/:id', updateStudent);
router.delete('/students/:id', softDeleteStudent);
router.post('/students/:id/restore', restoreStudent);

// Fee Structure & Payment History
router.get('/fees/overview', getFeeOverview);
router.post('/payments', recordPayment);

// Student Attendance
router.get('/attendance/students', getStudentAttendance);
router.get('/attendance/students/offline-sheet', getOfflineAttendanceSheet);
router.post('/attendance/students/offline', saveOfflineAttendance);

// Staff Attendance
router.get('/attendance/staff', getStaffAttendance);
router.post('/attendance/staff', saveStaffAttendance);

// Course Progress & Completion
router.get('/enrollments', listEnrollments);
router.patch('/enrollments/:id/progress', updateEnrollmentProgress);

// Reports & Analytics
router.get('/reports', getReportsData);

// Certificate Settings & Issued Certificates
router.get('/settings/certificate', getCertificateSettingsHandler);
router.put('/settings/certificate', updateCertificateSettingsHandler);
router.get('/certificates', listIssuedCertificates);

// Admin Doubts Inbox (all courses)
router.get('/doubts', listAllDoubtsAdmin);
router.post('/doubts/:id/reply', replyToDoubtAsAdmin);
router.patch('/doubts/:id/status', updateDoubtStatusAsAdmin);

// Reviews Moderation
router.get('/reviews', listReviewsAdmin);
router.patch('/reviews/:id/approve', approveReviewAdmin);
router.patch('/reviews/:id/reject', rejectReviewAdmin);
router.delete('/reviews/:id', deleteReviewAdmin);

export default router;
