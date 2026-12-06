import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { Staff } from '../models/Staff.ts';
import { StaffAttendance } from '../models/StaffAttendance.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';

function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

// ---------------- STUDENT ATTENDANCE ----------------

export async function getStudentAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const month = typeof req.query.month === 'string' ? req.query.month : ''; // YYYY-MM
    const learningMode = typeof req.query.learningMode === 'string' ? req.query.learningMode : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const filter: Record<string, unknown> = {};
    if (courseId) filter.course = courseId;
    if (isValidIsoDate(date)) filter.date = date;
    else if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.date = { $regex: `^${month}-` };
    }
    if (learningMode && ['Online', 'Offline'].includes(learningMode)) {
      filter.learningMode = learningMode;
    }

    let records = await StudentAttendance.find(filter)
      .populate('student', 'studentId fullName email phone learningMode')
      .populate('course', 'courseId courseName category')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search) {
      records = records.filter((r: any) => {
        const name = (r.student?.fullName || '').toLowerCase();
        const sid = (r.student?.studentId || '').toLowerCase();
        const cname = (r.course?.courseName || '').toLowerCase();
        return name.includes(search) || sid.includes(search) || cname.includes(search);
      });
    }

    const total = records.length;
    const totalPages = limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1;
    const safePage = Math.min(page, totalPages);
    const paginated =
      limit > 0 ? records.slice((safePage - 1) * limit, safePage * limit) : records;

    res.json({
      success: true,
      data: paginated,
      pagination: {
        page: safePage,
        limit: limit > 0 ? limit : Math.max(total, 1),
        total,
        totalPages,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch student attendance.',
    });
  }
}

export async function getOfflineAttendanceSheet(req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';
    const date = typeof req.query.date === 'string' ? req.query.date : '';

    if (!courseId || !isValidIsoDate(date)) {
      res.status(400).json({
        success: false,
        message: 'Valid courseId and YYYY-MM-DD date are required.',
      });
      return;
    }

    const [students, existingRecords] = await Promise.all([
      Student.find({
        course: courseId,
        learningMode: 'Offline',
        delete_status: 0,
      })
        .select('studentId fullName email phone learningMode')
        .sort({ studentId: 1 })
        .lean(),
      StudentAttendance.find({
        course: courseId,
        date,
      }).lean(),
    ]);

    const recordMap = new Map<string, any>();
    for (const r of existingRecords as any[]) {
      recordMap.set(String(r.student), r);
    }

    const sheet = students.map((s: any) => {
      const rec = recordMap.get(String(s._id));
      return {
        studentId: s.studentId,
        studentObjectId: String(s._id),
        fullName: s.fullName,
        email: s.email,
        phone: s.phone,
        status: rec ? rec.status : null,
        remarks: rec ? rec.remarks : '',
        markingMethod: rec ? rec.markingMethod : null,
        recordId: rec ? String(rec._id) : null,
      };
    });

    res.json({ success: true, data: sheet });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load attendance sheet.',
    });
  }
}

export async function saveOfflineAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseId = typeof req.body.courseId === 'string' ? req.body.courseId : '';
    const date = req.body.date;
    const entries = Array.isArray(req.body.entries) ? req.body.entries : [];

    if (!courseId || !isValidIsoDate(date)) {
      res.status(400).json({
        success: false,
        message: 'Course and valid date (YYYY-MM-DD) are required.',
      });
      return;
    }

    if (entries.length === 0) {
      res.status(400).json({ success: false, message: 'No attendance entries provided.' });
      return;
    }

    const ops = entries
      .filter(
        (e: any) =>
          e.studentId && ['Present', 'Absent'].includes(e.status)
      )
      .map((e: any) => ({
        updateOne: {
          filter: {
            student: e.studentId,
            course: courseId,
            date,
          },
          update: {
            $set: {
              status: e.status,
              markingMethod: 'Manual',
              learningMode: 'Offline',
              remarks: typeof e.remarks === 'string' ? e.remarks.trim() : '',
              markedBy: req.admin?._id ?? null,
            },
          },
          upsert: true,
        },
      }));

    if (ops.length === 0) {
      res.status(400).json({ success: false, message: 'No valid attendance statuses provided.' });
      return;
    }

    await StudentAttendance.bulkWrite(ops);
    res.json({
      success: true,
      message: `Saved attendance for ${ops.length} student(s) on ${date}.`,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to save student attendance.',
    });
  }
}

// ---------------- STAFF ATTENDANCE ----------------

export async function getStaffAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const month = typeof req.query.month === 'string' ? req.query.month : '';
    const staffId = typeof req.query.staffId === 'string' ? req.query.staffId : '';

    const filter: Record<string, unknown> = {};
    if (isValidIsoDate(date)) filter.date = date;
    else if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.date = { $regex: `^${month}-` };
    }
    if (staffId) filter.staff = staffId;

    const [records, allStaff] = await Promise.all([
      StaffAttendance.find(filter)
        .populate('staff', 'staffId fullName handlingSubject employmentStatus delete_status')
        .sort({ date: -1, createdAt: -1 })
        .lean(),
      Staff.find({ delete_status: 0 }).sort({ staffId: 1 }).lean(),
    ]);

    // Calculate attendance percentage per staff across the filtered records (or all records for that month)
    const statsFilter: Record<string, unknown> = {};
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      statsFilter.date = { $regex: `^${month}-` };
    }
    const allFilteredForSummary = month ? records : await StaffAttendance.find({}).lean();

    const statsMap = new Map<string, { present: number; absent: number; total: number }>();
    for (const r of allFilteredForSummary as any[]) {
      const sid = r.staff?._id ? String(r.staff._id) : String(r.staff);
      const cur = statsMap.get(sid) ?? { present: 0, absent: 0, total: 0 };
      cur.total += 1;
      if (r.status === 'Present') cur.present += 1;
      else cur.absent += 1;
      statsMap.set(sid, cur);
    }

    const staffSummary = (allStaff as any[]).map((s) => {
      const st = statsMap.get(String(s._id)) ?? { present: 0, absent: 0, total: 0 };
      return {
        _id: String(s._id),
        staffId: s.staffId,
        fullName: s.fullName,
        handlingSubject: s.handlingSubject,
        present: st.present,
        absent: st.absent,
        total: st.total,
        percentage: st.total > 0 ? Math.round((st.present / st.total) * 100) : 0,
      };
    });

    res.json({ success: true, data: { records, staffSummary } });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch staff attendance.',
    });
  }
}

export async function saveStaffAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const date = req.body.date;
    const entries = Array.isArray(req.body.entries) ? req.body.entries : [];

    if (!isValidIsoDate(date)) {
      res.status(400).json({ success: false, message: 'Valid date (YYYY-MM-DD) is required.' });
      return;
    }

    const ops = entries
      .filter((e: any) => e.staffId && ['Present', 'Absent'].includes(e.status))
      .map((e: any) => ({
        updateOne: {
          filter: { staff: e.staffId, date },
          update: {
            $set: {
              status: e.status,
              remarks: typeof e.remarks === 'string' ? e.remarks.trim() : '',
              markedBy: req.admin?._id ?? null,
            },
          },
          upsert: true,
        },
      }));

    if (ops.length === 0) {
      res.status(400).json({ success: false, message: 'No valid staff attendance entries provided.' });
      return;
    }

    await StaffAttendance.bulkWrite(ops);
    res.json({
      success: true,
      message: `Staff attendance saved for ${ops.length} staff member(s) on ${date}.`,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to save staff attendance.',
    });
  }
}
