import type { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import {
  CONTENT_REQUEST_STATUSES,
  CourseContentRequest,
} from '../models/CourseContentRequest.ts';
import { isValidCourseVideoUrl, normalizeCourseVideo } from '../utils/youtube.ts';
import { normalizeAndValidateModules } from './courseController.ts';

function countModulesAndTopics(modules: unknown): { moduleCount: number; topicCount: number } {
  if (!Array.isArray(modules)) return { moduleCount: 0, topicCount: 0 };
  const moduleCount = modules.length;
  const topicCount = modules.reduce(
    (sum: number, m: any) => sum + (Array.isArray(m?.topics) ? m.topics.length : 0),
    0
  );
  return { moduleCount, topicCount };
}

export async function listContentRequestsAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'Pending';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));

    const filter: Record<string, unknown> = {};
    if (status && status !== 'All' && (CONTENT_REQUEST_STATUSES as readonly string[]).includes(status)) {
      filter.status = status;
    }
    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.course = new mongoose.Types.ObjectId(courseId);
    }

    const [total, requests, pendingCount, approvedCount, rejectedCount] = await Promise.all([
      CourseContentRequest.countDocuments(filter),
      CourseContentRequest.find(filter)
        .populate('course', 'courseId courseName category track level status isPublished videoUrl modules')
        .populate('staff', 'staffId fullName email handlingSubject')
        .populate('reviewedBy', 'adminId fullName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CourseContentRequest.countDocuments({ status: 'Pending' }),
      CourseContentRequest.countDocuments({ status: 'Approved' }),
      CourseContentRequest.countDocuments({ status: 'Rejected' }),
    ]);

    const data = requests.map((r: any) => {
      const currentCounts = countModulesAndTopics(r.course?.modules);
      const proposedCounts = countModulesAndTopics(r.proposedModules);
      return {
        _id: String(r._id),
        requestId: r.requestId,
        status: r.status,
        changeSummary: r.changeSummary || '',
        adminNote: r.adminNote || '',
        proposedVideoUrl: r.proposedVideoUrl || '',
        proposedModules: Array.isArray(r.proposedModules) ? r.proposedModules : [],
        proposedModuleCount: proposedCounts.moduleCount,
        proposedTopicCount: proposedCounts.topicCount,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        reviewedAt: r.reviewedAt || null,
        reviewedBy: r.reviewedBy
          ? {
              _id: String(r.reviewedBy._id),
              adminId: r.reviewedBy.adminId,
              fullName: r.reviewedBy.fullName,
            }
          : null,
        staff: r.staff
          ? {
              _id: String(r.staff._id),
              staffId: r.staff.staffId,
              fullName: r.staff.fullName,
              email: r.staff.email || '',
              handlingSubject: r.staff.handlingSubject || '',
            }
          : null,
        course: r.course
          ? {
              _id: String(r.course._id),
              courseId: r.course.courseId,
              courseName: r.course.courseName,
              category: r.course.category,
              track: r.course.track,
              level: r.course.level,
              status: r.course.status,
              isPublished: Boolean(r.course.isPublished),
              currentVideoUrl: r.course.videoUrl || '',
              currentModuleCount: currentCounts.moduleCount,
              currentTopicCount: currentCounts.topicCount,
            }
          : null,
      };
    });

    res.json({
      success: true,
      data,
      counts: {
        Pending: pendingCount,
        Approved: approvedCount,
        Rejected: rejectedCount,
        All: pendingCount + approvedCount + rejectedCount,
      },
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
      message: err instanceof Error ? err.message : 'Failed to load content change requests.',
    });
  }
}

export async function approveContentRequestAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid request ID.' });
      return;
    }

    const requestDoc = await CourseContentRequest.findById(req.params.id);
    if (!requestDoc) {
      res.status(404).json({ success: false, message: 'Content request not found.' });
      return;
    }

    if (requestDoc.status !== 'Pending') {
      res.status(400).json({
        success: false,
        message: `This request has already been ${requestDoc.status.toLowerCase()}.`,
      });
      return;
    }

    const course = await Course.findOne({ _id: requestDoc.course, delete_status: 0 });
    if (!course) {
      res.status(404).json({ success: false, message: 'Target course no longer exists.' });
      return;
    }

    if (requestDoc.proposedVideoUrl) {
      if (!isValidCourseVideoUrl(requestDoc.proposedVideoUrl)) {
        res.status(400).json({
          success: false,
          message: 'Proposed course video URL is not a valid YouTube link.',
        });
        return;
      }
      const { videoUrl, videoId } = normalizeCourseVideo(requestDoc.proposedVideoUrl);
      course.videoUrl = videoUrl;
      course.videoId = videoId;
    }

    const moduleCheck = normalizeAndValidateModules(requestDoc.proposedModules);
    if (!moduleCheck.ok) {
      res.status(400).json({ success: false, message: moduleCheck.error });
      return;
    }

    const nextModules = moduleCheck.modules ?? [];
    if (course.isPublished && nextModules.length < 1) {
      res.status(400).json({
        success: false,
        message: 'Published courses must retain at least 1 module.',
      });
      return;
    }

    course.set('modules', nextModules);
    await course.save();

    const adminNote =
      typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 1000) : '';

    requestDoc.status = 'Approved';
    requestDoc.adminNote = adminNote;
    requestDoc.reviewedBy = (req.admin?._id as any) ?? null;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    res.json({
      success: true,
      message: `Content alterations (${requestDoc.requestId}) approved and applied to ${course.courseName}.`,
      data: {
        _id: String(requestDoc._id),
        requestId: requestDoc.requestId,
        status: requestDoc.status,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to approve content request.',
    });
  }
}

export async function rejectContentRequestAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid request ID.' });
      return;
    }

    const requestDoc = await CourseContentRequest.findById(req.params.id);
    if (!requestDoc) {
      res.status(404).json({ success: false, message: 'Content request not found.' });
      return;
    }

    if (requestDoc.status !== 'Pending') {
      res.status(400).json({
        success: false,
        message: `This request has already been ${requestDoc.status.toLowerCase()}.`,
      });
      return;
    }

    const adminNote =
      typeof req.body?.adminNote === 'string'
        ? req.body.adminNote.trim().slice(0, 1000)
        : typeof req.body?.reason === 'string'
          ? req.body.reason.trim().slice(0, 1000)
          : '';

    requestDoc.status = 'Rejected';
    requestDoc.adminNote = adminNote;
    requestDoc.reviewedBy = (req.admin?._id as any) ?? null;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    res.json({
      success: true,
      message: `Content request ${requestDoc.requestId} rejected. Live course content remains unchanged.`,
      data: {
        _id: String(requestDoc._id),
        requestId: requestDoc.requestId,
        status: requestDoc.status,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to reject content request.',
    });
  }
}
