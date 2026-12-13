import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';
import { withOptionalTransaction } from '../utils/dbTransaction.ts';
import { generateNextId } from '../utils/idGenerator.ts';

const VALID_PAYMENT_METHODS = ['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'] as const;

function computePaymentSummary(totalFee: number, payments: any[]) {
  const amountPaid = payments.reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);
  const balanceAmount = Math.max(0, totalFee - amountPaid);
  let paymentStatus: 'Paid' | 'Partially Paid' | 'Pending' = 'Pending';
  if (totalFee > 0 && balanceAmount === 0) {
    paymentStatus = 'Paid';
  } else if (amountPaid > 0 && balanceAmount > 0) {
    paymentStatus = 'Partially Paid';
  } else if (totalFee === 0 && amountPaid > 0) {
    paymentStatus = 'Paid';
  }
  return { totalFee, amountPaid, balanceAmount, paymentStatus };
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}

export async function getNextStudentId(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const year = new Date().getFullYear();
    const studentId = await generateNextId(Student, 'studentId', `STU-${year}-`, 1, 4);
    res.json({ success: true, data: { studentId } });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to generate next student ID.',
    });
  }
}

export interface RegisterStudentParams {
  fullName: string;
  email: string;
  phone: string;
  learningMode: 'Online' | 'Offline';
  courseId: string;
  source: 'Public Website' | 'Admin Portal';
  address?: string;
  notes?: string;
  registrationDate?: string;
  enrollmentDate?: string;
  initialPayment?: {
    amountPaid?: number;
    paymentMethod?: string;
    paymentDate?: string;
    transactionReference?: string;
    notes?: string;
  };
  recordedBy?: string | null;
}

export async function registerStudentRecord(params: RegisterStudentParams) {
  return withOptionalTransaction(async (session) => {
    const courseQuery = Course.findOne({ _id: params.courseId, delete_status: 0 });
    if (session) courseQuery.session(session);
    const course = await courseQuery;

    if (!course) {
      throw new Error('Selected course was not found or is inactive.');
    }

    const normalizedEmail = params.email.toLowerCase().trim();
    const trimmedPhone = params.phone.trim();
    const normalizedDigits = normalizePhoneDigits(trimmedPhone);

    // Check if an active Student already exists with this email (One email = ONE Student record)
    const existingByEmailQuery = Student.findOne({
      email: normalizedEmail,
      delete_status: 0,
    });
    if (session) existingByEmailQuery.session(session);
    const existingByEmail = await existingByEmailQuery;

    if (existingByEmail) {
      const enrolledAlreadyQuery = CourseEnrollment.findOne({
        student: existingByEmail._id,
        course: course._id,
        delete_status: 0,
      });
      if (session) enrolledAlreadyQuery.session(session);
      const enrolledAlready = await enrolledAlreadyQuery;

      if (enrolledAlready || String(existingByEmail.course || '') === String(course._id)) {
        throw new Error('A student with this email is already registered for this course.');
      }
    } else if (trimmedPhone) {
      const dupPhoneQuery = Student.findOne({
        course: course._id,
        delete_status: 0,
        $or: [
          { phone: trimmedPhone },
          ...(normalizedDigits && normalizedDigits !== trimmedPhone ? [{ phone: normalizedDigits }] : []),
        ],
      });
      if (session) dupPhoneQuery.session(session);
      const dupPhone = await dupPhoneQuery;
      if (dupPhone) {
        throw new Error('A student with this phone number is already registered for this course.');
      }
    }

    const totalCourseFee = Number(course.price) || 0;
    const initialAmount = Number(params.initialPayment?.amountPaid ?? 0);

    if (Number.isNaN(initialAmount) || initialAmount < 0) {
      throw new Error('Initial payment amount cannot be negative.');
    }
    if (initialAmount > 0 && totalCourseFee > 0 && initialAmount > totalCourseFee) {
      throw new Error(`Initial payment cannot exceed total course fee of ₹${totalCourseFee}.`);
    }

    const paymentMethod = params.initialPayment?.paymentMethod || 'UPI';
    if (initialAmount > 0 && !VALID_PAYMENT_METHODS.includes(paymentMethod as any)) {
      throw new Error('Invalid payment method for initial payment.');
    }

    const regDate = params.registrationDate ? new Date(params.registrationDate) : new Date();
    if (Number.isNaN(regDate.getTime())) {
      throw new Error('Invalid registration date.');
    }

    const enrDate = params.enrollmentDate ? new Date(params.enrollmentDate) : regDate;
    if (Number.isNaN(enrDate.getTime())) {
      throw new Error('Invalid enrollment date.');
    }

    let student = existingByEmail;
    if (student) {
      if (!student.course) {
        student.course = course._id;
        await student.save(session ? { session } : undefined);
      }
    } else {
      const year = new Date().getFullYear();
      const studentId = await generateNextId(Student, 'studentId', `STU-${year}-`, 1, 4, session);

      const studentPayload = {
        studentId,
        fullName: params.fullName.trim(),
        email: normalizedEmail,
        phone: trimmedPhone,
        learningMode: params.learningMode,
        course: course._id,
        source: params.source,
        address: params.address?.trim() || '',
        notes: params.notes?.trim() || '',
        registrationDate: regDate,
        enrollmentDate: enrDate,
        delete_status: 0,
      };

      student = session
        ? (await Student.create([studentPayload], { session }))[0]
        : await Student.create(studentPayload);
    }

    const enrollmentPayload = {
      student: student._id,
      course: course._id,
      trainer: course.trainer ?? null,
      enrolledAt: enrDate,
      startDate: course.startDate ?? null,
      endDate: course.endDate ?? null,
      progressPercentage: 0,
      completionStatus: 'Not Started' as const,
      totalCourseFee,
      delete_status: 0,
    };

    const enrollment = session
      ? (await CourseEnrollment.create([enrollmentPayload], { session }))[0]
      : await CourseEnrollment.create(enrollmentPayload);

    let payment = null;
    if (initialAmount > 0) {
      const paymentId = await generateNextId(Payment, 'paymentId', 'PAY-', 1, 4, session);
      const balanceAmount = Math.max(0, totalCourseFee - initialAmount);
      const paymentStatus: 'Paid' | 'Partially Paid' | 'Pending' =
        balanceAmount === 0 ? 'Paid' : 'Partially Paid';

      const payDate = params.initialPayment?.paymentDate
        ? new Date(params.initialPayment.paymentDate)
        : enrDate;

      const paymentPayload = {
        paymentId,
        student: student._id,
        course: course._id,
        totalCourseFee,
        amountPaid: initialAmount,
        balanceAmount,
        paymentDate: Number.isNaN(payDate.getTime()) ? new Date() : payDate,
        paymentMethod,
        paymentStatus,
        transactionReference: params.initialPayment?.transactionReference?.trim() || '',
        notes: params.initialPayment?.notes?.trim() || 'Initial fee recorded during registration',
        recordedBy: params.recordedBy ?? null,
      };

      payment = session
        ? (await Payment.create([paymentPayload], { session }))[0]
        : await Payment.create(paymentPayload);
    }

    return { student, enrollment, payment };
  });
}

export async function listStudents(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deletedParam = req.query.deleted === '1' ? 1 : 0;
    const learningMode = typeof req.query.learningMode === 'string' ? req.query.learningMode : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';
    const source = typeof req.query.source === 'string' ? req.query.source : '';
    const paymentFilter = typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const filter: Record<string, unknown> = { delete_status: deletedParam };
    if (learningMode && ['Online', 'Offline'].includes(learningMode)) {
      filter.learningMode = learningMode;
    }
    if (courseId) {
      filter.course = courseId;
    }
    if (source && ['Public Website', 'Admin Portal'].includes(source)) {
      filter.source = source;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { studentId: regex },
        { fullName: regex },
        { email: regex },
        { phone: regex },
      ];
    }

    const students = await Student.find(filter)
      .populate({
        path: 'course',
        select: 'courseId courseName category price startDate endDate trainer',
        populate: { path: 'trainer', select: 'staffId fullName handlingSubject' },
      })
      .sort({ registrationDate: -1, createdAt: -1 })
      .lean();

    const studentIds = students.map((s: any) => s._id);

    const [enrollments, payments, attendance] = await Promise.all([
      CourseEnrollment.find({ student: { $in: studentIds } }).lean(),
      Payment.find({ student: { $in: studentIds } }).lean(),
      StudentAttendance.find({ student: { $in: studentIds } }).lean(),
    ]);

    const enrollmentByStudent = new Map<string, any>();
    for (const e of enrollments as any[]) {
      enrollmentByStudent.set(String(e.student), e);
    }

    const paymentsByStudent = new Map<string, any[]>();
    for (const p of payments as any[]) {
      const sid = String(p.student);
      const list = paymentsByStudent.get(sid) ?? [];
      list.push(p);
      paymentsByStudent.set(sid, list);
    }

    const attByStudent = new Map<string, { present: number; absent: number; total: number }>();
    for (const a of attendance as any[]) {
      const sid = String(a.student);
      const cur = attByStudent.get(sid) ?? { present: 0, absent: 0, total: 0 };
      cur.total += 1;
      if (a.status === 'Present') cur.present += 1;
      else cur.absent += 1;
      attByStudent.set(sid, cur);
    }

    let enriched = students.map((s: any) => {
      const sid = String(s._id);
      const enr = enrollmentByStudent.get(sid);
      const stPayments = paymentsByStudent.get(sid) ?? [];
      const totalFee =
        enr && enr.totalCourseFee > 0
          ? Number(enr.totalCourseFee)
          : Number(s.course?.price || 0);
      const paySummary = computePaymentSummary(totalFee, stPayments);
      const att = attByStudent.get(sid) ?? { present: 0, absent: 0, total: 0 };
      const attPct = att.total > 0 ? Math.round((att.present / att.total) * 100) : 0;

      return {
        ...s,
        _id: sid,
        enrollment: enr
          ? {
              _id: String(enr._id),
              enrolledAt: enr.enrolledAt,
              progressPercentage: enr.progressPercentage,
              completionStatus: enr.completionStatus,
              completionDate: enr.completionDate,
            }
          : null,
        paymentSummary: paySummary,
        attendanceSummary: {
          ...att,
          percentage: attPct,
        },
      };
    });

    if (paymentFilter && ['Paid', 'Partially Paid', 'Pending'].includes(paymentFilter)) {
      enriched = enriched.filter((s) => s.paymentSummary.paymentStatus === paymentFilter);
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
      message: err instanceof Error ? err.message : 'Failed to fetch students.',
    });
  }
}

export async function getStudentById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const student = await Student.findById(req.params.id)
      .populate({
        path: 'course',
        populate: { path: 'trainer', select: 'staffId fullName handlingSubject email phone' },
      })
      .lean();

    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found.' });
      return;
    }

    const [enrollment, payments, attendance] = await Promise.all([
      CourseEnrollment.findOne({ student: (student as any)._id }).lean(),
      Payment.find({ student: (student as any)._id }).sort({ paymentDate: -1 }).lean(),
      StudentAttendance.find({ student: (student as any)._id }).sort({ date: -1 }).lean(),
    ]);

    const totalFee =
      enrollment && (enrollment as any).totalCourseFee > 0
        ? Number((enrollment as any).totalCourseFee)
        : Number((student as any).course?.price || 0);
    const paymentSummary = computePaymentSummary(totalFee, payments);

    const totalAtt = attendance.length;
    const presentAtt = attendance.filter((a: any) => a.status === 'Present').length;

    res.json({
      success: true,
      data: {
        ...student,
        _id: String((student as any)._id),
        enrollment,
        paymentSummary,
        payments,
        attendance,
        attendanceSummary: {
          total: totalAtt,
          present: presentAtt,
          absent: totalAtt - presentAtt,
          percentage: totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch student details.',
    });
  }
}

export async function createStudent(req: AuthRequest, res: Response): Promise<void> {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const learningMode = req.body.learningMode;
    const courseId = typeof req.body.course === 'string' ? req.body.course : '';
    const address = typeof req.body.address === 'string' ? req.body.address : '';
    const notes = typeof req.body.notes === 'string' ? req.body.notes : '';
    const registrationDate =
      typeof req.body.registrationDate === 'string' ? req.body.registrationDate : undefined;
    const enrollmentDate =
      typeof req.body.enrollmentDate === 'string' ? req.body.enrollmentDate : undefined;

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Valid email address is required.' });
      return;
    }
    if (normalizePhoneDigits(phone).length < 7) {
      res.status(400).json({ success: false, message: 'Valid phone number (min 7 digits) is required.' });
      return;
    }
    if (!['Online', 'Offline'].includes(learningMode)) {
      res.status(400).json({ success: false, message: 'Learning mode must be Online or Offline.' });
      return;
    }
    if (!courseId) {
      res.status(400).json({ success: false, message: 'Selected course is required.' });
      return;
    }

    const rawInitialPayment = req.body.initialPayment;
    const initialPayment =
      rawInitialPayment && typeof rawInitialPayment === 'object'
        ? {
            amountPaid: Number(rawInitialPayment.amountPaid ?? 0),
            paymentMethod:
              typeof rawInitialPayment.paymentMethod === 'string'
                ? rawInitialPayment.paymentMethod
                : 'UPI',
            paymentDate:
              typeof rawInitialPayment.paymentDate === 'string'
                ? rawInitialPayment.paymentDate
                : undefined,
            transactionReference:
              typeof rawInitialPayment.transactionReference === 'string'
                ? rawInitialPayment.transactionReference
                : '',
            notes: typeof rawInitialPayment.notes === 'string' ? rawInitialPayment.notes : '',
          }
        : undefined;

    const { student, enrollment, payment } = await registerStudentRecord({
      fullName,
      email,
      phone,
      learningMode,
      courseId,
      source: 'Admin Portal',
      address,
      notes,
      registrationDate,
      enrollmentDate,
      initialPayment,
      recordedBy: req.admin?._id ? String(req.admin._id) : null,
    });

    res.status(201).json({
      success: true,
      message: payment
        ? `Student ${student.studentId} registered with initial payment ${payment.paymentId}.`
        : `Student ${student.studentId} registered and enrolled successfully.`,
      data: {
        ...student.toObject(),
        enrollment,
        payment,
      },
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to register student.',
    });
  }
}

export async function updateStudent(req: AuthRequest, res: Response): Promise<void> {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found.' });
      return;
    }

    const nextFullName =
      typeof req.body.fullName === 'string' ? req.body.fullName.trim() : student.fullName;
    const nextEmail =
      typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : student.email;
    const nextPhone = typeof req.body.phone === 'string' ? req.body.phone.trim() : student.phone;

    if (nextFullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      res.status(400).json({ success: false, message: 'Valid email address is required.' });
      return;
    }
    if (normalizePhoneDigits(nextPhone).length < 7) {
      res.status(400).json({ success: false, message: 'Valid phone number is required.' });
      return;
    }

    const duplicate = await Student.findOne({
      _id: { $ne: student._id },
      course: student.course,
      delete_status: 0,
      $or: [{ email: nextEmail }, { phone: nextPhone }],
    });
    if (duplicate) {
      res.status(400).json({
        success: false,
        message: 'Another active student with this email or phone is already enrolled in this course.',
      });
      return;
    }

    student.fullName = nextFullName;
    student.email = nextEmail;
    student.phone = nextPhone;

    if (req.body.learningMode && ['Online', 'Offline'].includes(req.body.learningMode)) {
      student.learningMode = req.body.learningMode;
    }
    if (typeof req.body.address === 'string') {
      student.address = req.body.address.trim();
    }
    if (typeof req.body.notes === 'string') {
      student.notes = req.body.notes.trim();
    }
    if (typeof req.body.registrationDate === 'string' && req.body.registrationDate) {
      const regDate = new Date(req.body.registrationDate);
      if (!Number.isNaN(regDate.getTime())) {
        student.registrationDate = regDate;
      }
    }
    if (typeof req.body.enrollmentDate === 'string' && req.body.enrollmentDate) {
      const enrDate = new Date(req.body.enrollmentDate);
      if (!Number.isNaN(enrDate.getTime())) {
        student.enrollmentDate = enrDate;
        await CourseEnrollment.updateMany(
          { student: student._id },
          { $set: { enrolledAt: enrDate } }
        );
      }
    }

    await student.save();
    res.json({
      success: true,
      message: `${student.fullName}'s record updated successfully.`,
      data: student,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update student.',
    });
  }
}

export async function softDeleteStudent(req: AuthRequest, res: Response): Promise<void> {
  try {
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { delete_status: 1 },
      { new: true }
    );
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found.' });
      return;
    }
    await CourseEnrollment.updateMany({ student: student._id }, { delete_status: 1 });
    res.json({
      success: true,
      message: 'Student deactivated. Financial and attendance history preserved.',
      data: student,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to deactivate student.',
    });
  }
}

export async function restoreStudent(req: AuthRequest, res: Response): Promise<void> {
  try {
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { delete_status: 0 },
      { new: true }
    );
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found.' });
      return;
    }
    await CourseEnrollment.updateMany({ student: student._id }, { delete_status: 0 });
    res.json({ success: true, message: 'Student restored.', data: student });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to restore student.',
    });
  }
}
