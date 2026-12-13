import type { Response } from 'express';
import mongoose from 'mongoose';
import type { StaffAuthRequest } from '../middleware/auth.ts';
import { Certificate } from '../models/Certificate.ts';
import { Course } from '../models/Course.ts';
import { CourseContentRequest } from '../models/CourseContentRequest.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Doubt, DOUBT_STATUSES } from '../models/Doubt.ts';
import { QuizAttempt } from '../models/QuizAttempt.ts';
import { Review } from '../models/Review.ts';
import { Staff } from '../models/Staff.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';
import { generateNextId } from '../utils/idGenerator.ts';
import {
  DEFAULT_COURSE_VIDEO_ID,
  DEFAULT_COURSE_VIDEO_URL,
  isValidCourseVideoUrl,
  normalizeCourseVideo,
  toYouTubeNoCookieEmbedUrl,
} from '../utils/youtube.ts';
import { normalizeAndValidateModules } from './courseController.ts';

function normalizeDoubtStatus(
  status: string
): 'Pending' | 'In Progress' | 'Answered' | 'Resolved' {
  if (status === 'Open' || status === 'Pending') return 'Pending';
  if (status === 'In Progress') return 'In Progress';
  if (status === 'Answered') return 'Answered';
  if (status === 'Resolved') return 'Resolved';
  return 'Pending';
}

function formatModulesForPortal(modules: any[]) {
  if (!Array.isArray(modules)) return [];
  return [...modules]
    .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
    .map((m: any, mIdx: number) => ({
      moduleId: m.moduleId,
      title: m.title,
      description: m.description || '',
      order: m.order ?? mIdx + 1,
      topics: Array.isArray(m.topics)
        ? [...m.topics]
            .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
            .map((t: any, tIdx: number) => {
              const practicalExamples = Array.isArray(t.practicalExamples)
                ? t.practicalExamples
                : [];
              const practicalExample =
                t.practicalExample && (t.practicalExample.label || t.practicalExample.content)
                  ? t.practicalExample
                  : practicalExamples.length > 0
                    ? {
                        label: practicalExamples[0].title,
                        content: practicalExamples[0].content,
                      }
                    : undefined;
              return {
                topicId: t.topicId,
                title: t.title,
                duration: t.duration || '',
                summary: t.summary || '',
                videoUrl: t.videoUrl || '',
                order: t.order ?? tIdx + 1,
                studyNotes: Array.isArray(t.studyNotes) ? t.studyNotes : [],
                keyConcepts: Array.isArray(t.keyConcepts) ? t.keyConcepts : [],
                practicalExample,
                practicalExamples,
                resources: Array.isArray(t.resources) ? t.resources : [],
              };
            })
        : [],
    }));
}

function formatDoubtForPortal(d: any) {
  return {
    _id: String(d._id),
    doubtId: d.doubtId || `DBT-${String(d._id).slice(-6).toUpperCase()}`,
    moduleId: d.moduleId || '',
    moduleTitle: d.moduleTitle || '',
    topicId: d.topicId || '',
    topicTitle: d.topicTitle || '',
    subject: d.subject || '',
    question: d.question,
    attachmentUrl: d.attachmentUrl || '',
    attachmentName: d.attachmentName || '',
    status: normalizeDoubtStatus(d.status),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    course: d.course && typeof d.course === 'object'
      ? {
          _id: String(d.course._id),
          courseId: d.course.courseId,
          courseName: d.course.courseName,
        }
      : undefined,
    student: d.student
      ? {
          _id: String(d.student._id),
          studentId: d.student.studentId,
          fullName: d.student.fullName,
          email: d.student.email,
        }
      : null,
    replies: Array.isArray(d.replies)
      ? d.replies.map((r: any) => ({
          _id: String(r._id),
          authorType: r.authorType,
          authorName: r.authorName,
          message: r.message,
          createdAt: r.createdAt,
        }))
      : [],
  };
}

async function getAssignedCourseIds(staffObjectId: string): Promise<mongoose.Types.ObjectId[]> {
  const courses = await Course.find({
    trainer: staffObjectId,
    delete_status: 0,
    status: { $ne: 'Archived' },
  })
    .select('_id')
    .lean();
  return courses.map((c: any) => c._id as mongoose.Types.ObjectId);
}

/**
 * GET /api/staff-portal/dashboard
 * Overview stats, recent activities, recent doubts, and assigned course workspace data.
 */
export async function getStaffPortalDashboard(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const staffObjectId = req.staff!._id;

    const assignedCourses = await Course.find({
      trainer: staffObjectId,
      delete_status: 0,
      status: { $ne: 'Archived' },
    })
      .select(
        'courseId courseName slug category track level difficulty description duration thumbnail videoUrl videoId status isPublished trainerAssignedAt updatedAt modules quizPassMarks quizTotalQuestions'
      )
      .sort({ courseId: 1 })
      .lean();

    const courseIds = assignedCourses.map((c: any) => c._id);

    if (courseIds.length === 0) {
      res.json({
        success: true,
        data: {
          staff: req.staff,
          courses: [],
          recentActivities: [],
          recentDoubts: [],
          summary: {
            assignedCoursesCount: 0,
            enrolledStudentsCount: 0,
            uniqueStudentsCount: 0,
            totalModulesCount: 0,
            totalTopicsCount: 0,
            pendingDoubtsCount: 0,
            inProgressDoubtsCount: 0,
            answeredDoubtsCount: 0,
            resolvedDoubtsCount: 0,
            openDoubtsCount: 0,
            certificatesIssuedCount: 0,
          },
        },
      });
      return;
    }

    const [enrollments, quizAttempts, certificates, doubts, reviews] = await Promise.all([
      CourseEnrollment.find({ course: { $in: courseIds }, delete_status: 0 })
        .populate('student', 'studentId fullName email learningMode registrationDate')
        .populate('course', 'courseId courseName')
        .sort({ enrolledAt: -1 })
        .lean(),
      QuizAttempt.find({ course: { $in: courseIds }, status: 'Submitted' })
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .sort({ submittedAt: -1 })
        .lean(),
      Certificate.find({ course: { $in: courseIds } })
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .select('certificateId student course issuedAt score total')
        .sort({ issuedAt: -1 })
        .lean(),
      Doubt.find({ course: { $in: courseIds } })
        .populate('student', 'studentId fullName email')
        .populate('course', 'courseId courseName')
        .sort({ createdAt: -1 })
        .lean(),
      Review.find({ course: { $in: courseIds }, status: 'Approved' })
        .populate('student', 'studentId fullName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const quizMap = new Map<
      string,
      {
        attempts: number;
        bestScore: number;
        total: number;
        passed: boolean;
        lastAttemptAt: Date | null;
      }
    >();
    for (const qa of quizAttempts as any[]) {
      const stuId = String(qa.student?._id || qa.student);
      const crsId = String(qa.course?._id || qa.course);
      const key = `${stuId}:${crsId}`;
      const current = quizMap.get(key) ?? {
        attempts: 0,
        bestScore: 0,
        total: Number(qa.total) || 10,
        passed: false,
        lastAttemptAt: qa.submittedAt || null,
      };
      current.attempts += 1;
      current.bestScore = Math.max(current.bestScore, Number(qa.score) || 0);
      current.passed = current.passed || Boolean(qa.passed);
      quizMap.set(key, current);
    }

    const certMap = new Map<string, any>();
    for (const cert of certificates as any[]) {
      const stuId = String(cert.student?._id || cert.student);
      const crsId = String(cert.course?._id || cert.course);
      certMap.set(`${stuId}:${crsId}`, cert);
    }

    let totalModulesCount = 0;
    let totalTopicsCount = 0;
    const uniqueStudentIds = new Set<string>();

    const formattedCourses = assignedCourses.map((c: any) => {
      const cid = String(c._id);
      const formattedModules = formatModulesForPortal(c.modules);
      const moduleCount = formattedModules.length;
      const totalTopics = formattedModules.reduce((sum, m) => sum + m.topics.length, 0);
      totalModulesCount += moduleCount;
      totalTopicsCount += totalTopics;

      const courseEnrollments = (enrollments as any[])
        .filter((e) => String(e.course?._id || e.course) === cid && e.student)
        .map((e) => {
          const sid = String(e.student._id);
          uniqueStudentIds.add(sid);
          const key = `${sid}:${cid}`;
          const quizStats = quizMap.get(key) ?? null;
          const cert = certMap.get(key) ?? null;
          return {
            enrollmentId: String(e._id),
            studentObjectId: sid,
            studentId: e.student.studentId,
            fullName: e.student.fullName,
            email: e.student.email,
            learningMode: e.student.learningMode,
            enrolledAt: e.enrolledAt,
            progressPercentage: Number(e.progressPercentage) || 0,
            completedTopicsCount: Array.isArray(e.completedTopicIds)
              ? e.completedTopicIds.length
              : 0,
            totalTopics,
            completionStatus: e.completionStatus,
            quizStatus: quizStats
              ? {
                  attempted: true,
                  attempts: quizStats.attempts,
                  bestScore: quizStats.bestScore,
                  total: quizStats.total,
                  passed: quizStats.passed,
                }
              : {
                  attempted: false,
                  attempts: 0,
                  bestScore: 0,
                  total: Number(c.quizTotalQuestions) || 10,
                  passed: false,
                },
            certificate: cert
              ? {
                  certificateId: cert.certificateId,
                  issuedAt: cert.issuedAt,
                }
              : null,
          };
        });

      const courseDoubts = (doubts as any[])
        .filter((d) => String(d.course?._id || d.course) === cid)
        .map(formatDoubtForPortal);

      const courseReviews = (reviews as any[])
        .filter((r) => String(r.course) === cid)
        .map((r) => ({
          _id: String(r._id),
          rating: r.rating,
          headline: r.headline,
          comment: r.comment,
          createdAt: r.createdAt,
          studentName: r.student?.fullName || 'Student',
        }));

      const resolvedVideoId = c.videoId || DEFAULT_COURSE_VIDEO_ID;
      const resolvedVideoUrl = c.videoUrl || DEFAULT_COURSE_VIDEO_URL;

      return {
        _id: cid,
        courseId: c.courseId,
        courseName: c.courseName,
        slug: c.slug,
        category: c.category,
        track: c.track,
        level: c.level || c.difficulty || 'Beginner',
        description: c.description || '',
        duration: c.duration || '',
        thumbnail: c.thumbnail || '',
        videoUrl: resolvedVideoUrl,
        videoId: resolvedVideoId,
        embedUrl: toYouTubeNoCookieEmbedUrl(resolvedVideoId),
        assignedAt: c.trainerAssignedAt || c.updatedAt || null,
        status: c.status,
        isPublished: Boolean(c.isPublished),
        moduleCount,
        totalTopics,
        modules: formattedModules,
        students: courseEnrollments,
        doubts: courseDoubts,
        reviews: courseReviews,
      };
    });

    const normalizedDoubts = (doubts as any[]).map(formatDoubtForPortal);
    const pendingDoubtsCount = normalizedDoubts.filter((d) => d.status === 'Pending').length;
    const inProgressDoubtsCount = normalizedDoubts.filter(
      (d) => d.status === 'In Progress'
    ).length;
    const answeredDoubtsCount = normalizedDoubts.filter((d) => d.status === 'Answered').length;
    const resolvedDoubtsCount = normalizedDoubts.filter((d) => d.status === 'Resolved').length;

    // Synthesize recent student activities purely from real DB events
    const activityEvents: Array<{
      id: string;
      type: 'enrollment' | 'quiz' | 'certificate' | 'doubt';
      title: string;
      description: string;
      courseId: string;
      courseName: string;
      studentName: string;
      timestamp: string;
    }> = [];

    for (const e of (enrollments as any[]).slice(0, 10)) {
      if (!e.student || !e.course) continue;
      activityEvents.push({
        id: `enr-${String(e._id)}`,
        type: 'enrollment',
        title: 'New course enrollment',
        description: `${e.student.fullName} enrolled in ${e.course.courseName}`,
        courseId: String(e.course._id),
        courseName: e.course.courseName,
        studentName: e.student.fullName,
        timestamp: new Date(e.enrolledAt || e.createdAt).toISOString(),
      });
    }

    for (const qa of (quizAttempts as any[]).slice(0, 10)) {
      if (!qa.student || !qa.course) continue;
      activityEvents.push({
        id: `quiz-${String(qa._id)}`,
        type: 'quiz',
        title: qa.passed ? 'Final quiz passed' : 'Final quiz attempted',
        description: `${qa.student.fullName} scored ${qa.score}/${qa.total} in ${qa.course.courseName}`,
        courseId: String(qa.course._id),
        courseName: qa.course.courseName,
        studentName: qa.student.fullName,
        timestamp: new Date(qa.submittedAt || qa.createdAt).toISOString(),
      });
    }

    for (const cert of (certificates as any[]).slice(0, 8)) {
      if (!cert.student || !cert.course) continue;
      activityEvents.push({
        id: `cert-${String(cert._id)}`,
        type: 'certificate',
        title: 'Certificate issued',
        description: `${cert.student.fullName} earned ${cert.certificateId} (${cert.course.courseName})`,
        courseId: String(cert.course._id),
        courseName: cert.course.courseName,
        studentName: cert.student.fullName,
        timestamp: new Date(cert.issuedAt).toISOString(),
      });
    }

    for (const d of normalizedDoubts.slice(0, 10)) {
      if (!d.student || !d.course) continue;
      activityEvents.push({
        id: `dbt-${d._id}`,
        type: 'doubt',
        title: `Doubt ${d.status.toLowerCase()}`,
        description: `${d.student.fullName} asked in ${d.course.courseName}: "${d.subject || d.question.slice(0, 70)}"`,
        courseId: d.course._id,
        courseName: d.course.courseName,
        studentName: d.student.fullName,
        timestamp: new Date(d.createdAt).toISOString(),
      });
    }

    activityEvents.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    res.json({
      success: true,
      data: {
        staff: req.staff,
        courses: formattedCourses,
        recentActivities: activityEvents.slice(0, 15),
        recentDoubts: normalizedDoubts.slice(0, 8),
        summary: {
          assignedCoursesCount: formattedCourses.length,
          enrolledStudentsCount: enrollments.length,
          uniqueStudentsCount: uniqueStudentIds.size,
          totalModulesCount,
          totalTopicsCount,
          pendingDoubtsCount,
          inProgressDoubtsCount,
          answeredDoubtsCount,
          resolvedDoubtsCount,
          openDoubtsCount: pendingDoubtsCount + inProgressDoubtsCount,
          certificatesIssuedCount: certificates.length,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load staff dashboard.',
    });
  }
}

/**
 * GET /api/staff-portal/courses
 * Lists only courses assigned to the authenticated staff member.
 */
export async function listStaffAssignedCourses(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const filter: Record<string, unknown> = {
      trainer: req.staff!._id,
      delete_status: 0,
      status: { $ne: 'Archived' },
    };
    if (status && ['Upcoming', 'Ongoing', 'Completed'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ courseId: regex }, { courseName: regex }, { track: regex }];
    }

    const courses = await Course.find(filter)
      .select(
        'courseId courseName slug category track level difficulty description duration thumbnail videoUrl videoId status isPublished trainerAssignedAt updatedAt modules'
      )
      .sort({ courseId: 1 })
      .lean();

    const courseIds = courses.map((c: any) => c._id);
    const [enrollments, doubts, pendingRequests] = await Promise.all([
      CourseEnrollment.find({ course: { $in: courseIds }, delete_status: 0 })
        .select('course progressPercentage completionStatus')
        .lean(),
      Doubt.find({ course: { $in: courseIds } })
        .select('course status')
        .lean(),
      CourseContentRequest.find({
        course: { $in: courseIds },
        staff: req.staff!._id,
        status: 'Pending',
      })
        .select('course requestId')
        .lean(),
    ]);

    const data = courses.map((c: any) => {
      const cid = String(c._id);
      const courseEnrolls = (enrollments as any[]).filter((e) => String(e.course) === cid);
      const courseDoubts = (doubts as any[]).filter((d) => String(d.course) === cid);
      const pendingDoubtsCount = courseDoubts.filter((d) =>
        ['Open', 'Pending', 'In Progress'].includes(d.status)
      ).length;
      const modules = Array.isArray(c.modules) ? c.modules : [];
      const topicCount = modules.reduce(
        (sum: number, m: any) => sum + (Array.isArray(m.topics) ? m.topics.length : 0),
        0
      );

      return {
        _id: cid,
        courseId: c.courseId,
        courseName: c.courseName,
        slug: c.slug,
        category: c.category,
        track: c.track,
        level: c.level || c.difficulty || 'Beginner',
        description: c.description || '',
        duration: c.duration || '',
        thumbnail: c.thumbnail || '',
        videoUrl: c.videoUrl || DEFAULT_COURSE_VIDEO_URL,
        videoId: c.videoId || DEFAULT_COURSE_VIDEO_ID,
        assignedAt: c.trainerAssignedAt || c.updatedAt || null,
        status: c.status,
        isPublished: Boolean(c.isPublished),
        moduleCount: modules.length,
        topicCount,
        enrolledCount: courseEnrolls.length,
        completedStudentsCount: courseEnrolls.filter((e) => e.completionStatus === 'Completed')
          .length,
        pendingDoubtsCount,
        totalDoubtsCount: courseDoubts.length,
        hasPendingContentApproval: (pendingRequests as any[]).some(
          (r) => String(r.course) === cid
        ),
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load assigned courses.',
    });
  }
}

/**
 * GET /api/staff-portal/courses/:courseId
 * Full details + curriculum + enrolled students + doubts + feedback for ONE assigned course.
 */
export async function getStaffCourseDetail(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const param = String(req.params.courseId || '').trim();
    const orCriteria: Record<string, unknown>[] = [{ courseId: param }, { slug: param.toLowerCase() }];
    if (mongoose.Types.ObjectId.isValid(param)) {
      orCriteria.push({ _id: param });
    }

    const course: any = await Course.findOne({
      delete_status: 0,
      status: { $ne: 'Archived' },
      $or: orCriteria,
    })
      .select(
        'courseId courseName slug category track level difficulty description duration thumbnail videoUrl videoId status isPublished trainer trainerAssignedAt updatedAt modules quizPassMarks quizTotalQuestions'
      )
      .lean();

    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    if (!course.trainer || String(course.trainer) !== req.staff!._id) {
      res.status(403).json({
        success: false,
        message: 'Access denied. This course is not assigned to you.',
      });
      return;
    }

    const [enrollments, quizAttempts, certificates, doubts, reviews, contentRequests] = await Promise.all([
      CourseEnrollment.find({ course: course._id, delete_status: 0 })
        .populate('student', 'studentId fullName email learningMode registrationDate')
        .sort({ enrolledAt: -1 })
        .lean(),
      QuizAttempt.find({ course: course._id, status: 'Submitted' })
        .sort({ submittedAt: -1 })
        .lean(),
      Certificate.find({ course: course._id })
        .select('certificateId student issuedAt score total')
        .lean(),
      Doubt.find({ course: course._id })
        .populate('student', 'studentId fullName email')
        .sort({ createdAt: -1 })
        .lean(),
      Review.find({ course: course._id, status: 'Approved' })
        .populate('student', 'studentId fullName')
        .sort({ createdAt: -1 })
        .lean(),
      CourseContentRequest.find({
        course: course._id,
        staff: req.staff!._id,
      })
        .populate('reviewedBy', 'fullName adminId')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const formattedModules = formatModulesForPortal(course.modules);
    const totalTopics = formattedModules.reduce((sum, m) => sum + m.topics.length, 0);

    const quizMap = new Map<
      string,
      { attempts: number; bestScore: number; total: number; passed: boolean; lastAttemptAt: Date | null }
    >();
    for (const qa of quizAttempts as any[]) {
      const sid = String(qa.student);
      const curr = quizMap.get(sid) ?? {
        attempts: 0,
        bestScore: 0,
        total: Number(qa.total) || 10,
        passed: false,
        lastAttemptAt: qa.submittedAt || null,
      };
      curr.attempts += 1;
      curr.bestScore = Math.max(curr.bestScore, Number(qa.score) || 0);
      curr.passed = curr.passed || Boolean(qa.passed);
      quizMap.set(sid, curr);
    }

    const certMap = new Map<string, any>();
    for (const cert of certificates as any[]) {
      certMap.set(String(cert.student), cert);
    }

    const students = (enrollments as any[])
      .filter((e) => e.student)
      .map((e) => {
        const sid = String(e.student._id);
        const quizStats = quizMap.get(sid) ?? null;
        const cert = certMap.get(sid) ?? null;
        return {
          enrollmentId: String(e._id),
          studentObjectId: sid,
          studentId: e.student.studentId,
          fullName: e.student.fullName,
          email: e.student.email,
          learningMode: e.student.learningMode,
          enrolledAt: e.enrolledAt,
          progressPercentage: Number(e.progressPercentage) || 0,
          completedTopicsCount: Array.isArray(e.completedTopicIds)
            ? e.completedTopicIds.length
            : 0,
          totalTopics,
          completionStatus: e.completionStatus,
          completionDate: e.completionDate || null,
          quizStatus: quizStats
            ? {
                attempted: true,
                attempts: quizStats.attempts,
                bestScore: quizStats.bestScore,
                total: quizStats.total,
                passed: quizStats.passed,
              }
            : {
                attempted: false,
                attempts: 0,
                bestScore: 0,
                total: Number(course.quizTotalQuestions) || 10,
                passed: false,
              },
          certificate: cert
            ? {
                certificateId: cert.certificateId,
                issuedAt: cert.issuedAt,
              }
            : null,
        };
      });

    const resolvedVideoId = course.videoId || DEFAULT_COURSE_VIDEO_ID;
    const resolvedVideoUrl = course.videoUrl || DEFAULT_COURSE_VIDEO_URL;

    res.json({
      success: true,
      data: {
        _id: String(course._id),
        courseId: course.courseId,
        courseName: course.courseName,
        slug: course.slug,
        category: course.category,
        track: course.track,
        level: course.level || course.difficulty || 'Beginner',
        description: course.description || '',
        duration: course.duration || '',
        thumbnail: course.thumbnail || '',
        videoUrl: resolvedVideoUrl,
        videoId: resolvedVideoId,
        embedUrl: toYouTubeNoCookieEmbedUrl(resolvedVideoId),
        assignedAt: course.trainerAssignedAt || course.updatedAt || null,
        status: course.status,
        isPublished: Boolean(course.isPublished),
        moduleCount: formattedModules.length,
        totalTopics,
        modules: formattedModules,
        students,
        doubts: (doubts as any[]).map(formatDoubtForPortal),
        reviews: (reviews as any[]).map((r) => ({
          _id: String(r._id),
          rating: r.rating,
          headline: r.headline,
          comment: r.comment,
          createdAt: r.createdAt,
          studentName: r.student?.fullName || 'Student',
        })),
        contentRequests: (contentRequests as any[]).map((cr) => ({
          _id: String(cr._id),
          requestId: cr.requestId,
          status: cr.status,
          changeSummary: cr.changeSummary || '',
          adminNote: cr.adminNote || '',
          proposedVideoUrl: cr.proposedVideoUrl || '',
          proposedModules: formatModulesForPortal(cr.proposedModules || []),
          createdAt: cr.createdAt,
          reviewedAt: cr.reviewedAt || null,
          reviewedByName: cr.reviewedBy?.fullName || null,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load course details.',
    });
  }
}

/**
 * PATCH /api/staff-portal/courses/:courseId/content
 * Allows assigned staff to submit topic/curriculum & video alterations for Admin Approval.
 * Live course content remains untouched until approved by an Administrator.
 * Strictly forbids modifying course ownership, trainer assignment, price, status, or publish flags.
 */
export async function updateStaffCourseContent(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const param = String(req.params.courseId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(param)) {
      res.status(400).json({ success: false, message: 'Valid course ID is required.' });
      return;
    }

    const restrictedAdminFields = [
      'trainer',
      'price',
      'courseId',
      'isPublished',
      'status',
      'delete_status',
      'slug',
      'category',
      'courseName',
    ];
    const attemptedRestricted = restrictedAdminFields.filter(
      (field) => req.body[field] !== undefined
    );
    if (attemptedRestricted.length > 0) {
      res.status(403).json({
        success: false,
        message: `Staff cannot modify restricted administrative fields: ${attemptedRestricted.join(', ')}.`,
      });
      return;
    }

    const course = await Course.findOne({
      _id: param,
      delete_status: 0,
      status: { $ne: 'Archived' },
    });

    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    if (!course.trainer || String(course.trainer) !== req.staff!._id) {
      res.status(403).json({
        success: false,
        message: 'Access denied. You can only submit alterations for courses assigned to you.',
      });
      return;
    }

    let nextVideoUrl = course.videoUrl || DEFAULT_COURSE_VIDEO_URL;
    if (req.body.videoUrl !== undefined) {
      const rawVideo = typeof req.body.videoUrl === 'string' ? req.body.videoUrl.trim() : '';
      if (!isValidCourseVideoUrl(rawVideo)) {
        res.status(400).json({
          success: false,
          message: 'Course video URL must be a valid YouTube link.',
        });
        return;
      }
      const normalizedVid = normalizeCourseVideo(rawVideo);
      nextVideoUrl = normalizedVid.videoUrl;
    }

    let nextModules: any[] = Array.isArray(course.modules) ? (course.modules as any[]) : [];
    if (req.body.modules !== undefined) {
      const moduleCheck = normalizeAndValidateModules(req.body.modules);
      if (!moduleCheck.ok) {
        res.status(400).json({ success: false, message: moduleCheck.error });
        return;
      }
      nextModules = moduleCheck.modules ?? [];
      if (course.isPublished && nextModules.length < 1) {
        res.status(400).json({
          success: false,
          message: 'Published courses must retain at least 1 module.',
        });
        return;
      }
    }

    const changeSummary =
      typeof req.body.changeSummary === 'string'
        ? req.body.changeSummary.trim().slice(0, 1000)
        : '';

    const existingPending = await CourseContentRequest.findOne({
      course: course._id,
      staff: req.staff!._id,
      status: 'Pending',
    });

    let requestDoc;
    if (existingPending) {
      existingPending.proposedVideoUrl = nextVideoUrl;
      existingPending.proposedModules = nextModules;
      if (changeSummary) {
        existingPending.changeSummary = changeSummary;
      }
      await existingPending.save();
      requestDoc = existingPending;
    } else {
      const year = new Date().getFullYear();
      const requestId = await generateNextId(
        CourseContentRequest,
        'requestId',
        `REQ-${year}-`,
        1,
        4
      );
      requestDoc = await CourseContentRequest.create({
        requestId,
        course: course._id,
        staff: req.staff!._id,
        changeSummary,
        proposedVideoUrl: nextVideoUrl,
        proposedModules: nextModules,
        status: 'Pending',
      });
    }

    res.status(202).json({
      success: true,
      pendingApproval: true,
      message: `Content changes (${requestDoc.requestId}) submitted for Administrator approval.`,
      data: {
        _id: String(requestDoc._id),
        requestId: requestDoc.requestId,
        status: requestDoc.status,
        changeSummary: requestDoc.changeSummary,
        proposedVideoUrl: requestDoc.proposedVideoUrl,
        proposedModules: formatModulesForPortal(requestDoc.proposedModules as any[]),
        createdAt: requestDoc.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to submit content alteration request.',
    });
  }
}

/**
 * DELETE /api/staff-portal/content-requests/:requestId
 * Allows staff to withdraw their own Pending content change request.
 */
export async function withdrawStaffContentRequest(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.requestId)) {
      res.status(400).json({ success: false, message: 'Invalid request ID.' });
      return;
    }

    const requestDoc = await CourseContentRequest.findOne({
      _id: req.params.requestId,
      staff: req.staff!._id,
    });
    if (!requestDoc) {
      res.status(404).json({ success: false, message: 'Content request not found.' });
      return;
    }
    if (requestDoc.status !== 'Pending') {
      res.status(400).json({
        success: false,
        message: 'Only pending requests can be withdrawn.',
      });
      return;
    }

    await CourseContentRequest.deleteOne({ _id: requestDoc._id });
    res.json({
      success: true,
      message: 'Pending content change request withdrawn.',
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to withdraw content request.',
    });
  }
}

/**
 * GET /api/staff-portal/students
 * Paginated, searchable list of students enrolled in this staff member's assigned courses ONLY.
 * Excludes all fee/payment data.
 */
export async function listStaffStudents(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const courseIds = await getAssignedCourseIds(req.staff!._id);
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const courseFilter = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const completionFilter =
      typeof req.query.completionStatus === 'string' ? req.query.completionStatus.trim() : '';

    if (courseIds.length === 0) {
      res.json({
        success: true,
        data: [],
        pagination: { page: 1, limit, total: 0, totalPages: 1 },
      });
      return;
    }

    const enrollFilter: Record<string, unknown> = {
      course: { $in: courseIds },
      delete_status: 0,
    };

    if (courseFilter) {
      if (!mongoose.Types.ObjectId.isValid(courseFilter)) {
        res.status(400).json({ success: false, message: 'Invalid courseId filter.' });
        return;
      }
      const isOwned = courseIds.some((id) => String(id) === courseFilter);
      if (!isOwned) {
        res.status(403).json({
          success: false,
          message: 'Access denied. You can only filter by courses assigned to you.',
        });
        return;
      }
      enrollFilter.course = new mongoose.Types.ObjectId(courseFilter);
    }

    if (
      completionFilter &&
      ['Not Started', 'In Progress', 'Completed'].includes(completionFilter)
    ) {
      enrollFilter.completionStatus = completionFilter;
    }

    const [enrollments, quizAttempts, certificates] = await Promise.all([
      CourseEnrollment.find(enrollFilter)
        .populate('student', 'studentId fullName email learningMode registrationDate')
        .populate('course', 'courseId courseName modules quizTotalQuestions')
        .sort({ enrolledAt: -1 })
        .lean(),
      QuizAttempt.find({ course: { $in: courseIds }, status: 'Submitted' }).lean(),
      Certificate.find({ course: { $in: courseIds } })
        .select('certificateId student course issuedAt')
        .lean(),
    ]);

    const quizMap = new Map<
      string,
      { attempts: number; bestScore: number; total: number; passed: boolean }
    >();
    for (const qa of quizAttempts as any[]) {
      const key = `${String(qa.student)}:${String(qa.course)}`;
      const curr = quizMap.get(key) ?? {
        attempts: 0,
        bestScore: 0,
        total: Number(qa.total) || 10,
        passed: false,
      };
      curr.attempts += 1;
      curr.bestScore = Math.max(curr.bestScore, Number(qa.score) || 0);
      curr.passed = curr.passed || Boolean(qa.passed);
      quizMap.set(key, curr);
    }

    const certMap = new Map<string, any>();
    for (const cert of certificates as any[]) {
      certMap.set(`${String(cert.student)}:${String(cert.course)}`, cert);
    }

    let rows = (enrollments as any[])
      .filter((e) => e.student && e.course)
      .map((e) => {
        const sid = String(e.student._id);
        const cid = String(e.course._id);
        const key = `${sid}:${cid}`;
        const totalTopics = Array.isArray(e.course.modules)
          ? e.course.modules.reduce(
              (sum: number, m: any) => sum + (Array.isArray(m.topics) ? m.topics.length : 0),
              0
            )
          : 0;
        const quizStats = quizMap.get(key) ?? null;
        const cert = certMap.get(key) ?? null;

        return {
          enrollmentId: String(e._id),
          studentObjectId: sid,
          studentId: e.student.studentId,
          fullName: e.student.fullName,
          email: e.student.email,
          learningMode: e.student.learningMode,
          enrolledAt: e.enrolledAt,
          course: {
            _id: cid,
            courseId: e.course.courseId,
            courseName: e.course.courseName,
          },
          progressPercentage: Number(e.progressPercentage) || 0,
          completedTopicsCount: Array.isArray(e.completedTopicIds)
            ? e.completedTopicIds.length
            : 0,
          totalTopics,
          completionStatus: e.completionStatus,
          completionDate: e.completionDate || null,
          quizStatus: quizStats
            ? {
                attempted: true,
                attempts: quizStats.attempts,
                bestScore: quizStats.bestScore,
                total: quizStats.total,
                passed: quizStats.passed,
              }
            : {
                attempted: false,
                attempts: 0,
                bestScore: 0,
                total: Number(e.course.quizTotalQuestions) || 10,
                passed: false,
              },
          certificate: cert
            ? {
                certificateId: cert.certificateId,
                issuedAt: cert.issuedAt,
              }
            : null,
        };
      });

    if (search) {
      rows = rows.filter(
        (r) =>
          r.fullName.toLowerCase().includes(search) ||
          r.email.toLowerCase().includes(search) ||
          r.studentId.toLowerCase().includes(search) ||
          r.course.courseName.toLowerCase().includes(search)
      );
    }

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paginated = rows.slice((safePage - 1) * limit, safePage * limit);

    res.json({
      success: true,
      data: paginated,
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
      message: err instanceof Error ? err.message : 'Failed to load enrolled students.',
    });
  }
}

/**
 * GET /api/staff-portal/students/:studentId
 * Detailed progress, quiz attempts, attendance & doubts for ONE student across this staff's courses ONLY.
 */
export async function getStaffStudentDetail(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const param = String(req.params.studentId || '').trim();
    const orCriteria: Record<string, unknown>[] = [{ studentId: param }];
    if (mongoose.Types.ObjectId.isValid(param)) {
      orCriteria.push({ _id: param });
    }

    const student: any = await Student.findOne({
      delete_status: 0,
      $or: orCriteria,
    })
      .select('studentId fullName email phone learningMode registrationDate')
      .lean();

    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found.' });
      return;
    }

    const assignedCourseIds = await getAssignedCourseIds(req.staff!._id);
    if (assignedCourseIds.length === 0) {
      res.status(403).json({
        success: false,
        message: 'Access denied. Student is not enrolled in any of your assigned courses.',
      });
      return;
    }

    const enrollments = await CourseEnrollment.find({
      student: student._id,
      course: { $in: assignedCourseIds },
      delete_status: 0,
    })
      .populate('course', 'courseId courseName category track modules quizTotalQuestions')
      .sort({ enrolledAt: -1 })
      .lean();

    if (enrollments.length === 0) {
      res.status(403).json({
        success: false,
        message: 'Access denied. Student is not enrolled in any of your assigned courses.',
      });
      return;
    }

    const enrolledAssignedCourseIds = enrollments.map((e: any) => e.course?._id).filter(Boolean);

    const [quizAttempts, certificates, attendance, doubts] = await Promise.all([
      QuizAttempt.find({
        student: student._id,
        course: { $in: enrolledAssignedCourseIds },
        status: 'Submitted',
      })
        .select('course attemptNumber score total passed submittedAt')
        .sort({ submittedAt: -1 })
        .lean(),
      Certificate.find({
        student: student._id,
        course: { $in: enrolledAssignedCourseIds },
      })
        .select('certificateId course issuedAt score total')
        .lean(),
      StudentAttendance.find({
        student: student._id,
        course: { $in: enrolledAssignedCourseIds },
      })
        .select('course date status markingMethod')
        .sort({ date: -1 })
        .limit(60)
        .lean(),
      Doubt.find({
        student: student._id,
        course: { $in: enrolledAssignedCourseIds },
      })
        .populate('course', 'courseId courseName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const formattedEnrollments = (enrollments as any[]).map((e) => {
      const c = e.course;
      const cid = String(c._id);
      const totalTopics = Array.isArray(c.modules)
        ? c.modules.reduce(
            (sum: number, m: any) => sum + (Array.isArray(m.topics) ? m.topics.length : 0),
            0
          )
        : 0;
      const courseQuizAttempts = (quizAttempts as any[]).filter(
        (qa) => String(qa.course) === cid
      );
      const cert = (certificates as any[]).find((ct) => String(ct.course) === cid) || null;
      const courseAtt = (attendance as any[]).filter((a) => String(a.course) === cid);
      const presentDays = courseAtt.filter((a) => a.status === 'Present').length;

      return {
        enrollmentId: String(e._id),
        course: {
          _id: cid,
          courseId: c.courseId,
          courseName: c.courseName,
          category: c.category,
          track: c.track,
        },
        enrolledAt: e.enrolledAt,
        progressPercentage: Number(e.progressPercentage) || 0,
        completedTopicsCount: Array.isArray(e.completedTopicIds)
          ? e.completedTopicIds.length
          : 0,
        totalTopics,
        completionStatus: e.completionStatus,
        completionDate: e.completionDate || null,
        quizAttempts: courseQuizAttempts.map((qa) => ({
          attemptNumber: qa.attemptNumber,
          score: qa.score,
          total: qa.total,
          passed: qa.passed,
          submittedAt: qa.submittedAt,
        })),
        certificate: cert
          ? {
              certificateId: cert.certificateId,
              issuedAt: cert.issuedAt,
              score: cert.score,
              total: cert.total,
            }
          : null,
        attendanceSummary: {
          present: presentDays,
          totalRecorded: courseAtt.length,
        },
      };
    });

    res.json({
      success: true,
      data: {
        student: {
          _id: String(student._id),
          studentId: student.studentId,
          fullName: student.fullName,
          email: student.email,
          phone: student.phone || '',
          learningMode: student.learningMode,
          registrationDate: student.registrationDate,
        },
        enrollments: formattedEnrollments,
        doubts: (doubts as any[]).map(formatDoubtForPortal),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load student profile.',
    });
  }
}

/**
 * GET /api/staff-portal/doubts
 * Paginated, searchable, filterable doubts strictly scoped to courses assigned to this staff member.
 */
export async function listStaffDoubts(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const courseIds = await getAssignedCourseIds(req.staff!._id);
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const courseFilter = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    if (courseIds.length === 0) {
      res.json({
        success: true,
        data: [],
        counts: { All: 0, Pending: 0, 'In Progress': 0, Answered: 0, Resolved: 0 },
        pagination: { page: 1, limit, total: 0, totalPages: 1 },
      });
      return;
    }

    const baseFilter: Record<string, unknown> = { course: { $in: courseIds } };
    if (courseFilter) {
      if (!mongoose.Types.ObjectId.isValid(courseFilter)) {
        res.status(400).json({ success: false, message: 'Invalid courseId filter.' });
        return;
      }
      if (!courseIds.some((id) => String(id) === courseFilter)) {
        res.status(403).json({
          success: false,
          message: 'Access denied. You can only view doubts for your assigned courses.',
        });
        return;
      }
      baseFilter.course = new mongoose.Types.ObjectId(courseFilter);
    }

    const queryFilter: Record<string, unknown> = { ...baseFilter };
    if (status === 'Pending' || status === 'Open') {
      queryFilter.status = { $in: ['Pending', 'Open'] };
    } else if (status && ['In Progress', 'Answered', 'Resolved'].includes(status)) {
      queryFilter.status = status;
    }

    const [allForCounts, filteredDoubts] = await Promise.all([
      Doubt.find(baseFilter).select('status').lean(),
      Doubt.find(queryFilter)
        .populate('student', 'studentId fullName email')
        .populate('course', 'courseId courseName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const counts = {
      All: allForCounts.length,
      Pending: allForCounts.filter((d: any) => d.status === 'Pending' || d.status === 'Open').length,
      'In Progress': allForCounts.filter((d: any) => d.status === 'In Progress').length,
      Answered: allForCounts.filter((d: any) => d.status === 'Answered').length,
      Resolved: allForCounts.filter((d: any) => d.status === 'Resolved').length,
    };

    let formatted = (filteredDoubts as any[]).map(formatDoubtForPortal);
    if (search) {
      formatted = formatted.filter(
        (d) =>
          d.doubtId.toLowerCase().includes(search) ||
          d.question.toLowerCase().includes(search) ||
          d.subject.toLowerCase().includes(search) ||
          d.moduleTitle.toLowerCase().includes(search) ||
          d.topicTitle.toLowerCase().includes(search) ||
          (d.student?.fullName || '').toLowerCase().includes(search) ||
          (d.student?.studentId || '').toLowerCase().includes(search)
      );
    }

    const total = formatted.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paginated = formatted.slice((safePage - 1) * limit, safePage * limit);

    res.json({
      success: true,
      data: paginated,
      counts,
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
      message: err instanceof Error ? err.message : 'Failed to load doubts.',
    });
  }
}

export async function replyToDoubtAsStaff(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    const requestedStatus =
      typeof req.body.status === 'string' ? req.body.status.trim() : '';
    if (!message) {
      res.status(400).json({ success: false, message: 'Reply message is required.' });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid doubt ID.' });
      return;
    }

    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      res.status(404).json({ success: false, message: 'Doubt not found.' });
      return;
    }

    const ownsCourse = await Course.exists({
      _id: doubt.course,
      trainer: req.staff!._id,
      delete_status: 0,
    });
    if (!ownsCourse) {
      res.status(403).json({
        success: false,
        message: 'You can only reply to doubts on courses assigned to you.',
      });
      return;
    }

    doubt.replies.push({
      authorType: 'staff',
      authorId: req.staff!._id as any,
      authorName: req.staff!.fullName,
      message,
      createdAt: new Date(),
    });

    if (
      requestedStatus &&
      ['Pending', 'In Progress', 'Answered', 'Resolved'].includes(requestedStatus)
    ) {
      doubt.status = requestedStatus as any;
    } else if (['Open', 'Pending', 'In Progress'].includes(doubt.status)) {
      doubt.status = 'Answered';
    }
    await doubt.save();

    res.json({
      success: true,
      message: 'Reply posted.',
      data: formatDoubtForPortal(doubt.toObject()),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to post reply.',
    });
  }
}

export async function updateDoubtStatusAsStaff(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const rawStatus = typeof req.body.status === 'string' ? req.body.status.trim() : '';
    if (!(DOUBT_STATUSES as readonly string[]).includes(rawStatus)) {
      res.status(400).json({
        success: false,
        message: 'Status must be Pending, In Progress, Answered, or Resolved.',
      });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid doubt ID.' });
      return;
    }

    const normalized = rawStatus === 'Open' ? 'Pending' : rawStatus;

    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      res.status(404).json({ success: false, message: 'Doubt not found.' });
      return;
    }

    const ownsCourse = await Course.exists({
      _id: doubt.course,
      trainer: req.staff!._id,
      delete_status: 0,
    });
    if (!ownsCourse) {
      res.status(403).json({
        success: false,
        message: 'You can only update doubts on courses assigned to you.',
      });
      return;
    }

    doubt.status = normalized as any;
    await doubt.save();

    res.json({
      success: true,
      message: `Doubt marked as ${normalized}.`,
      data: formatDoubtForPortal(doubt.toObject()),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to update doubt status.',
    });
  }
}

/**
 * GET /api/staff-portal/notifications
 * Database-derived notification feed for pending doubts, student replies, enrollments & completions.
 */
export async function getStaffNotifications(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const courseIds = await getAssignedCourseIds(req.staff!._id);
    if (courseIds.length === 0) {
      res.json({ success: true, data: { items: [], unreadAttentionCount: 0 } });
      return;
    }

    const [doubts, enrollments, certificates] = await Promise.all([
      Doubt.find({
        course: { $in: courseIds },
        status: { $in: ['Pending', 'Open', 'In Progress'] },
      })
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean(),
      CourseEnrollment.find({
        course: { $in: courseIds },
        delete_status: 0,
      })
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .sort({ enrolledAt: -1 })
        .limit(15)
        .lean(),
      Certificate.find({ course: { $in: courseIds } })
        .populate('student', 'studentId fullName')
        .populate('course', 'courseId courseName')
        .sort({ issuedAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const items: Array<{
      id: string;
      category: 'doubt' | 'enrollment' | 'certificate';
      priority: 'high' | 'normal';
      title: string;
      message: string;
      courseId: string;
      courseName: string;
      link: string;
      timestamp: string;
    }> = [];

    for (const d of doubts as any[]) {
      if (!d.course) continue;
      const dStatus = normalizeDoubtStatus(d.status);
      items.push({
        id: `notif-dbt-${String(d._id)}`,
        category: 'doubt',
        priority: 'high',
        title: `${dStatus} Student Doubt`,
        message: `${d.student?.fullName || 'Student'} in ${d.course.courseName}: "${d.subject || d.question.slice(0, 80)}"`,
        courseId: String(d.course._id),
        courseName: d.course.courseName,
        link: '/staff/doubts',
        timestamp: new Date(d.updatedAt || d.createdAt).toISOString(),
      });
    }

    for (const e of enrollments as any[]) {
      if (!e.course || !e.student) continue;
      items.push({
        id: `notif-enr-${String(e._id)}`,
        category: 'enrollment',
        priority: 'normal',
        title: 'Course Enrollment',
        message: `${e.student.fullName} (${e.student.studentId}) enrolled in ${e.course.courseName}`,
        courseId: String(e.course._id),
        courseName: e.course.courseName,
        link: `/staff/courses/${String(e.course._id)}`,
        timestamp: new Date(e.enrolledAt || e.createdAt).toISOString(),
      });
    }

    for (const c of certificates as any[]) {
      if (!c.course || !c.student) continue;
      items.push({
        id: `notif-cert-${String(c._id)}`,
        category: 'certificate',
        priority: 'normal',
        title: 'Course Completed & Certified',
        message: `${c.student.fullName} earned ${c.certificateId} in ${c.course.courseName}`,
        courseId: String(c.course._id),
        courseName: c.course.courseName,
        link: `/staff/courses/${String(c.course._id)}`,
        timestamp: new Date(c.issuedAt).toISOString(),
      });
    }

    items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json({
      success: true,
      data: {
        items: items.slice(0, 30),
        unreadAttentionCount: doubts.length,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load notifications.',
    });
  }
}

/**
 * GET /api/staff-portal/profile
 */
export async function getStaffProfile(
  req: StaffAuthRequest,
  res: Response
): Promise<void> {
  try {
    const [staffDoc, courseIds] = await Promise.all([
      Staff.findOne({ _id: req.staff!._id, delete_status: 0 })
        .select('staffId fullName email phone age handlingSubject employmentStatus accountStatus dateOfJoining signupRequestedAt approvedAt lastLoginAt')
        .lean(),
      getAssignedCourseIds(req.staff!._id),
    ]);

    if (!staffDoc) {
      res.status(404).json({ success: false, message: 'Staff profile not found.' });
      return;
    }

    const [enrollmentsCount, pendingDoubtsCount, resolvedDoubtsCount] = await Promise.all([
      courseIds.length > 0
        ? CourseEnrollment.countDocuments({ course: { $in: courseIds }, delete_status: 0 })
        : 0,
      courseIds.length > 0
        ? Doubt.countDocuments({
            course: { $in: courseIds },
            status: { $in: ['Pending', 'Open', 'In Progress'] },
          })
        : 0,
      courseIds.length > 0
        ? Doubt.countDocuments({ course: { $in: courseIds }, status: 'Resolved' })
        : 0,
    ]);

    res.json({
      success: true,
      data: {
        staff: {
          ...staffDoc,
          _id: String((staffDoc as any)._id),
        },
        stats: {
          assignedCoursesCount: courseIds.length,
          enrolledStudentsCount: enrollmentsCount,
          pendingDoubtsCount,
          resolvedDoubtsCount,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load staff profile.',
    });
  }
}
