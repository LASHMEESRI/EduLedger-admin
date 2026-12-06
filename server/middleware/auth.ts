import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Admin } from '../models/Admin.ts';

// Read JWT secret from environment or fall back to an ephemeral cryptographic key in memory
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_JWT_SECRET;
}

export interface AuthenticatedAdmin {
  _id: string;
  adminId: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'admin';
}

export interface AuthRequest extends Request {
  admin?: AuthenticatedAdmin;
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

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [rawKey, ...rawVal] = part.trim().split('=');
      if (rawKey === 'lbms_admin_session') {
        return decodeURIComponent(rawVal.join('='));
      }
    }
  }

  return null;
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

    // If cookie-based auth is used for state-changing routes without Bearer header, require X-Requested-With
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

    const token = extractTokenFromRequest(req);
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
