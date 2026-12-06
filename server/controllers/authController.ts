import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { connectDB, getDbState } from '../config/db.ts';
import {
  type AuthRequest,
  extractTokenFromRequest,
  getJwtSecret,
} from '../middleware/auth.ts';
import { Admin } from '../models/Admin.ts';
import { generateNextId } from '../utils/idGenerator.ts';

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  const parts = [
    `lbms_admin_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  const parts = [
    'lbms_admin_session=',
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

function signAdminToken(admin: { _id: unknown; role: string }): string {
  return jwt.sign(
    { sub: String(admin._id), role: admin.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export async function getSetupStatus(_req: Request, res: Response): Promise<void> {
  let db = getDbState();
  if (!db.connected && db.configured) {
    await connectDB();
    db = getDbState();
  }
  if (!db.connected) {
    res.json({
      success: true,
      dbConnected: false,
      dbConfigured: db.configured,
      dbError: db.error,
      setupRequired: false,
    });
    return;
  }

  const adminCount = await Admin.countDocuments();
  res.json({
    success: true,
    dbConnected: true,
    dbConfigured: true,
    dbError: null,
    setupRequired: adminCount === 0,
  });
}

export async function setupFirstAdmin(req: Request, res: Response): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({
        success: false,
        message: 'Database is not connected yet.',
      });
      return;
    }

    const existingCount = await Admin.countDocuments();
    if (existingCount > 0) {
      res.status(403).json({
        success: false,
        message: 'Initial administrator setup has already been completed.',
      });
      return;
    }

    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const adminId = await generateNextId(Admin, 'adminId', 'ADM-', 1, 3);

    const admin = await Admin.create({
      adminId,
      fullName,
      email,
      passwordHash,
      role: 'super_admin',
      lastLoginAt: new Date(),
    });

    const token = signAdminToken(admin);
    setSessionCookie(req, res, token);

    res.status(201).json({
      success: true,
      token,
      admin: {
        _id: String(admin._id),
        adminId: admin.adminId,
        fullName: admin.fullName,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create administrator account.';
    res.status(500).json({ success: false, message });
  }
}

export async function loginAdmin(req: Request, res: Response): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({
        success: false,
        message: 'Database is not connected. Configure MONGODB_URI first.',
      });
      return;
    }

    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    const admin = await Admin.findOne({ email }).select('+passwordHash');
    if (!admin) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signAdminToken(admin);
    setSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      admin: {
        _id: String(admin._id),
        adminId: admin.adminId,
        fullName: admin.fullName,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    res.status(500).json({ success: false, message });
  }
}

export async function getSession(req: Request, res: Response): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.status(401).json({ success: false, message: 'Database unavailable.' });
      return;
    }

    const token = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ success: false, message: 'No active session.' });
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as { sub: string };
    const admin = await Admin.findById(decoded.sub).lean();
    if (!admin) {
      res.status(401).json({ success: false, message: 'Session expired.' });
      return;
    }

    res.json({
      success: true,
      token,
      admin: {
        _id: String((admin as any)._id),
        adminId: (admin as any).adminId,
        fullName: (admin as any).fullName,
        email: (admin as any).email,
        role: (admin as any).role,
      },
    });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid session.' });
  }
}

export function logoutAdmin(req: Request, res: Response): void {
  clearSessionCookie(req, res);
  res.json({ success: true, message: 'Logged out successfully.' });
}

export async function updateProfile(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.admin) {
      res.status(401).json({ success: false, message: 'Unauthorized.' });
      return;
    }

    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }

    const updated = await Admin.findByIdAndUpdate(
      req.admin._id,
      { fullName },
      { new: true }
    ).lean();

    if (!updated) {
      res.status(404).json({ success: false, message: 'Administrator not found.' });
      return;
    }

    res.json({
      success: true,
      admin: {
        _id: String((updated as any)._id),
        adminId: (updated as any).adminId,
        fullName: (updated as any).fullName,
        email: (updated as any).email,
        role: (updated as any).role,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update profile.',
    });
  }
}

export async function changePassword(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.admin) {
      res.status(401).json({ success: false, message: 'Unauthorized.' });
      return;
    }

    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({
        success: false,
        message: 'Current password is required and new password must be at least 8 characters.',
      });
      return;
    }

    const admin = await Admin.findById(req.admin._id).select('+passwordHash');
    if (!admin) {
      res.status(404).json({ success: false, message: 'Administrator not found.' });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!valid) {
      res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      return;
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    await admin.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update password.',
    });
  }
}
