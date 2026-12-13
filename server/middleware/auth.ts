import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Admin } from '../models/Admin.ts';
import { Staff } from '../models/Staff.ts';
import { Student } from '../models/Student.ts';

// Read JWT secrets from environment or fall back to isolated ephemeral cryptographic keys
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_STAFF_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_STUDENT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_JWT_SECRET;
}

export function getStaffJwtSecret(): string {
  const envSecret = process.env.STAFF_JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  const baseSecret = process.env.JWT_SECRET?.trim();
  return baseSecret && baseSecret.length >= 16
    ? `${baseSecret}:staff`
    : EPHEMERAL_STAFF_SECRET;
}

export function getStudentJwtSecret(): string {
  const envSecret = process.env.STUDENT_JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  const baseSecret = process.env.JWT_SECRET?.trim();
  return baseSecret && baseSecret.length >= 16
    ? `${baseSecret}:student`
    : EPHEMERAL_STUDENT_SECRET;
}

export interface AuthenticatedAdmin {
  _id: string;
  adminId: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'admin';
}

export interface AuthenticatedStaff {
  _id: string;
  staffId: string;
  fullName: string;
  email: string;
  phone: string;
  handlingSubject: string;
  employmentStatus: string;
  accountStatus: string;
  dateOfJoining: Date | null;
  lastLoginAt: Date | null;
  role: 'staff';
}

export interface AuthenticatedStudent {
  _id: string;
  studentId: string;
  fullName: string;
  email: string;
  learningMode: 'Online' | 'Offline';
  role: 'student';
}

export interface AuthRequest extends Request {
  admin?: AuthenticatedAdmin;
}

export interface StaffAuthRequest extends Request {
  staff?: AuthenticatedStaff;
}

export interface StudentAuthRequest extends Request {
  student?: AuthenticatedStudent;
}

/**
 * Recursively removes MongoDB query operators (keys starting with '$' or containing '.')
 * from untrusted request payloads to mitigate NoSQL operator injection.
 */
export function sanitizePayload<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizePayload(item)) as unknown as T;
  }
  if (typeof input === 'object' && !(input instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizePayload(value);
    }
    return clean as T;
  }
  return input;
}

export function sanitizeMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizePayload(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = sanitizePayload(req.query);
    for (const key of Object.keys(req.query)) {
      delete (req.query as Record<string, unknown>)[key];
    }
    Object.assign(req.query, sanitizedQuery);
  }
  next();
}

export function requireDb(_req: Request, res: Response, next: NextFunction): void {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      code: 'DB_UNAVAILABLE',
      message:
        'Database is not connected. Configure MONGODB_URI in environment variables to enable data operations.',
    });
    return;
  }
  next();
}

function extractCookieValue(req: Request, cookieName: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (rawKey === cookieName) {
      return decodeURIComponent(rawVal.join('='));
    }
  }
  return null;
}

export function extractTokenFromRequest(
  req: Request,
  cookieName = 'lbms_admin_session'
): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return extractCookieValue(req, cookieName);
}

export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database is not connected.',
      });
      return;
    }

    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    if (
      !hasBearer &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
    ) {
      const xrw = req.headers['x-requested-with'];
      if (xrw !== 'XMLHttpRequest') {
        res.status(403).json({
          success: false,
          message: 'Missing required CSRF protection header.',
        });
        return;
      }
    }

    const token = extractTokenFromRequest(req, 'lbms_admin_session');
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in as an administrator.',
      });
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as {
      sub: string;
      role: string;
    };

    if (decoded.role !== 'super_admin' && decoded.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Administrator token required.',
      });
      return;
    }

    const admin = await Admin.findById(decoded.sub).lean();
    if (!admin) {
      res.status(401).json({
        success: false,
        message: 'Administrator session is no longer valid.',
      });
      return;
    }

    req.admin = {
      _id: String((admin as any)._id),
      adminId: String((admin as any).adminId),
      fullName: String((admin as any).fullName),
      email: String((admin as any).email),
      role: (admin as any).role === 'super_admin' ? 'super_admin' : 'admin',
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}

export function requireSuperAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.admin) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  if (req.admin.role !== 'super_admin' && req.admin.role !== 'admin') {
    res.status(403).json({ success: false, message: 'Insufficient administrator privileges.' });
    return;
  }
  next();
}

export async function requireStaff(
  req: StaffAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database is not connected.',
      });
      return;
    }

    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    if (
      !hasBearer &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
    ) {
      const xrw = req.headers['x-requested-with'];
      if (xrw !== 'XMLHttpRequest') {
        res.status(403).json({
          success: false,
          message: 'Missing required CSRF protection header.',
        });
        return;
      }
    }

    const token = extractTokenFromRequest(req, 'learnsphere_staff_session');
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to the Staff Portal.',
      });
      return;
    }

    const decoded = jwt.verify(token, getStaffJwtSecret()) as {
      sub: string;
      role: string;
    };

    if (decoded.role !== 'staff') {
      res.status(403).json({
        success: false,
        message: 'Staff role required.',
      });
      return;
    }

    const staff = await Staff.findOne({
      _id: decoded.sub,
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
      accountStatus: 'Approved',
    }).lean();

    if (!staff) {
      res.status(401).json({
        success: false,
        message: 'Staff account is inactive or not approved.',
      });
      return;
    }

    req.staff = {
      _id: String((staff as any)._id),
      staffId: String((staff as any).staffId),
      fullName: String((staff as any).fullName),
      email: String((staff as any).email),
      phone: String((staff as any).phone || ''),
      handlingSubject: String((staff as any).handlingSubject),
      employmentStatus: String((staff as any).employmentStatus || 'Active'),
      accountStatus: String((staff as any).accountStatus || 'Approved'),
      dateOfJoining: (staff as any).dateOfJoining ?? null,
      lastLoginAt: (staff as any).lastLoginAt ?? null,
      role: 'staff',
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired staff authentication token.',
    });
  }
}

export async function requireStudent(
  req: StudentAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database is not connected.',
      });
      return;
    }

    const token = extractTokenFromRequest(req, 'learnsphere_student_session');
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Student authentication required.',
      });
      return;
    }

    const decoded = jwt.verify(token, getStudentJwtSecret()) as {
      sub: string;
      role: string;
    };

    if (decoded.role !== 'student') {
      res.status(403).json({
        success: false,
        message: 'Student token required.',
      });
      return;
    }

    const student = await Student.findOne({
      _id: decoded.sub,
      delete_status: 0,
    }).lean();

    if (!student) {
      res.status(401).json({
        success: false,
        message: 'Student session is no longer valid.',
      });
      return;
    }

    req.student = {
      _id: String((student as any)._id),
      studentId: String((student as any).studentId),
      fullName: String((student as any).fullName),
      email: String((student as any).email),
      learningMode: (student as any).learningMode === 'Offline' ? 'Offline' : 'Online',
      role: 'student',
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired student authentication token.',
    });
  }
}
