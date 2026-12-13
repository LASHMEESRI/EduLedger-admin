import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  getStudentJwtSecret,
  type StudentAuthRequest,
} from '../middleware/auth.ts';
import { Certificate } from '../models/Certificate.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Student } from '../models/Student.ts';
import { generateNextId } from '../utils/idGenerator.ts';

function formatPublicStudent(s: any) {
  return {
    _id: String(s._id),
    studentId: s.studentId,
    fullName: s.fullName,
    email: s.email,
    phone: s.phone || '',
    learningMode: s.learningMode || 'Online',
    registrationDate: s.registrationDate,
    role: 'student' as const,
  };
}

function signStudentToken(student: any): string {
  return jwt.sign(
    {
      sub: String(student._id),
      studentId: student.studentId,
      role: 'student',
    },
    getStudentJwtSecret(),
    { expiresIn: '7d' }
  );
}

/**
 * POST /api/public/student/signup
 * Enforces ONE Student record per email.
 */
export async function studentSignup(req: Request, res: Response): Promise<void> {
  try {
    const fullName =
      typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const learningMode = req.body.learningMode === 'Offline' ? 'Offline' : 'Online';

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name is required (min 2 chars).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Valid email address is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let student = await Student.findOne({ email, delete_status: 0 }).select('+passwordHash');

    if (student) {
      if (student.hasAccount && student.passwordHash) {
        res.status(409).json({
          success: false,
          message: 'An account with this email already exists. Please sign in.',
        });
        return;
      }

      // Activate account on existing pre-registered Student record (preserves single studentId)
      student.fullName = fullName || student.fullName;
      if (phone) student.phone = phone;
      student.passwordHash = passwordHash;
      student.hasAccount = true;
      student.lastLoginAt = new Date();
      await student.save();
    } else {
      const year = new Date().getFullYear();
      const studentId = await generateNextId(Student, 'studentId', `STU-${year}-`, 1, 4);
      student = await Student.create({
        studentId,
        fullName,
        email,
        phone,
        learningMode,
        course: null,
        source: 'Public Website',
        registrationDate: new Date(),
        enrollmentDate: new Date(),
        passwordHash,
        hasAccount: true,
        lastLoginAt: new Date(),
        delete_status: 0,
      });
    }

    const token = signStudentToken(student);

    res.status(201).json({
      success: true,
      message: 'Student account created successfully.',
      data: {
        student: formatPublicStudent(student),
        token,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Student signup failed.',
    });
  }
}

/**
 * POST /api/public/student/login
 */
export async function studentLogin(req: Request, res: Response): Promise<void> {
  try {
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    const student = await Student.findOne({ email, delete_status: 0 }).select('+passwordHash');
    if (!student || !student.passwordHash) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
      return;
    }

    const valid = await bcrypt.compare(password, student.passwordHash);
    if (!valid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
      return;
    }

    student.lastLoginAt = new Date();
    await student.save();

    const token = signStudentToken(student);

    res.json({
      success: true,
      data: {
        student: formatPublicStudent(student),
        token,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Student login failed.',
    });
  }
}

/**
 * GET /api/public/student/me
 */
export async function getStudentProfile(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const studentId = req.student!._id;
    const [student, enrollments, certificates] = await Promise.all([
      Student.findById(studentId).lean(),
      CourseEnrollment.find({ student: studentId, delete_status: 0 })
        .populate(
          'course',
          'courseId slug courseName category track level difficulty duration price videoUrl videoId instructorName modules'
        )
        .sort({ enrolledAt: -1 })
        .lean(),
      Certificate.find({ student: studentId }).sort({ issuedAt: -1 }).lean(),
    ]);

    if (!student) {
      res.status(404).json({ success: false, message: 'Student account not found.' });
      return;
    }

    const formattedEnrollments = enrollments.map((e: any) => {
      const c = e.course;
      const totalTopics = Array.isArray(c?.modules)
        ? c.modules.reduce(
            (sum: number, m: any) => sum + (Array.isArray(m.topics) ? m.topics.length : 0),
            0
          )
        : 0;
      const completedTopicIds = Array.isArray(e.completedTopicIds) ? e.completedTopicIds : [];
      return {
        _id: String(e._id),
        enrolledAt: e.enrolledAt,
        progressPercentage: Number(e.progressPercentage) || 0,
        completedTopicIds,
        completionStatus: e.completionStatus,
        completionDate: e.completionDate,
        totalTopics,
        quizUnlocked:
          (totalTopics > 0 && completedTopicIds.length >= totalTopics) ||
          Number(e.progressPercentage) >= 100,
        totalCourseFee: Number(e.totalCourseFee) || 0,
        course: c
          ? {
              _id: String(c._id),
              courseId: c.courseId,
              slug: c.slug,
              courseName: c.courseName,
              category: c.category,
              track: c.track,
              level: c.level || c.difficulty,
              duration: c.duration,
              price: c.price,
              videoUrl: c.videoUrl,
              videoId: c.videoId,
              instructorName: c.instructorName,
            }
          : null,
      };
    });

    res.json({
      success: true,
      data: {
        student: formatPublicStudent(student),
        enrollments: formattedEnrollments,
        certificates,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch student profile.',
    });
  }
}
