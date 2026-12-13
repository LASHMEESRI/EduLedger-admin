import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Staff } from '../models/Staff.ts';
import { StaffAttendance } from '../models/StaffAttendance.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';

export async function getReportsData(req: AuthRequest, res: Response): Promise<void> {
  try {
    const startDateStr = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDateStr = typeof req.query.endDate === 'string' ? req.query.endDate : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';

    const startDate = startDateStr ? new Date(`${startDateStr}T00:00:00.000Z`) : null;
    const endDate = endDateStr ? new Date(`${endDateStr}T23:59:59.999Z`) : null;

    const studentFilter: Record<string, unknown> = { delete_status: 0 };
    if (courseId) studentFilter.course = courseId;
    if (startDate || endDate) {
      studentFilter.registrationDate = {};
      if (startDate) (studentFilter.registrationDate as any).$gte = startDate;
      if (endDate) (studentFilter.registrationDate as any).$lte = endDate;
    }

    const paymentFilter: Record<string, unknown> = {};
    if (courseId) paymentFilter.course = courseId;
    if (startDate || endDate) {
      paymentFilter.paymentDate = {};
      if (startDate) (paymentFilter.paymentDate as any).$gte = startDate;
      if (endDate) (paymentFilter.paymentDate as any).$lte = endDate;
    }

    const studentAttFilter: Record<string, unknown> = {};
    if (courseId) studentAttFilter.course = courseId;
    if (startDateStr || endDateStr) {
      studentAttFilter.date = {};
      if (startDateStr) (studentAttFilter.date as any).$gte = startDateStr;
      if (endDateStr) (studentAttFilter.date as any).$lte = endDateStr;
    }

    const staffAttFilter: Record<string, unknown> = {};
    if (startDateStr || endDateStr) {
      staffAttFilter.date = {};
      if (startDateStr) (staffAttFilter.date as any).$gte = startDateStr;
      if (endDateStr) (staffAttFilter.date as any).$lte = endDateStr;
    }

    const enrollmentFilter: Record<string, unknown> = { delete_status: 0 };
    if (courseId) enrollmentFilter.course = courseId;

    const [
      students,
      courses,
      staff,
      enrollments,
      payments,
      allPayments,
      studentAttendance,
      staffAttendance,
    ] = await Promise.all([
      Student.find(studentFilter).populate('course', 'courseId courseName category price').sort({ registrationDate: -1 }).lean(),
      Course.find({ delete_status: 0 }).populate('trainer', 'fullName staffId').lean(),
      Staff.find({}).sort({ staffId: 1 }).lean(),
      CourseEnrollment.find(enrollmentFilter)
        .populate('student', 'studentId fullName learningMode email phone')
        .populate('course', 'courseId courseName category price')
        .populate('trainer', 'staffId fullName')
        .lean(),
      Payment.find(paymentFilter)
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .sort({ paymentDate: -1 })
        .lean(),
      Payment.find({}).lean(),
      StudentAttendance.find(studentAttFilter)
        .populate('student', 'studentId fullName learningMode')
        .populate('course', 'courseId courseName')
        .sort({ date: -1 })
        .lean(),
      StaffAttendance.find(staffAttFilter)
        .populate('staff', 'staffId fullName handlingSubject employmentStatus')
        .sort({ date: -1 })
        .lean(),
    ]);

    const paidByPair = new Map<string, number>();
    for (const p of allPayments as any[]) {
      const key = `${String(p.student)}_${String(p.course)}`;
      paidByPair.set(key, (paidByPair.get(key) ?? 0) + (Number(p.amountPaid) || 0));
    }

    const pendingFeeRows = (enrollments as any[])
      .map((e) => {
        const sid = e.student?._id ? String(e.student._id) : String(e.student);
        const cid = e.course?._id ? String(e.course._id) : String(e.course);
        const totalFee = e.totalCourseFee > 0 ? Number(e.totalCourseFee) : Number(e.course?.price || 0);
        const paid = paidByPair.get(`${sid}_${cid}`) ?? 0;
        const balance = Math.max(0, totalFee - paid);
        return {
          studentId: e.student?.studentId ?? '',
          studentName: e.student?.fullName ?? '',
          courseName: e.course?.courseName ?? '',
          totalCourseFee: totalFee,
          amountPaid: paid,
          balanceAmount: balance,
          status: balance === 0 && totalFee > 0 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Pending',
        };
      })
      .filter((r) => r.balanceAmount > 0 || r.status === 'Pending');

    const courseWiseEnrollment = (courses as any[]).map((c) => {
      const cid = String(c._id);
      const matching = (enrollments as any[]).filter((e) => String(e.course?._id) === cid);
      return {
        courseId: c.courseId,
        courseName: c.courseName,
        category: c.category,
        trainer: c.trainer?.fullName ?? 'Unassigned',
        total: matching.length,
        online: matching.filter((e) => e.student?.learningMode === 'Online').length,
        offline: matching.filter((e) => e.student?.learningMode === 'Offline').length,
        completed: matching.filter((e) => e.completionStatus === 'Completed').length,
      };
    });

    const onlineCount = students.filter((s: any) => s.learningMode === 'Online').length;
    const offlineCount = students.filter((s: any) => s.learningMode === 'Offline').length;

    res.json({
      success: true,
      data: {
        summary: {
          registrations: students.length,
          online: onlineCount,
          offline: offlineCount,
          totalCollected: payments.reduce((sum, p: any) => sum + (Number(p.amountPaid) || 0), 0),
          totalPending: pendingFeeRows.reduce((sum, r) => sum + r.balanceAmount, 0),
          studentAttendanceRecords: studentAttendance.length,
          staffAttendanceRecords: staffAttendance.length,
          staffTotal: staff.length,
        },
        registrations: students,
        courseWiseEnrollment,
        onlineVsOffline: [
          { mode: 'Online', count: onlineCount },
          { mode: 'Offline', count: offlineCount },
        ],
        studentAttendance,
        staffAttendance,
        paymentCollections: payments,
        pendingFees: pendingFeeRows,
        courseCompletions: enrollments,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to generate reports.',
    });
  }
}
