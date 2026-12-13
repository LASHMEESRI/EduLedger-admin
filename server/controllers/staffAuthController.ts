import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  getStaffJwtSecret,
  type StaffAuthRequest,
} from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { Staff } from '../models/Staff.ts';

function setStaffSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  const parts = [
    `learnsphere_staff_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${12 * 60 * 60}`,
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearStaffSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  const parts = [
    'learnsphere_staff_session=',
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

function formatStaffAuthUser(s: any) {
  return {
    _id: String(s._id),
    staffId: s.staffId,
    fullName: s.fullName,
    email: s.email,
    phone: s.phone || '',
    handlingSubject: s.handlingSubject,
    employmentStatus: s.employmentStatus || 'Active',
    accountStatus: s.accountStatus,
    dateOfJoining: s.dateOfJoining ?? null,
    lastLoginAt: s.lastLoginAt ?? null,
    role: 'staff' as const,
  };
}

export async function staffSignup(req: Request, res: Response): Promise<void> {
  try {
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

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

    const staff = await Staff.findOne({
      email,
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
    }).select('+passwordHash');

    if (!staff) {
      res.status(404).json({
        success: false,
        message:
          'No active staff profile found with this email. Contact your administrator to add your email in Staff Management first.',
      });
      return;
    }

    if (staff.accountStatus === 'Approved') {
      res.status(409).json({
        success: false,
        message: 'This staff account is already approved. Please sign in at /staff/login.',
      });
      return;
    }

    staff.passwordHash = await bcrypt.hash(password, 10);
    staff.accountStatus = 'Pending';
    staff.signupRequestedAt = new Date();
    staff.rejectedReason = '';
    await staff.save();

    const assignedCourses = await Course.find({ trainer: staff._id, delete_status: 0 })
      .select('courseId courseName category status')
      .lean();

    const courseNote =
      assignedCourses.length > 0
        ? ` Assigned course(s): ${assignedCourses.map((c: any) => `${c.courseId} (${c.courseName})`).join(', ')}.`
        : '';

    res.status(201).json({
      success: true,
      message: `Account activation request submitted! An administrator will review and approve your login in Staff Requests.${courseNote}`,
      data: {
        staffId: staff.staffId,
        fullName: staff.fullName,
        email: staff.email,
        accountStatus: staff.accountStatus,
        assignedCourses: assignedCourses.map((c: any) => ({
          _id: String(c._id),
          courseId: c.courseId,
          courseName: c.courseName,
          category: c.category,
          status: c.status,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Staff signup failed.',
    });
  }
}

export async function staffLogin(req: Request, res: Response): Promise<void> {
  try {
    const email =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
      return;
    }

    const staff = await Staff.findOne({
      email,
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
    }).select('+passwordHash');

    if (!staff || !staff.passwordHash) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password, or account has not signed up yet.',
      });
      return;
    }

    const passwordValid = await bcrypt.compare(password, staff.passwordHash);
    if (!passwordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
      return;
    }

    if (staff.accountStatus === 'Pending') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_PENDING',
        message: 'Your staff account is pending administrator approval.',
      });
      return;
    }

    if (staff.accountStatus === 'Rejected') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_REJECTED',
        message: staff.rejectedReason
          ? `Account rejected: ${staff.rejectedReason}`
          : 'Your staff portal access request was rejected by the administrator.',
      });
      return;
    }

    if (staff.accountStatus !== 'Approved') {
      res.status(403).json({
        success: false,
        message: 'Staff portal account is not approved.',
      });
      return;
    }

    staff.lastLoginAt = new Date();
    await staff.save();

    const token = jwt.sign(
      {
        sub: String(staff._id),
        staffId: staff.staffId,
        role: 'staff',
      },
      getStaffJwtSecret(),
      { expiresIn: '12h' }
    );

    setStaffSessionCookie(req, res, token);

    res.json({
      success: true,
      data: {
        staff: formatStaffAuthUser(staff),
        token,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Staff login failed.',
    });
  }
}

export async function staffSession(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  res.json({
    success: true,
    data: {
      staff: req.staff,
    },
  });
}

export async function staffLogout(req: Request, res: Response): Promise<void> {
  clearStaffSessionCookie(req, res);
  res.json({ success: true, message: 'Signed out of Staff Portal.' });
}
