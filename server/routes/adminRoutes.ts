import { Router } from 'express';
import {
  getOfflineAttendanceSheet,
  getStaffAttendance,
  getStudentAttendance,
  saveOfflineAttendance,
  saveStaffAttendance,
} from '../controllers/attendanceController.ts';
import {
  assignTrainer,
  createCourse,
  getCourseById,
  listCourses,
  restoreCourse,
  softDeleteCourse,
  updateCourse,
} from '../controllers/courseController.ts';
import { fetchDashboard } from '../controllers/dashboardController.ts';
import {
  listEnrollments,
  updateEnrollmentProgress,
} from '../controllers/enrollmentController.ts';
import { getFeeOverview, recordPayment } from '../controllers/paymentController.ts';
import { getReportsData } from '../controllers/reportController.ts';
import {
  createStaff,
  getStaffById,
  listStaff,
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
router.get('/staff', listStaff);
router.get('/staff/:id', getStaffById);
router.post('/staff', createStaff);
router.put('/staff/:id', updateStaff);
router.post('/staff/:id/resign', resignStaff);
router.delete('/staff/:id', resignStaff);
router.post('/staff/:id/restore', restoreStaff);

// Course Management & Trainer Assignments
router.get('/courses', listCourses);
router.get('/courses/:id', getCourseById);
router.post('/courses', createCourse);
router.put('/courses/:id', updateCourse);
router.patch('/courses/:id/assign-trainer', assignTrainer);
router.delete('/courses/:id', softDeleteCourse);
router.post('/courses/:id/restore', restoreCourse);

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

export default router;
