import type { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthRequest } from '../middleware/auth.ts';
import { Course } from '../models/Course.ts';
import { Staff } from '../models/Staff.ts';
import { StaffAttendance } from '../models/StaffAttendance.ts';
import { withOptionalTransaction } from '../utils/dbTransaction.ts';
import { generateNextId } from '../utils/idGenerator.ts';

export async function listStaff(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deletedParam = req.query.deleted;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const subjectFilter = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const filter: Record<string, unknown> = {};
    if (deletedParam === '1') {
      filter.delete_status = 1;
    } else if (deletedParam === 'all') {
      // no delete_status filter
    } else {
      filter.delete_status = 0;
    }

    if (statusFilter && ['Active', 'On Leave', 'Resigned'].includes(statusFilter)) {
      filter.employmentStatus = statusFilter;
    }

    if (subjectFilter) {
      filter.handlingSubject = subjectFilter;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { staffId: regex },
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { handlingSubject: regex },
      ];
    }

    const scopeForSubjects: Record<string, unknown> =
      deletedParam === '1'
        ? { delete_status: 1 }
        : deletedParam === 'all'
        ? {}
        : { delete_status: 0 };

    const [staffList, courses, distinctSubjects] = await Promise.all([
      Staff.find(filter)
        .sort(deletedParam === '1' ? { resignedAt: -1, staffId: 1 } : { staffId: 1 })
        .lean(),
      Course.find({ delete_status: 0 })
        .select('courseId courseName category trainer status reassignmentRequired')
        .lean(),
      Staff.distinct('handlingSubject', scopeForSubjects),
    ]);

    const coursesByTrainer = new Map<string, any[]>();
    for (const c of courses as any[]) {
      if (c.trainer) {
        const key = String(c.trainer);
        const list = coursesByTrainer.get(key) ?? [];
        list.push({
          _id: String(c._id),
          courseId: c.courseId,
          courseName: c.courseName,
          category: c.category,
          status: c.status,
          reassignmentRequired: Boolean(c.reassignmentRequired),
        });
        coursesByTrainer.set(key, list);
      }
    }

    const enriched = staffList.map((s: any) => ({
      ...s,
      _id: String(s._id),
      assignedCourses: coursesByTrainer.get(String(s._id)) ?? [],
    }));

    const total = enriched.length;
    const effectiveLimit = limit > 0 ? limit : Math.max(total, 1);
    const totalPages = limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1;
    const safePage = Math.min(page, totalPages);
    const paginated =
      limit > 0 ? enriched.slice((safePage - 1) * limit, safePage * limit) : enriched;

    res.json({
      success: true,
      data: paginated,
      subjects: (distinctSubjects as string[]).filter(Boolean).sort(),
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
      message: err instanceof Error ? err.message : 'Failed to fetch staff records.',
    });
  }
}

export async function getStaffById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const staff = await Staff.findById(req.params.id).lean();
    if (!staff) {
      res.status(404).json({ success: false, message: 'Staff record not found.' });
      return;
    }

    const [assignedCourses, attendanceHistory] = await Promise.all([
      Course.find({ trainer: (staff as any)._id })
        .select('courseId courseName category status price delete_status reassignmentRequired startDate endDate')
        .lean(),
      StaffAttendance.find({ staff: (staff as any)._id }).sort({ date: -1 }).limit(90).lean(),
    ]);

    const totalDays = attendanceHistory.length;
    const presentDays = attendanceHistory.filter((a: any) => a.status === 'Present').length;
    const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    res.json({
      success: true,
      data: {
        ...staff,
        _id: String((staff as any)._id),
        assignedCourses,
        attendanceHistory,
        attendanceStats: {
          totalDays,
          presentDays,
          absentDays: totalDays - presentDays,
          attendancePercentage,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch staff profile.',
    });
  }
}

export async function createStaff(req: AuthRequest, res: Response): Promise<void> {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const handlingSubject =
      typeof req.body.handlingSubject === 'string' ? req.body.handlingSubject.trim() : '';
    const age =
      req.body.age !== undefined && req.body.age !== '' && req.body.age !== null
        ? Number(req.body.age)
        : null;
    const dateOfJoining = req.body.dateOfJoining ? new Date(req.body.dateOfJoining) : new Date();
    const employmentStatus = ['Active', 'On Leave'].includes(req.body.employmentStatus)
      ? req.body.employmentStatus
      : 'Active';

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!handlingSubject) {
      res.status(400).json({ success: false, message: 'Handling subject is required.' });
      return;
    }
    if (age !== null && (Number.isNaN(age) || age < 18 || age > 100)) {
      res.status(400).json({ success: false, message: 'Age must be between 18 and 100.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }

    if (email) {
      const existingEmail = await Staff.findOne({ email, delete_status: 0 });
      if (existingEmail) {
        res.status(400).json({
          success: false,
          message: 'An active staff member with this email already exists.',
        });
        return;
      }
    }

    const staffId = await generateNextId(Staff, 'staffId', 'STF-', 1001, 4);

    const created = await Staff.create({
      staffId,
      fullName,
      phone,
      age,
      email,
      handlingSubject,
      employmentStatus,
      dateOfJoining: Number.isNaN(dateOfJoining.getTime()) ? new Date() : dateOfJoining,
      employmentHistory: [
        {
          joinedAt: Number.isNaN(dateOfJoining.getTime()) ? new Date() : dateOfJoining,
          status: 'Active',
        },
      ],
      delete_status: 0,
    });

    res.status(201).json({
      success: true,
      message: `${created.fullName} (${created.staffId}) added to Active Staff.`,
      data: created,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to create staff member.',
    });
  }
}

export async function updateStaff(req: AuthRequest, res: Response): Promise<void> {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      res.status(404).json({ success: false, message: 'Staff record not found.' });
      return;
    }

    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : staff.fullName;
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : staff.phone;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : staff.email;
    const handlingSubject =
      typeof req.body.handlingSubject === 'string'
        ? req.body.handlingSubject.trim()
        : staff.handlingSubject;

    const age =
      req.body.age === '' || req.body.age === null
        ? null
        : req.body.age !== undefined
        ? Number(req.body.age)
        : staff.age;

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!handlingSubject) {
      res.status(400).json({ success: false, message: 'Handling subject is required.' });
      return;
    }
    if (age !== null && (Number.isNaN(age) || age < 18 || age > 100)) {
      res.status(400).json({ success: false, message: 'Age must be between 18 and 100.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }

    staff.fullName = fullName;
    staff.phone = phone;
    staff.email = email;
    staff.handlingSubject = handlingSubject;
    staff.age = age;
    if (req.body.dateOfJoining !== undefined) {
      staff.dateOfJoining = req.body.dateOfJoining ? new Date(req.body.dateOfJoining) : null;
    }
    if (
      req.body.employmentStatus &&
      ['Active', 'On Leave'].includes(req.body.employmentStatus) &&
      staff.delete_status === 0
    ) {
      staff.employmentStatus = req.body.employmentStatus;
    }

    await staff.save();
    res.json({
      success: true,
      message: `${staff.fullName}'s profile updated successfully.`,
      data: staff,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update staff record.',
    });
  }
}

export async function resignStaff(req: AuthRequest, res: Response): Promise<void> {
  try {
    const rawResignationDate = req.body?.resignationDate;
    const rawLastWorkingDate = req.body?.lastWorkingDate;
    const resignationReason =
      typeof req.body?.resignationReason === 'string' ? req.body.resignationReason.trim() : '';

    const resignationDate = rawResignationDate ? new Date(rawResignationDate) : new Date();
    const lastWorkingDate = rawLastWorkingDate ? new Date(rawLastWorkingDate) : resignationDate;

    if (Number.isNaN(resignationDate.getTime())) {
      res.status(400).json({ success: false, message: 'Valid resignation date is required.' });
      return;
    }
    if (Number.isNaN(lastWorkingDate.getTime())) {
      res.status(400).json({ success: false, message: 'Valid last working date is required.' });
      return;
    }

    const result = await withOptionalTransaction(async (session) => {
      const query = Staff.findById(req.params.id);
      if (session) query.session(session);
      const staff = await query;

      if (!staff) {
        return { notFound: true as const };
      }

      if (staff.delete_status === 1 && staff.employmentStatus === 'Resigned') {
        return { alreadyResigned: true as const, staff };
      }

      staff.delete_status = 1;
      staff.employmentStatus = 'Resigned';
      staff.resignedAt = resignationDate;
      staff.lastWorkingDate = lastWorkingDate;
      staff.resignationReason = resignationReason;

      const history = Array.isArray(staff.employmentHistory) ? staff.employmentHistory : [];
      history.push({
        joinedAt: staff.dateOfJoining ?? staff.createdAt ?? null,
        resignedAt: resignationDate,
        lastWorkingDate,
        resignationReason,
        restoredAt: null,
        status: 'Resigned',
      });
      staff.employmentHistory = history;

      await staff.save(session ? { session } : undefined);

      // Preserve historical course assignments, but flag active courses for trainer reassignment
      const courseUpdate = await Course.updateMany(
        { trainer: staff._id, delete_status: 0 },
        { $set: { reassignmentRequired: true } },
        session ? { session } : undefined
      );

      return {
        notFound: false as const,
        alreadyResigned: false as const,
        staff,
        flaggedCoursesCount: courseUpdate.modifiedCount ?? 0,
      };
    });

    if (result.notFound) {
      res.status(404).json({ success: false, message: 'Staff record not found.' });
      return;
    }
    if (result.alreadyResigned) {
      res.status(400).json({
        success: false,
        message: `${result.staff.fullName} is already marked as Resigned.`,
      });
      return;
    }

    const courseNote =
      result.flaggedCoursesCount > 0
        ? ` ${result.flaggedCoursesCount} active course(s) flagged for trainer reassignment.`
        : '';

    res.json({
      success: true,
      message: `${result.staff.fullName} marked as Resigned and archived safely.${courseNote}`,
      data: result.staff,
      flaggedCoursesCount: result.flaggedCoursesCount,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to process staff resignation.',
    });
  }
}

export async function restoreStaff(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await withOptionalTransaction(async (session) => {
      const query = Staff.findById(req.params.id);
      if (session) query.session(session);
      const staff = await query;

      if (!staff) {
        return { notFound: true as const };
      }

      const now = new Date();
      const history = Array.isArray(staff.employmentHistory) ? staff.employmentHistory : [];

      // Preserve historical resignation record; annotate restoration date on latest Resigned entry
      const lastResignedIdx = [...history]
        .reverse()
        .findIndex((h: any) => h.status === 'Resigned' && !h.restoredAt);
      if (lastResignedIdx !== -1) {
        const realIdx = history.length - 1 - lastResignedIdx;
        history[realIdx].restoredAt = now;
      } else if (staff.resignedAt) {
        history.push({
          joinedAt: staff.dateOfJoining ?? staff.createdAt ?? null,
          resignedAt: staff.resignedAt,
          lastWorkingDate: staff.lastWorkingDate ?? staff.resignedAt,
          resignationReason: staff.resignationReason ?? '',
          restoredAt: now,
          status: 'Resigned',
        });
      }

      history.push({
        joinedAt: staff.dateOfJoining ?? staff.createdAt ?? null,
        resignedAt: staff.resignedAt ?? null,
        lastWorkingDate: staff.lastWorkingDate ?? null,
        resignationReason: staff.resignationReason ?? '',
        restoredAt: now,
        status: 'Restored',
      });

      staff.employmentHistory = history;
      staff.delete_status = 0;
      staff.employmentStatus = 'Active';
      // Clear active resignation state while full history remains in employmentHistory
      staff.resignedAt = null;
      staff.lastWorkingDate = null;
      staff.resignationReason = '';

      await staff.save(session ? { session } : undefined);

      // Clear reassignment flag on active courses still assigned to this restored trainer
      await Course.updateMany(
        { trainer: staff._id, delete_status: 0, reassignmentRequired: true },
        { $set: { reassignmentRequired: false } },
        session ? { session } : undefined
      );

      return { notFound: false as const, staff };
    });

    if (result.notFound) {
      res.status(404).json({ success: false, message: 'Staff record not found.' });
      return;
    }

    res.json({
      success: true,
      message: `${result.staff.fullName} restored to Active Staff with resignation history preserved.`,
      data: result.staff,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to restore staff record.',
    });
  }
}

export async function listStaffAccountRequests(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : 'Pending';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));

    const baseScope: Record<string, unknown> = {
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
    };

    const filter: Record<string, unknown> = { ...baseScope };
    if (['Pending', 'Approved', 'Rejected'].includes(rawStatus)) {
      filter.accountStatus = rawStatus;
    } else {
      filter.accountStatus = { $in: ['Pending', 'Approved', 'Rejected'] };
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { staffId: regex },
        { fullName: regex },
        { email: regex },
        { handlingSubject: regex },
      ];
    }

    const [matchingStaff, allRequestStaffMeta, activeCourses] = await Promise.all([
      Staff.find(filter)
        .sort({ signupRequestedAt: -1, updatedAt: -1 })
        .lean(),
      Staff.find({
        ...baseScope,
        accountStatus: { $in: ['Pending', 'Approved', 'Rejected'] },
      })
        .select('accountStatus')
        .lean(),
      Course.find({ delete_status: 0 })
        .populate('trainer', 'staffId fullName')
        .select('courseId courseName category track level status isPublished trainer trainerAssignedAt reassignmentRequired')
        .sort({ courseId: 1 })
        .lean(),
    ]);

    const coursesByTrainer = new Map<string, any[]>();
    for (const c of activeCourses as any[]) {
      const trainerId = c.trainer?._id ? String(c.trainer._id) : c.trainer ? String(c.trainer) : '';
      if (!trainerId) continue;
      const list = coursesByTrainer.get(trainerId) ?? [];
      list.push({
        _id: String(c._id),
        courseId: c.courseId,
        courseName: c.courseName,
        category: c.category,
        track: c.track || '',
        level: c.level || '',
        status: c.status,
        isPublished: Boolean(c.isPublished),
        trainerAssignedAt: c.trainerAssignedAt || null,
        reassignmentRequired: Boolean(c.reassignmentRequired),
      });
      coursesByTrainer.set(trainerId, list);
    }

    const enriched = matchingStaff.map((s: any) => ({
      ...s,
      _id: String(s._id),
      assignedCourses: coursesByTrainer.get(String(s._id)) ?? [],
    }));

    const counts = {
      Pending: 0,
      Approved: 0,
      Rejected: 0,
      All: allRequestStaffMeta.length,
    };
    for (const s of allRequestStaffMeta as any[]) {
      if (s.accountStatus === 'Pending') counts.Pending += 1;
      else if (s.accountStatus === 'Approved') counts.Approved += 1;
      else if (s.accountStatus === 'Rejected') counts.Rejected += 1;
    }

    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paginated = enriched.slice((safePage - 1) * limit, safePage * limit);

    res.json({
      success: true,
      data: paginated,
      counts,
      availableCourses: (activeCourses as any[]).map((c) => ({
        _id: String(c._id),
        courseId: c.courseId,
        courseName: c.courseName,
        category: c.category,
        status: c.status,
        trainerName: c.trainer?.fullName || null,
        trainerId: c.trainer?._id ? String(c.trainer._id) : null,
      })),
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch staff account requests.',
    });
  }
}

export async function approveStaffAccount(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const staff = await Staff.findOne({
      _id: req.params.id,
      delete_status: 0,
      employmentStatus: { $ne: 'Resigned' },
    }).select('+passwordHash');

    if (!staff) {
      res.status(404).json({ success: false, message: 'Active staff record not found.' });
      return;
    }

    if (!staff.passwordHash) {
      res.status(400).json({
        success: false,
        message: 'Staff member has not submitted an activation password yet at /staff/signup.',
      });
      return;
    }

    const assignCourseId =
      typeof req.body?.assignCourseId === 'string' ? req.body.assignCourseId.trim() : '';

    if (assignCourseId) {
      if (!mongoose.Types.ObjectId.isValid(assignCourseId)) {
        res.status(400).json({ success: false, message: 'Invalid course selection.' });
        return;
      }
      const courseToAssign = await Course.findOne({
        _id: assignCourseId,
        delete_status: 0,
      });
      if (!courseToAssign) {
        res.status(404).json({ success: false, message: 'Selected course was not found.' });
        return;
      }
      courseToAssign.trainer = staff._id;
      courseToAssign.instructorName = staff.fullName;
      courseToAssign.trainerAssignedAt = new Date();
      courseToAssign.reassignmentRequired = false;
      await courseToAssign.save();
    }

    staff.accountStatus = 'Approved';
    staff.approvedAt = new Date();
    staff.rejectedReason = '';
    await staff.save();

    const assignedCourses = await Course.find({ trainer: staff._id, delete_status: 0 })
      .select('courseId courseName category status')
      .lean();

    const courseNote =
      assignedCourses.length > 0
        ? ` Assigned course(s): ${assignedCourses.map((c: any) => c.courseName).join(', ')}.`
        : '';

    const safeStaff = staff.toObject();
    delete safeStaff.passwordHash;

    res.json({
      success: true,
      message: `${staff.fullName} approved for Staff / Faculty login.${courseNote}`,
      data: {
        ...safeStaff,
        _id: String(staff._id),
        assignedCourses: assignedCourses.map((c: any) => ({
          ...c,
          _id: String(c._id),
        })),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to approve staff account.',
    });
  }
}

export async function rejectStaffAccount(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const reason =
      typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      res.status(404).json({ success: false, message: 'Staff record not found.' });
      return;
    }

    staff.accountStatus = 'Rejected';
    staff.rejectedReason = reason;
    await staff.save();

    res.json({
      success: true,
      message: `${staff.fullName} staff portal request rejected.`,
      data: staff,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to reject staff account.',
    });
  }
}
