import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';

export async function listEnrollments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';
    const completionStatus =
      typeof req.query.completionStatus === 'string' ? req.query.completionStatus : '';

    const filter: Record<string, unknown> = { delete_status: 0 };
    if (courseId) filter.course = courseId;
    if (
      completionStatus &&
      ['Not Started', 'In Progress', 'Completed'].includes(completionStatus)
    ) {
      filter.completionStatus = completionStatus;
    }

    const enrollments = await CourseEnrollment.find(filter)
      .populate('student', 'studentId fullName email phone learningMode')
      .populate('course', 'courseId courseName category startDate endDate')
      .populate('trainer', 'staffId fullName handlingSubject')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({ success: true, data: enrollments });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch course progress records.',
    });
  }
}

/**
 * Updates student course progress and completion status explicitly by admin action.
 * Never auto-completes simply because a course endDate has passed.
 */
export async function updateEnrollmentProgress(req: AuthRequest, res: Response): Promise<void> {
  try {
    const enrollment = await CourseEnrollment.findById(req.params.id);
    if (!enrollment) {
      res.status(404).json({ success: false, message: 'Enrollment record not found.' });
      return;
    }

    const progress =
      req.body.progressPercentage !== undefined
        ? Number(req.body.progressPercentage)
        : enrollment.progressPercentage;

    if (Number.isNaN(progress) || progress < 0 || progress > 100) {
      res.status(400).json({
        success: false,
        message: 'Progress percentage must be between 0 and 100.',
      });
      return;
    }

    const status = req.body.completionStatus;
    if (status && !['Not Started', 'In Progress', 'Completed'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid completion status.' });
      return;
    }

    enrollment.progressPercentage = progress;
    if (status) {
      enrollment.completionStatus = status;
      if (status === 'Completed') {
        enrollment.completionDate = req.body.completionDate
          ? new Date(req.body.completionDate)
          : enrollment.completionDate || new Date();
      } else {
        enrollment.completionDate = null;
      }
    }

    await enrollment.save();

    const populated = await CourseEnrollment.findById(enrollment._id)
      .populate('student', 'studentId fullName email phone learningMode')
      .populate('course', 'courseId courseName category startDate endDate')
      .populate('trainer', 'staffId fullName handlingSubject')
      .lean();

    res.json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update course progress.',
    });
  }
}
