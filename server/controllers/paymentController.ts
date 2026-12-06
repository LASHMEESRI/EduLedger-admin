import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Student } from '../models/Student.ts';
import { withOptionalTransaction } from '../utils/dbTransaction.ts';
import { generateNextId } from '../utils/idGenerator.ts';

export async function getFeeOverview(req: AuthRequest, res: Response): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const courseIdFilter = typeof req.query.courseId === 'string' ? req.query.courseId : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const [courses, enrollments, payments] = await Promise.all([
      Course.find({ delete_status: 0 })
        .populate('trainer', 'fullName staffId')
        .sort({ courseId: 1 })
        .lean(),
      CourseEnrollment.find({ delete_status: 0 })
        .populate('student', 'studentId fullName email phone learningMode')
        .populate('course', 'courseId courseName category price')
        .lean(),
      Payment.find({})
        .populate('student', 'studentId fullName email phone')
        .populate('course', 'courseId courseName')
        .sort({ paymentDate: -1, createdAt: -1 })
        .lean(),
    ]);

    const paidByPair = new Map<string, number>();
    for (const p of payments as any[]) {
      const sid = p.student?._id ? String(p.student._id) : String(p.student);
      const cid = p.course?._id ? String(p.course._id) : String(p.course);
      const key = `${sid}_${cid}`;
      paidByPair.set(key, (paidByPair.get(key) ?? 0) + (Number(p.amountPaid) || 0));
    }

    let studentLedgers = (enrollments as any[]).map((e) => {
      const sid = e.student?._id ? String(e.student._id) : String(e.student);
      const cid = e.course?._id ? String(e.course._id) : String(e.course);
      const totalCourseFee =
        e.totalCourseFee > 0 ? Number(e.totalCourseFee) : Number(e.course?.price || 0);
      const totalPaid = paidByPair.get(`${sid}_${cid}`) ?? 0;
      const balanceAmount = Math.max(0, totalCourseFee - totalPaid);

      let paymentStatus: 'Paid' | 'Partially Paid' | 'Pending' = 'Pending';
      if (totalCourseFee > 0 && balanceAmount === 0) paymentStatus = 'Paid';
      else if (totalPaid > 0 && balanceAmount > 0) paymentStatus = 'Partially Paid';
      else if (totalCourseFee === 0 && totalPaid > 0) paymentStatus = 'Paid';

      return {
        enrollmentId: String(e._id),
        student: e.student,
        course: e.course,
        totalCourseFee,
        totalPaid,
        balanceAmount,
        paymentStatus,
      };
    });

    const courseStructures = (courses as any[]).map((c) => {
      const cid = String(c._id);
      const courseLedgers = studentLedgers.filter((l) => String(l.course?._id) === cid);
      const totalExpected = courseLedgers.reduce((sum, l) => sum + l.totalCourseFee, 0);
      const totalCollected = courseLedgers.reduce((sum, l) => sum + l.totalPaid, 0);
      const totalPending = courseLedgers.reduce((sum, l) => sum + l.balanceAmount, 0);

      return {
        _id: cid,
        courseId: c.courseId,
        courseName: c.courseName,
        category: c.category,
        price: Number(c.price) || 0,
        trainerName: c.trainer?.fullName ?? 'Unassigned',
        enrolledCount: courseLedgers.length,
        totalExpected,
        totalCollected,
        totalPending,
      };
    });

    if (courseIdFilter) {
      studentLedgers = studentLedgers.filter((l) => String(l.course?._id) === courseIdFilter);
    }
    if (statusFilter && ['Paid', 'Partially Paid', 'Pending'].includes(statusFilter)) {
      studentLedgers = studentLedgers.filter((l) => l.paymentStatus === statusFilter);
    }
    if (search) {
      studentLedgers = studentLedgers.filter((l) => {
        const name = (l.student?.fullName || '').toLowerCase();
        const sid = (l.student?.studentId || '').toLowerCase();
        const cname = (l.course?.courseName || '').toLowerCase();
        return name.includes(search) || sid.includes(search) || cname.includes(search);
      });
    }

    const totalLedgers = studentLedgers.length;
    const paginatedLedgers =
      limit > 0
        ? studentLedgers.slice(
            (Math.min(page, Math.max(1, Math.ceil(totalLedgers / limit))) - 1) * limit,
            Math.min(page, Math.max(1, Math.ceil(totalLedgers / limit))) * limit
          )
        : studentLedgers;

    res.json({
      success: true,
      data: {
        courseStructures,
        studentLedgers: paginatedLedgers,
        paymentHistory: payments,
        pagination: {
          page,
          limit: limit > 0 ? limit : Math.max(totalLedgers, 1),
          total: totalLedgers,
          totalPages: limit > 0 ? Math.max(1, Math.ceil(totalLedgers / limit)) : 1,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load fee structure overview.',
    });
  }
}

export async function recordPayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const studentId = typeof req.body.studentId === 'string' ? req.body.studentId : '';
    const courseId = typeof req.body.courseId === 'string' ? req.body.courseId : '';
    const amountPaid = Number(req.body.amountPaid);
    const paymentMethod = req.body.paymentMethod;
    const transactionReference =
      typeof req.body.transactionReference === 'string' ? req.body.transactionReference.trim() : '';
    const notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : '';
    const paymentDate = req.body.paymentDate ? new Date(req.body.paymentDate) : new Date();

    if (!studentId || !courseId) {
      res.status(400).json({ success: false, message: 'Student and course are required.' });
      return;
    }
    if (Number.isNaN(amountPaid) || amountPaid <= 0) {
      res.status(400).json({ success: false, message: 'Amount paid must be greater than zero.' });
      return;
    }
    if (!['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'].includes(paymentMethod)) {
      res.status(400).json({ success: false, message: 'Invalid payment method.' });
      return;
    }

    const payment = await withOptionalTransaction(async (session) => {
      const [student, course, enrollment] = await Promise.all([
        Student.findById(studentId).session(session),
        Course.findById(courseId).session(session),
        CourseEnrollment.findOne({ student: studentId, course: courseId }).session(session),
      ]);

      if (!student || !course) {
        throw new Error('NOT_FOUND:Student or course not found.');
      }

      const totalCourseFee =
        enrollment && enrollment.totalCourseFee > 0
          ? Number(enrollment.totalCourseFee)
          : Number(course.price) || 0;

      const existingPayments = await Payment.find({ student: student._id, course: course._id })
        .session(session)
        .lean();
      const previouslyPaid = existingPayments.reduce(
        (sum, p) => sum + (Number((p as any).amountPaid) || 0),
        0
      );

      const cumulativePaid = previouslyPaid + amountPaid;
      if (totalCourseFee > 0 && cumulativePaid > totalCourseFee) {
        throw new Error(
          `OVERPAYMENT:Payment exceeds remaining balance of ₹${Math.max(0, totalCourseFee - previouslyPaid)}.`
        );
      }

      const balanceAmount = Math.max(0, totalCourseFee - cumulativePaid);
      const paymentStatus: 'Paid' | 'Partially Paid' | 'Pending' =
        balanceAmount === 0 ? 'Paid' : cumulativePaid > 0 ? 'Partially Paid' : 'Pending';

      const paymentId = await generateNextId(Payment, 'paymentId', 'PAY-', 1, 4, session);
      const payload = {
        paymentId,
        student: student._id,
        course: course._id,
        totalCourseFee,
        amountPaid,
        balanceAmount,
        paymentDate: Number.isNaN(paymentDate.getTime()) ? new Date() : paymentDate,
        paymentMethod,
        paymentStatus,
        transactionReference,
        notes,
        recordedBy: req.admin?._id ?? null,
      };

      return session
        ? (await Payment.create([payload], { session }))[0]
        : await Payment.create(payload);
    });

    res.status(201).json({
      success: true,
      message: `Payment ${payment.paymentId} recorded successfully.`,
      data: payment,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to record payment.';
    if (msg.startsWith('NOT_FOUND:')) {
      res.status(404).json({ success: false, message: msg.replace('NOT_FOUND:', '') });
      return;
    }
    if (msg.startsWith('OVERPAYMENT:')) {
      res.status(400).json({ success: false, message: msg.replace('OVERPAYMENT:', '') });
      return;
    }
    res.status(500).json({ success: false, message: msg });
  }
}
