import type { Request, Response } from 'express';
import { Course } from '../models/Course.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';
import { registerStudentRecord } from './studentController.ts';

/**
 * Public API: Lists available courses for future public student website integration.
 */
export async function listPublicCourses(_req: Request, res: Response): Promise<void> {
  try {
    const courses = await Course.find({ delete_status: 0 })
      .populate('trainer', 'fullName handlingSubject')
      .select('courseId courseName category description price duration startDate endDate status trainer')
      .sort({ courseId: 1 })
      .lean();

    res.json({ success: true, data: courses });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load courses.',
    });
  }
}

/**
 * Public API: Student course registration endpoint for future public student portal.
 * Creates the Student record and CourseEnrollment in MongoDB Atlas so it immediately
 * appears in the Admin Portal.
 */
export async function publicStudentRegister(req: Request, res: Response): Promise<void> {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const learningMode = req.body.learningMode;
    const courseId = typeof req.body.courseId === 'string' ? req.body.courseId : '';
    const address = typeof req.body.address === 'string' ? req.body.address : '';

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name is required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Valid email is required.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ success: false, message: 'Valid phone number is required.' });
      return;
    }
    if (!['Online', 'Offline'].includes(learningMode)) {
      res.status(400).json({ success: false, message: 'Learning mode must be Online or Offline.' });
      return;
    }
    if (!courseId) {
      res.status(400).json({ success: false, message: 'Course selection is required.' });
      return;
    }

    const { student } = await registerStudentRecord({
      fullName,
      email,
      phone,
      learningMode,
      courseId,
      source: 'Public Website',
      address,
    });

    res.status(201).json({
      success: true,
      message: 'Registration received and recorded successfully.',
      data: {
        studentId: student.studentId,
        fullName: student.fullName,
        email: student.email,
        learningMode: student.learningMode,
        registrationDate: student.registrationDate,
      },
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : 'Registration failed.',
    });
  }
}

/**
 * Public API: Automatic Online Student Login Attendance endpoint.
 * Enforces daily attendance rule & identity verification so page refreshes
 * NEVER create duplicate daily attendance records.
 */
export async function recordOnlineLoginAttendance(req: Request, res: Response): Promise<void> {
  try {
    const studentId = typeof req.body.studentId === 'string' ? req.body.studentId.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const sessionId = typeof req.body.sessionId === 'string' ? req.body.sessionId.trim() : '';

    if (!studentId || !email) {
      res.status(400).json({
        success: false,
        message: 'Student ID and verified email are required.',
      });
      return;
    }

    const student = await Student.findOne({
      studentId,
      email,
      delete_status: 0,
    });

    if (!student) {
      res.status(401).json({
        success: false,
        message: 'Student identity verification failed.',
      });
      return;
    }

    if (student.learningMode !== 'Online') {
      res.status(400).json({
        success: false,
        message: 'Auto-login attendance applies only to Online mode students.',
      });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);

    // Check if daily attendance already exists for today (prevents duplicate on page refresh)
    const existing = await StudentAttendance.findOne({
      student: student._id,
      course: student.course,
      date: today,
    });

    if (existing) {
      res.json({
        success: true,
        alreadyRecorded: true,
        message: 'Daily attendance already recorded for today.',
        data: existing,
      });
      return;
    }

    const record = await StudentAttendance.create({
      student: student._id,
      course: student.course,
      date: today,
      loginTimestamp: new Date(),
      status: 'Present',
      markingMethod: 'Auto-Login',
      learningMode: 'Online',
      sessionId: sessionId || `SES-${Date.now()}`,
      remarks: 'Recorded automatically on portal login',
    });

    res.status(201).json({
      success: true,
      alreadyRecorded: false,
      message: 'Online login attendance recorded.',
      data: record,
    });
  } catch (err) {
    // Handle race-condition duplicate key gracefully
    if (err && typeof err === 'object' && 'code' in err && (err as any).code === 11000) {
      res.json({
        success: true,
        alreadyRecorded: true,
        message: 'Daily attendance already recorded for today.',
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to record attendance.',
    });
  }
}
