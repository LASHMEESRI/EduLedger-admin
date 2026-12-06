import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Staff } from '../models/Staff.ts';
import { generateNextId } from '../utils/idGenerator.ts';

export async function listCourses(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deletedParam = req.query.deleted === '1' ? 1 : 0;
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const reassignmentOnly = req.query.reassignmentRequired === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const filter: Record<string, unknown> = { delete_status: deletedParam };
    if (category && ['Non-Technical', 'Technical'].includes(category)) {
      filter.category = category;
    }
    if (status && ['Upcoming', 'Ongoing', 'Completed'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ courseId: regex }, { courseName: regex }, { description: regex }];
    }

    const [courses, enrollments, payments] = await Promise.all([
      Course.find(filter)
        .populate('trainer', 'staffId fullName handlingSubject employmentStatus delete_status resignedAt')
        .sort({ courseId: 1 })
        .lean(),
      CourseEnrollment.find({ delete_status: 0 }).lean(),
      Payment.find({}).lean(),
    ]);

    const enrollmentStats = new Map<
      string,
      { total: number; completed: number; inProgress: number; notStarted: number }
    >();

    for (const e of enrollments as any[]) {
      const cid = String(e.course);
      const current = enrollmentStats.get(cid) ?? {
        total: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
      };
      current.total += 1;
      if (e.completionStatus === 'Completed') current.completed += 1;
      else if (e.completionStatus === 'In Progress') current.inProgress += 1;
      else current.notStarted += 1;
      enrollmentStats.set(cid, current);
    }

    const collectedByCourse = new Map<string, number>();
    for (const p of payments as any[]) {
      const cid = String(p.course);
      collectedByCourse.set(cid, (collectedByCourse.get(cid) ?? 0) + (Number(p.amountPaid) || 0));
    }

    let enriched = courses.map((c: any) => {
      const cid = String(c._id);
      const stats = enrollmentStats.get(cid) ?? {
        total: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
      };
      const totalCollected = collectedByCourse.get(cid) ?? 0;
      const expectedTotal = stats.total * (Number(c.price) || 0);
      const trainerIsResigned = Boolean(
        c.trainer && (c.trainer.delete_status === 1 || c.trainer.employmentStatus === 'Resigned')
      );
      const needsTrainerReassignment = Boolean(c.reassignmentRequired || trainerIsResigned);

      return {
        ...c,
        _id: cid,
        needsTrainerReassignment,
        enrolledCount: stats.total,
        completionStats: stats,
        feeSummary: {
          expectedTotal,
          totalCollected,
          pendingTotal: Math.max(0, expectedTotal - totalCollected),
        },
      };
    });

    if (reassignmentOnly) {
      enriched = enriched.filter((c) => c.needsTrainerReassignment);
    }

    const total = enriched.length;
    const effectiveLimit = limit > 0 ? limit : Math.max(total, 1);
    const totalPages = limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1;
    const safePage = Math.min(page, totalPages);
    const paginated =
      limit > 0 ? enriched.slice((safePage - 1) * limit, safePage * limit) : enriched;

    res.json({
      success: true,
      data: paginated,
      pagination: {
        page: safePage,
        limit: effectiveLimit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch courses.',
    });
  }
}

export async function getCourseById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findById(req.params.id)
      .populate('trainer', 'staffId fullName handlingSubject email phone employmentStatus delete_status')
      .lean();

    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    const enrollments = await CourseEnrollment.find({
      course: (course as any)._id,
      delete_status: 0,
    })
      .populate('student', 'studentId fullName email phone learningMode registrationDate')
      .lean();

    const trainerObj = (course as any).trainer;
    const needsTrainerReassignment = Boolean(
      (course as any).reassignmentRequired ||
        (trainerObj && (trainerObj.delete_status === 1 || trainerObj.employmentStatus === 'Resigned'))
    );

    res.json({
      success: true,
      data: {
        ...course,
        _id: String((course as any)._id),
        needsTrainerReassignment,
        enrollments,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch course details.',
    });
  }
}

export async function createCourse(req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseName = typeof req.body.courseName === 'string' ? req.body.courseName.trim() : '';
    const category = req.body.category;
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const price = req.body.price !== undefined ? Number(req.body.price) : 0;
    const duration = typeof req.body.duration === 'string' ? req.body.duration.trim() : '';
    const status = ['Upcoming', 'Ongoing', 'Completed'].includes(req.body.status)
      ? req.body.status
      : 'Upcoming';
    const startDate = req.body.startDate ? new Date(req.body.startDate) : null;
    const endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    const trainerId = req.body.trainer || null;

    if (!courseName) {
      res.status(400).json({ success: false, message: 'Course name is required.' });
      return;
    }
    if (!['Non-Technical', 'Technical'].includes(category)) {
      res.status(400).json({ success: false, message: 'Category must be Non-Technical or Technical.' });
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      res.status(400).json({ success: false, message: 'Course price must be a non-negative INR amount.' });
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      res.status(400).json({ success: false, message: 'End date cannot precede start date.' });
      return;
    }

    if (trainerId) {
      const trainer = await Staff.findOne({
        _id: trainerId,
        delete_status: 0,
        employmentStatus: { $ne: 'Resigned' },
      });
      if (!trainer) {
        res.status(400).json({
          success: false,
          message: 'Cannot assign a resigned or archived employee as course trainer.',
        });
        return;
      }
    }

    const courseId = await generateNextId(Course, 'courseId', 'CRS-', 101, 3);
    const created = await Course.create({
      courseId,
      courseName,
      category,
      description,
      price,
      duration,
      status,
      startDate,
      endDate,
      trainer: trainerId,
      reassignmentRequired: false,
      delete_status: 0,
    });

    const populated = await Course.findById(created._id).populate(
      'trainer',
      'staffId fullName handlingSubject employmentStatus delete_status'
    );

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to create course.',
    });
  }
}

export async function updateCourse(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    if (typeof req.body.courseName === 'string' && req.body.courseName.trim()) {
      course.courseName = req.body.courseName.trim();
    }
    if (req.body.category && ['Non-Technical', 'Technical'].includes(req.body.category)) {
      course.category = req.body.category;
    }
    if (typeof req.body.description === 'string') {
      course.description = req.body.description.trim();
    }
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (Number.isNaN(price) || price < 0) {
        res.status(400).json({ success: false, message: 'Price must be non-negative.' });
        return;
      }
      course.price = price;
      if (req.body.syncEnrollments) {
        await CourseEnrollment.updateMany(
          { course: course._id, delete_status: 0 },
          { totalCourseFee: price }
        );
      }
    }
    if (typeof req.body.duration === 'string') {
      course.duration = req.body.duration.trim();
    }
    if (req.body.status && ['Upcoming', 'Ongoing', 'Completed'].includes(req.body.status)) {
      course.status = req.body.status;
    }
    if (req.body.startDate !== undefined) {
      course.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
    }
    if (req.body.endDate !== undefined) {
      course.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    }
    if (course.startDate && course.endDate && course.endDate < course.startDate) {
      res.status(400).json({ success: false, message: 'End date cannot precede start date.' });
      return;
    }
    if (req.body.trainer !== undefined) {
      if (req.body.trainer) {
        const trainer = await Staff.findOne({
          _id: req.body.trainer,
          delete_status: 0,
          employmentStatus: { $ne: 'Resigned' },
        });
        if (!trainer) {
          res.status(400).json({
            success: false,
            message: 'Cannot assign a resigned employee as course trainer.',
          });
          return;
        }
        course.trainer = trainer._id;
        course.reassignmentRequired = false;
      } else {
        course.trainer = null;
        course.reassignmentRequired = false;
      }
    }

    await course.save();

    if (req.body.trainer !== undefined) {
      await CourseEnrollment.updateMany(
        { course: course._id, delete_status: 0 },
        { trainer: course.trainer }
      );
    }

    const populated = await Course.findById(course._id).populate(
      'trainer',
      'staffId fullName handlingSubject employmentStatus delete_status'
    );
    res.json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update course.',
    });
  }
}

export async function assignTrainer(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    const trainerId = req.body.trainerId || null;
    if (trainerId) {
      const trainer = await Staff.findOne({
        _id: trainerId,
        delete_status: 0,
        employmentStatus: { $ne: 'Resigned' },
      });
      if (!trainer) {
        res.status(400).json({
          success: false,
          message: 'Cannot assign a resigned or archived staff member. Select an active trainer.',
        });
        return;
      }
      course.trainer = trainer._id;
      course.reassignmentRequired = false;
    } else {
      course.trainer = null;
      course.reassignmentRequired = false;
    }

    await course.save();
    await CourseEnrollment.updateMany(
      { course: course._id, delete_status: 0 },
      { trainer: course.trainer }
    );

    const populated = await Course.findById(course._id).populate(
      'trainer',
      'staffId fullName handlingSubject employmentStatus delete_status'
    );
    res.json({
      success: true,
      message: trainerId
        ? 'Trainer reassigned and active enrollments updated.'
        : 'Trainer unassigned from course.',
      data: populated,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to assign trainer.',
    });
  }
}

export async function softDeleteCourse(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { delete_status: 1 },
      { new: true }
    );
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }
    res.json({ success: true, message: 'Course archived.', data: course });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to archive course.',
    });
  }
}

export async function restoreCourse(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { delete_status: 0 },
      { new: true }
    );
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }
    res.json({ success: true, message: 'Course restored.', data: course });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to restore course.',
    });
  }
}
