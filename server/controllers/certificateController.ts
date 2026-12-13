import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Certificate } from '../models/Certificate.ts';
import { CertificateSettings } from '../models/CertificateSettings.ts';
import { getEffectiveCertificateSettings } from '../services/quizAndCertificateService.ts';

function isValidSafeImageInput(value: string): boolean {
  if (!value) return true;
  if (value.length > 680000) return false;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    return true;
  }
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function getCertificateSettingsHandler(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const settings = await getEffectiveCertificateSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load certificate settings.',
    });
  }
}

export async function updateCertificateSettingsHandler(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const organisationName =
      typeof req.body.organisationName === 'string' && req.body.organisationName.trim()
        ? req.body.organisationName.trim().slice(0, 120)
        : 'LearnSphere';
    const directorName =
      typeof req.body.directorName === 'string' && req.body.directorName.trim()
        ? req.body.directorName.trim().slice(0, 120)
        : 'Training Director';
    const logoUrl = typeof req.body.logoUrl === 'string' ? req.body.logoUrl.trim() : '';
    const directorSignatureUrl =
      typeof req.body.directorSignatureUrl === 'string'
        ? req.body.directorSignatureUrl.trim()
        : '';

    if (!isValidSafeImageInput(logoUrl)) {
      res.status(400).json({
        success: false,
        message: 'Logo must be a valid PNG/JPG/WebP image data URL (<500KB) or https:// URL.',
      });
      return;
    }
    if (!isValidSafeImageInput(directorSignatureUrl)) {
      res.status(400).json({
        success: false,
        message:
          'Signature image must be a valid PNG/JPG/WebP image data URL (<500KB) or https:// URL.',
      });
      return;
    }

    const updated = await CertificateSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          key: 'default',
          organisationName,
          logoUrl,
          directorName,
          directorSignatureUrl,
          updatedBy: req.admin?._id ?? null,
        },
      },
      { upsert: true, new: true }
    ).lean();

    res.json({
      success: true,
      message: 'Certificate settings updated.',
      data: {
        organisationName: (updated as any).organisationName,
        logoUrl: (updated as any).logoUrl || '',
        directorName: (updated as any).directorName,
        directorSignatureUrl: (updated as any).directorSignatureUrl || '',
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update certificate settings.',
    });
  }
}

export async function listIssuedCertificates(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));

    const filter: Record<string, unknown> = {};
    if (courseId) {
      filter.course = courseId;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { certificateId: regex },
        { studentName: regex },
        { courseName: regex },
      ];
    }

    const [total, certificates, settings] = await Promise.all([
      Certificate.countDocuments(filter),
      Certificate.find(filter)
        .populate('student', 'studentId fullName email')
        .populate('course', 'courseId courseName slug instructorName')
        .sort({ issuedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      getEffectiveCertificateSettings(),
    ]);

    const enriched = certificates.map((cert: any) => ({
      ...cert,
      _id: String(cert._id),
      organisationName: cert.organisationName || settings.organisationName,
      logoUrl: cert.logoUrl || settings.logoUrl,
      directorName: cert.directorName || settings.directorName,
      directorSignatureUrl: cert.directorSignatureUrl || settings.directorSignatureUrl,
    }));

    res.json({
      success: true,
      data: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch certificates.',
    });
  }
}

export async function verifyPublicCertificate(req: Request, res: Response): Promise<void> {
  try {
    const certificateId = String(req.params.certificateId || '').trim();
    if (!certificateId) {
      res.status(400).json({ success: false, message: 'Certificate ID is required.' });
      return;
    }

    const [cert, settings] = await Promise.all([
      Certificate.findOne({ certificateId })
        .populate('course', 'courseId courseName slug category track duration')
        .populate('student', 'studentId fullName')
        .lean(),
      getEffectiveCertificateSettings(),
    ]);

    if (!cert) {
      res.status(404).json({
        success: false,
        valid: false,
        message: 'Certificate not found or invalid ID.',
      });
      return;
    }

    res.json({
      success: true,
      valid: true,
      data: {
        certificateId: (cert as any).certificateId,
        studentName: (cert as any).studentName,
        courseName: (cert as any).courseName,
        issuedAt: (cert as any).issuedAt,
        score: (cert as any).score,
        total: (cert as any).total,
        directorName: (cert as any).directorName || settings.directorName,
        instructorName: (cert as any).instructorName,
        organisationName: (cert as any).organisationName || settings.organisationName,
        course: (cert as any).course || null,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to verify certificate.',
    });
  }
}
