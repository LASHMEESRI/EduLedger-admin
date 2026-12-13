import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Staff } from '../models/Staff.ts';
import { StaffAttendance } from '../models/StaffAttendance.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getDashboardSummary() {
  const today = getTodayIsoDate();

  const [
    totalStudents,
    activeStudents,
    onlineStudents,
    offlineStudents,
    totalCourses,
    totalStaff,
    activeStaff,
    resignedStaff,
    pendingStaffRequests,
    allCourses,
    allEnrollments,
    allPayments,
    recentStudents,
    recentPayments,
    todayStudentAttendance,
    todayStaffAttendance,
    recentAttendanceAgg,
    monthlyRegAgg,
  ] = await Promise.all([
    Student.countDocuments({}),
    Student.countDocuments({ delete_status: 0 }),
    Student.countDocuments({ delete_status: 0, learningMode: 'Online' }),
    Student.countDocuments({ delete_status: 0, learningMode: 'Offline' }),
    Course.countDocuments({ delete_status: 0 }),
    Staff.countDocuments({}),
    Staff.countDocuments({ delete_status: 0, employmentStatus: 'Active' }),
    Staff.countDocuments({ $or: [{ delete_status: 1 }, { employmentStatus: 'Resigned' }] }),
    Staff.countDocuments({
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
      accountStatus: 'Pending',
    }),
    Course.find({ delete_status: 0 })
      .populate('trainer', 'fullName staffId employmentStatus delete_status')
      .lean(),
    CourseEnrollment.find({ delete_status: 0 }).populate('course', 'courseName price').lean(),
    Payment.find({}).lean(),
    Student.find({ delete_status: 0 })
      .sort({ registrationDate: -1, createdAt: -1 })
      .limit(5)
      .populate('course', 'courseName category')
      .lean(),
    Payment.find({})
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(5)
      .populate('student', 'studentId fullName')
      .populate('course', 'courseName')
      .lean(),
    StudentAttendance.find({ date: today }).lean(),
    StaffAttendance.find({ date: today }).lean(),
    StudentAttendance.aggregate([
      {
        $group: {
          _id: { date: '$date', status: '$status' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': -1 } },
      { $limit: 28 },
    ]),
    Student.aggregate([
      { $match: { delete_status: 0 } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$registrationDate' },
          },
          online: {
            $sum: { $cond: [{ $eq: ['$learningMode', 'Online'] }, 1, 0] },
          },
          offline: {
            $sum: { $cond: [{ $eq: ['$learningMode', 'Offline'] }, 1, 0] },
          },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
  ]);

  const coursesNeedingReassignment = (allCourses as any[]).filter(
    (c) =>
      c.reassignmentRequired ||
      (c.trainer && (c.trainer.delete_status === 1 || c.trainer.employmentStatus === 'Resigned'))
  ).length;

  // Calculate total revenue & pending payments dynamically from real records
  const totalRevenue = allPayments.reduce(
    (sum, p) => sum + (Number((p as any).amountPaid) || 0),
    0
  );

  // Sum paid per (student, course) pair
  const paidByPair = new Map<string, number>();
  for (const p of allPayments) {
    const key = `${String((p as any).student)}_${String((p as any).course)}`;
    paidByPair.set(key, (paidByPair.get(key) ?? 0) + (Number((p as any).amountPaid) || 0));
  }

  let pendingPayments = 0;
  let paidCount = 0;
  let partialCount = 0;
  let pendingCount = 0;

  let notStartedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;

  const enrollmentCountByCourse = new Map<string, number>();

  for (const enr of allEnrollments) {
    const e = enr as any;
    const courseObj = e.course;
    const courseIdStr = courseObj?._id ? String(courseObj._id) : String(e.course);
    enrollmentCountByCourse.set(
      courseIdStr,
      (enrollmentCountByCourse.get(courseIdStr) ?? 0) + 1
    );

    const totalFee =
      e.totalCourseFee > 0 ? Number(e.totalCourseFee) : Number(courseObj?.price || 0);
    const key = `${String(e.student)}_${courseIdStr}`;
    const paid = paidByPair.get(key) ?? 0;
    const balance = Math.max(0, totalFee - paid);
    pendingPayments += balance;

    if (totalFee === 0 && paid === 0) {
      pendingCount += 1;
    } else if (balance === 0 && totalFee > 0) {
      paidCount += 1;
    } else if (paid > 0 && balance > 0) {
      partialCount += 1;
    } else {
      pendingCount += 1;
    }

    if (e.completionStatus === 'Completed') completedCount += 1;
    else if (e.completionStatus === 'In Progress') inProgressCount += 1;
    else notStartedCount += 1;
  }

  const courseDistribution = allCourses.map((c: any) => ({
    courseId: c.courseId,
    name: c.courseName,
    category: c.category,
    students: enrollmentCountByCourse.get(String(c._id)) ?? 0,
  }));

  const modeDistribution = [
    { name: 'Online', value: onlineStudents },
    { name: 'Offline', value: offlineStudents },
  ];

  const paymentStatusOverview = [
    { status: 'Paid', count: paidCount },
    { status: 'Partially Paid', count: partialCount },
    { status: 'Pending', count: pendingCount },
  ];

  const completionOverview = [
    { status: 'Not Started', count: notStartedCount },
    { status: 'In Progress', count: inProgressCount },
    { status: 'Completed', count: completedCount },
  ];

  // Build attendance overview grouped by date
  const attByDate = new Map<string, { date: string; present: number; absent: number }>();
  for (const row of recentAttendanceAgg) {
    const date = row._id.date as string;
    const status = row._id.status as string;
    if (!attByDate.has(date)) {
      attByDate.set(date, { date, present: 0, absent: 0 });
    }
    const entry = attByDate.get(date)!;
    if (status === 'Present') entry.present += row.count;
    if (status === 'Absent') entry.absent += row.count;
  }
  const attendanceOverview = Array.from(attByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const studentPresentToday = todayStudentAttendance.filter((a: any) => a.status === 'Present').length;
  const studentAbsentToday = todayStudentAttendance.filter((a: any) => a.status === 'Absent').length;
  const staffPresentToday = todayStaffAttendance.filter((a: any) => a.status === 'Present').length;
  const staffAbsentToday = todayStaffAttendance.filter((a: any) => a.status === 'Absent').length;

  const upcomingCourses = allCourses
    .filter((c: any) => c.status === 'Upcoming' || (c.startDate && new Date(c.startDate) >= new Date(today)))
    .sort((a: any, b: any) => {
      const da = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return da - db;
    })
    .slice(0, 5)
    .map((c: any) => ({
      _id: String(c._id),
      courseId: c.courseId,
      courseName: c.courseName,
      category: c.category,
      startDate: c.startDate,
      status: c.status,
      price: c.price,
      trainerName: c.trainer?.fullName ?? 'Unassigned',
    }));

  return {
    metrics: {
      totalStudents,
      activeStudents,
      onlineStudents,
      offlineStudents,
      totalCourses,
      totalStaff,
      activeStaff,
      resignedStaff,
      pendingStaffRequests,
      coursesNeedingReassignment,
      totalRevenue,
      pendingPayments,
    },
    charts: {
      registrationOverview: monthlyRegAgg.map((m) => ({
        month: m._id,
        online: m.online,
        offline: m.offline,
        total: m.total,
      })),
      modeDistribution,
      courseDistribution,
      paymentStatusOverview,
      attendanceOverview,
      completionOverview,
    },
    recentRegistrations: recentStudents.map((s: any) => ({
      _id: String(s._id),
      studentId: s.studentId,
      fullName: s.fullName,
      email: s.email,
      learningMode: s.learningMode,
      registrationDate: s.registrationDate,
      courseName: s.course?.courseName ?? 'N/A',
    })),
    recentPayments: recentPayments.map((p: any) => ({
      _id: String(p._id),
      paymentId: p.paymentId,
      studentName: p.student?.fullName ?? 'Unknown',
      studentId: p.student?.studentId ?? '',
      courseName: p.course?.courseName ?? 'N/A',
      amountPaid: p.amountPaid,
      paymentStatus: p.paymentStatus,
      paymentMethod: p.paymentMethod,
      paymentDate: p.paymentDate,
    })),
    todayAttendance: {
      date: today,
      studentPresent: studentPresentToday,
      studentAbsent: studentAbsentToday,
      staffPresent: staffPresentToday,
      staffAbsent: staffAbsentToday,
    },
    upcomingCourses,
  };
}
