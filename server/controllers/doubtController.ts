import type { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { Doubt, DOUBT_STATUSES } from '../models/Doubt.ts';

function normalizeDisplayStatus(status: string): 'Pending' | 'In Progress' | 'Answered' | 'Resolved' {
  if (status === 'Open' || status === 'Pending') return 'Pending';
  if (status === 'In Progress') return 'In Progress';
  if (status === 'Answered') return 'Answered';
  if (status === 'Resolved') return 'Resolved';
  return 'Pending';
}

export async function listAllDoubtsAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));

    const filter: Record<string, unknown> = {};
    if (status === 'Pending' || status === 'Open') {
      filter.status = { $in: ['Pending', 'Open'] };
    } else if (status && ['In Progress', 'Answered', 'Resolved'].includes(status)) {
      filter.status = status;
    }
    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.course = courseId;
    }

    const [total, doubts, allDoubtsMeta, activeCourses] = await Promise.all([
      Doubt.countDocuments(filter),
      Doubt.find(filter)
        .populate('student', 'studentId fullName email')
        .populate('course', 'courseId courseName instructorName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Doubt.find({})
        .select('course status createdAt')
        .lean(),
      Course.find({ delete_status: 0 })
        .populate('trainer', 'fullName staffId')
        .select('courseId courseName category instructorName trainer')
        .sort({ courseId: 1 })
        .lean(),
    ]);

    const overallCounts = {
      All: allDoubtsMeta.length,
      Pending: 0,
      'In Progress': 0,
      Answered: 0,
      Resolved: 0,
    };

    const summaryMap = new Map<
      string,
      {
        _id: string;
        courseId: string;
        courseName: string;
        category: string;
        instructorName: string;
        total: number;
        Pending: number;
        'In Progress': number;
        Answered: number;
        Resolved: number;
        latestDoubtAt: string | null;
      }
    >();

    for (const c of activeCourses as any[]) {
      const cid = String(c._id);
      summaryMap.set(cid, {
        _id: cid,
        courseId: c.courseId,
        courseName: c.courseName,
        category: c.category || '',
        instructorName: c.trainer?.fullName || c.instructorName || 'Unassigned',
        total: 0,
        Pending: 0,
        'In Progress': 0,
        Answered: 0,
        Resolved: 0,
        latestDoubtAt: null,
      });
    }

    for (const d of allDoubtsMeta as any[]) {
      const st = normalizeDisplayStatus(d.status);
      overallCounts[st] += 1;
      const cid = d.course ? String(d.course) : '';
      if (cid && summaryMap.has(cid)) {
        const entry = summaryMap.get(cid)!;
        entry.total += 1;
        entry[st] += 1;
        const ts = d.createdAt ? new Date(d.createdAt).toISOString() : null;
        if (ts && (!entry.latestDoubtAt || ts > entry.latestDoubtAt)) {
          entry.latestDoubtAt = ts;
        }
      }
    }

    const courseSummaries = Array.from(summaryMap.values()).sort(
      (a, b) => b.Pending - a.Pending || b.total - a.total || a.courseId.localeCompare(b.courseId)
    );

    res.json({
      success: true,
      data: doubts.map((d: any) => ({
        ...d,
        _id: String(d._id),
        doubtId: d.doubtId || `DBT-${String(d._id).slice(-6).toUpperCase()}`,
        status: normalizeDisplayStatus(d.status),
      })),
      overallCounts,
      courseSummaries,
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
      message: err instanceof Error ? err.message : 'Failed to fetch doubts.',
    });
  }
}

export async function replyToDoubtAsAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ success: false, message: 'Reply message is required.' });
      return;
    }

    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      res.status(404).json({ success: false, message: 'Doubt not found.' });
      return;
    }

    doubt.replies.push({
      authorType: 'admin',
      authorId: req.admin?._id as any,
      authorName: req.admin?.fullName || 'Administrator',
      message,
      createdAt: new Date(),
    });
    if (['Open', 'Pending', 'In Progress'].includes(doubt.status)) {
      doubt.status = 'Answered';
    }
    await doubt.save();

    res.json({
      success: true,
      message: 'Admin reply posted.',
      data: {
        ...doubt.toObject(),
        status: normalizeDisplayStatus(doubt.status),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to post admin reply.',
    });
  }
}

export async function updateDoubtStatusAsAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const rawStatus = typeof req.body.status === 'string' ? req.body.status.trim() : '';
    if (!(DOUBT_STATUSES as readonly string[]).includes(rawStatus)) {
      res.status(400).json({
        success: false,
        message: 'Status must be Pending, In Progress, Answered, or Resolved.',
      });
      return;
    }

    const normalized = rawStatus === 'Open' ? 'Pending' : rawStatus;
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      res.status(404).json({ success: false, message: 'Doubt not found.' });
      return;
    }

    doubt.status = normalized as any;
    await doubt.save();

    res.json({
      success: true,
      message: `Doubt marked as ${normalized}.`,
      data: {
        ...doubt.toObject(),
        status: normalizeDisplayStatus(doubt.status),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update doubt status.',
    });
  }
}
