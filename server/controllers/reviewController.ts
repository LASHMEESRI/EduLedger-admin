import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { AuthRequest, StudentAuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Review } from '../models/Review.ts';

export async function listReviewsAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'All';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));

    const filter: Record<string, unknown> = {};
    if (['Pending', 'Approved', 'Rejected'].includes(status)) {
      filter.status = status;
    }
    if (courseId === 'platform') {
      filter.course = null;
    } else if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.course = courseId;
    }

    const [total, reviews, allReviewsMeta, activeCourses] = await Promise.all([
      Review.countDocuments(filter),
      Review.find(filter)
        .populate('student', 'studentId fullName email')
        .populate('course', 'courseId courseName slug instructorName')
        .populate('moderatedBy', 'fullName adminId')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.find({})
        .select('course rating status createdAt')
        .lean(),
      Course.find({ delete_status: 0 })
        .populate('trainer', 'fullName staffId')
        .select('courseId courseName category instructorName trainer')
        .sort({ courseId: 1 })
        .lean(),
    ]);

    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let ratingSumAll = 0;

    const summaryMap = new Map<
      string,
      {
        _id: string;
        courseId: string;
        courseName: string;
        instructorName: string;
        total: number;
        ratingSum: number;
        avgRating: number;
        Pending: number;
        Approved: number;
        Rejected: number;
        latestReviewAt: string | null;
      }
    >();

    for (const c of activeCourses as any[]) {
      const cid = String(c._id);
      summaryMap.set(cid, {
        _id: cid,
        courseId: c.courseId,
        courseName: c.courseName,
        instructorName: c.trainer?.fullName || c.instructorName || 'Unassigned',
        total: 0,
        ratingSum: 0,
        avgRating: 0,
        Pending: 0,
        Approved: 0,
        Rejected: 0,
        latestReviewAt: null,
      });
    }

    summaryMap.set('platform', {
      _id: 'platform',
      courseId: 'PLATFORM',
      courseName: 'General Platform Reviews',
      instructorName: 'LearnSphere Platform',
      total: 0,
      ratingSum: 0,
      avgRating: 0,
      Pending: 0,
      Approved: 0,
      Rejected: 0,
      latestReviewAt: null,
    });

    for (const r of allReviewsMeta as any[]) {
      const rating = Number(r.rating) || 0;
      ratingSumAll += rating;
      if (r.status === 'Pending') pendingCount += 1;
      else if (r.status === 'Approved') approvedCount += 1;
      else if (r.status === 'Rejected') rejectedCount += 1;

      const key = r.course ? String(r.course) : 'platform';
      const entry = summaryMap.get(key);
      if (entry) {
        entry.total += 1;
        entry.ratingSum += rating;
        if (r.status === 'Pending' || r.status === 'Approved' || r.status === 'Rejected') {
          entry[r.status as 'Pending' | 'Approved' | 'Rejected'] += 1;
        }
        const ts = r.createdAt ? new Date(r.createdAt).toISOString() : null;
        if (ts && (!entry.latestReviewAt || ts > entry.latestReviewAt)) {
          entry.latestReviewAt = ts;
        }
      }
    }

    const courseSummaries = Array.from(summaryMap.values())
      .map(({ ratingSum, ...rest }) => ({
        ...rest,
        avgRating: rest.total > 0 ? Number((ratingSum / rest.total).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.Pending - a.Pending || b.total - a.total || a.courseId.localeCompare(b.courseId));

    const totalAll = allReviewsMeta.length;

    res.json({
      success: true,
      data: reviews.map((r: any) => ({ ...r, _id: String(r._id) })),
      counts: {
        All: totalAll,
        Pending: pendingCount,
        Approved: approvedCount,
        Rejected: rejectedCount,
      },
      overallStats: {
        total: totalAll,
        avgRating: totalAll > 0 ? Number((ratingSumAll / totalAll).toFixed(1)) : 0,
        Pending: pendingCount,
        Approved: approvedCount,
        Rejected: rejectedCount,
      },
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
      message: err instanceof Error ? err.message : 'Failed to load reviews.',
    });
  }
}

export async function approveReviewAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      res.status(404).json({ success: false, message: 'Review not found.' });
      return;
    }

    review.status = 'Approved';
    review.moderatedBy = (req.admin?._id as any) ?? null;
    review.moderatedAt = new Date();
    review.rejectionReason = '';
    await review.save();

    res.json({
      success: true,
      message: 'Review approved and visible publicly on LearnSphere.',
      data: review.toObject(),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to approve review.',
    });
  }
}

export async function rejectReviewAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const reason =
      typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    const review = await Review.findById(req.params.id);
    if (!review) {
      res.status(404).json({ success: false, message: 'Review not found.' });
      return;
    }

    review.status = 'Rejected';
    review.moderatedBy = (req.admin?._id as any) ?? null;
    review.moderatedAt = new Date();
    review.rejectionReason = reason;
    await review.save();

    res.json({
      success: true,
      message: 'Review rejected and hidden from public display.',
      data: review.toObject(),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to reject review.',
    });
  }
}

export async function deleteReviewAdmin(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const deleted = await Review.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, message: 'Review not found.' });
      return;
    }
    res.json({
      success: true,
      message: 'Review deleted permanently.',
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to delete review.',
    });
  }
}

/**
 * Public GET /api/public/reviews — returns ONLY Approved reviews.
 */
export async function listPublicApprovedReviews(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const courseParam =
      typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const filter: Record<string, unknown> = { status: 'Approved' };

    if (courseParam) {
      if (mongoose.Types.ObjectId.isValid(courseParam)) {
        filter.course = courseParam;
      } else {
        const courseDoc = await Course.findOne({
          $or: [{ slug: courseParam.toLowerCase() }, { courseId: courseParam }],
          delete_status: 0,
        })
          .select('_id')
          .lean();
        if (!courseDoc) {
          res.json({ success: true, data: [] });
          return;
        }
        filter.course = (courseDoc as any)._id;
      }
    }

    const reviews = await Review.find(filter)
      .populate('student', 'studentId fullName')
      .populate('course', 'courseId courseName slug')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      data: reviews.map((r: any) => ({
        _id: String(r._id),
        rating: r.rating,
        headline: r.headline,
        comment: r.comment,
        createdAt: r.createdAt,
        studentName: r.student?.fullName || 'LearnSphere Learner',
        course: r.course
          ? {
              _id: String(r.course._id),
              courseId: r.course.courseId,
              courseName: r.course.courseName,
              slug: r.course.slug,
            }
          : null,
      })),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch approved reviews.',
    });
  }
}

/**
 * Public Student POST /api/public/reviews — creates a Pending review awaiting Admin moderation.
 */
export async function submitPublicReview(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const rating = Number(req.body.rating);
    const headline =
      typeof req.body.headline === 'string' ? req.body.headline.trim() : '';
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
    const rawCourseId =
      typeof req.body.courseId === 'string' ? req.body.courseId.trim() : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5.',
      });
      return;
    }
    if (headline.length < 3) {
      res.status(400).json({
        success: false,
        message: 'Review headline must be at least 3 characters.',
      });
      return;
    }
    if (comment.length < 10) {
      res.status(400).json({
        success: false,
        message: 'Review comment must be at least 10 characters.',
      });
      return;
    }

    let courseObjectId: mongoose.Types.ObjectId | null = null;
    if (rawCourseId) {
      const orCriteria: Record<string, unknown>[] = [
        { slug: rawCourseId.toLowerCase() },
        { courseId: rawCourseId },
      ];
      if (mongoose.Types.ObjectId.isValid(rawCourseId)) {
        orCriteria.push({ _id: rawCourseId });
      }
      const course = await Course.findOne({ delete_status: 0, $or: orCriteria })
        .select('_id')
        .lean();
      if (!course) {
        res.status(404).json({ success: false, message: 'Course not found.' });
        return;
      }
      const enrolled = await CourseEnrollment.exists({
        student: req.student!._id,
        course: (course as any)._id,
        delete_status: 0,
      });
      if (!enrolled) {
        res.status(403).json({
          success: false,
          message: 'You can only review courses you are enrolled in.',
        });
        return;
      }
      courseObjectId = (course as any)._id;
    }

    const review = await Review.create({
      student: req.student!._id,
      course: courseObjectId,
      rating,
      headline,
      comment,
      status: 'Pending',
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your review has been submitted and is pending administrator approval.',
      data: {
        _id: String(review._id),
        rating: review.rating,
        headline: review.headline,
        comment: review.comment,
        status: review.status,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to submit review.',
    });
  }
}
