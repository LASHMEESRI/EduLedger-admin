import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { StudentAuthRequest } from '../middleware/auth.ts';
import { Certificate } from '../models/Certificate.ts';
import {
  Course,
  COURSE_CATEGORIES,
  COURSE_DIFFICULTIES,
} from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Doubt } from '../models/Doubt.ts';
import { Payment } from '../models/Payment.ts';
import { Student } from '../models/Student.ts';
import { StudentAttendance } from '../models/StudentAttendance.ts';
import {
  createShuffledQuizAttempt,
  gradeAndSubmitQuizAttempt,
  recalculateEnrollmentTopicProgress,
} from '../services/quizAndCertificateService.ts';
import { generateNextId } from '../utils/idGenerator.ts';
import {
  DEFAULT_COURSE_VIDEO_ID,
  DEFAULT_COURSE_VIDEO_URL,
  toYouTubeNoCookieEmbedUrl,
} from '../utils/youtube.ts';
import { registerStudentRecord } from './studentController.ts';

async function resolvePublicCourse(param: string, includeUnpublished = false) {
  const clean = String(param || '').trim();
  if (!clean) return null;

  const orCriteria: Record<string, unknown>[] = [
    { slug: clean.toLowerCase() },
    { courseId: clean },
  ];
  if (mongoose.Types.ObjectId.isValid(clean)) {
    orCriteria.push({ _id: clean });
  }

  const filter: Record<string, unknown> = {
    delete_status: 0,
    status: { $ne: 'Archived' },
    $or: orCriteria,
  };
  if (!includeUnpublished) {
    filter.isPublished = true;
  }

  return Course.findOne(filter).populate('trainer', 'fullName handlingSubject').lean();
}

function formatPublicCourse(c: any) {
  const sortedModules = Array.isArray(c.modules)
    ? [...c.modules]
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
                  const firstLegacyEx =
                    Array.isArray(t.practicalExamples) && t.practicalExamples.length > 0
                      ? t.practicalExamples[0]
                      : null;
                  const practicalExample =
                    t.practicalExample && (t.practicalExample.label || t.practicalExample.content)
                      ? {
                          label: t.practicalExample.label || 'Practical Example',
                          content: t.practicalExample.content || '',
                        }
                      : firstLegacyEx
                        ? {
                            label: firstLegacyEx.title || 'Practical Example',
                            content: firstLegacyEx.content || '',
                          }
                        : null;

                  return {
                    topicId: t.topicId,
                    title: t.title,
                    duration: t.duration || '',
                    summary: t.summary || '',
                    videoUrl: t.videoUrl || '',
                    order: t.order ?? tIdx + 1,
                    studyNotes: Array.isArray(t.studyNotes)
                      ? t.studyNotes.map((n: any) => ({
                          noteId: n.noteId,
                          title: n.title,
                          content: n.content,
                        }))
                      : [],
                    keyConcepts: Array.isArray(t.keyConcepts)
                      ? t.keyConcepts.map((kc: any) => ({
                          conceptId: kc.conceptId,
                          title: kc.title || '',
                          content: kc.content,
                        }))
                      : [],
                    practicalExample,
                    practicalExamples: Array.isArray(t.practicalExamples)
                      ? t.practicalExamples.map((ex: any) => ({
                          exampleId: ex.exampleId,
                          title: ex.title,
                          content: ex.content,
                        }))
                      : [],
                    resources: Array.isArray(t.resources)
                      ? t.resources.map((r: any) => ({
                          resourceId: r.resourceId,
                          title: r.title,
                          type: r.type || 'Link',
                          url: r.url,
                        }))
                      : [],
                  };
                })
            : [],
        }))
    : [];

  const instructorName = c.instructorName || c.trainer?.fullName || '';
  const instructorRole = c.instructorRole || c.trainer?.handlingSubject || '';
  const resolvedVideoId = c.videoId || DEFAULT_COURSE_VIDEO_ID;
  const resolvedVideoUrl = c.videoUrl || DEFAULT_COURSE_VIDEO_URL;
  const quizCount = Array.isArray(c.quiz) ? c.quiz.length : 0;

  return {
    _id: String(c._id),
    courseId: c.courseId,
    slug: c.slug || '',
    courseName: c.courseName,
    title: c.courseName,
    description: c.description || '',
    category: c.category,
    track: c.track || 'Foundation Skills',
    level: c.level || c.difficulty || 'Beginner',
    difficulty: c.difficulty || c.level || 'Beginner',
    isPublished: Boolean(c.isPublished),
    instructor: {
      name: instructorName,
      role: instructorRole,
    },
    instructorName,
    instructorRole,
    duration: c.duration || '',
    price: Number(c.price) || 0,
    thumbnail: c.thumbnail || '',
    videoUrl: resolvedVideoUrl,
    videoId: resolvedVideoId,
    embedUrl: toYouTubeNoCookieEmbedUrl(resolvedVideoId),
    quizPassMarks: Number(c.quizPassMarks) || 9,
    quizTotalQuestions: Number(c.quizTotalQuestions) || 10,
    quizCount,
    status: c.status,
    startDate: c.startDate ?? null,
    endDate: c.endDate ?? null,
    modules: sortedModules,
  };
}

/**
 * Public API: Lists published, non-archived courses with curriculum details (never leaks quiz answers).
 */
export async function listPublicCourses(req: Request, res: Response): Promise<void> {
  try {
    const filter: Record<string, unknown> = {
      delete_status: 0,
      isPublished: true,
      status: { $ne: 'Archived' },
    };

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const track = typeof req.query.track === 'string' ? req.query.track.trim() : '';
    const level =
      typeof req.query.level === 'string'
        ? req.query.level.trim()
        : typeof req.query.difficulty === 'string'
          ? req.query.difficulty.trim()
          : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    if (category && (COURSE_CATEGORIES as readonly string[]).includes(category)) {
      filter.category = category;
    }
    if (track) {
      filter.track = track;
    }
    if (level && (COURSE_DIFFICULTIES as readonly string[]).includes(level)) {
      filter.difficulty = level;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { courseId: regex },
        { slug: regex },
        { courseName: regex },
        { description: regex },
        { track: regex },
      ];
    }

    const courses = await Course.find(filter)
      .populate('trainer', 'fullName handlingSubject')
      .select(
        'courseId slug courseName category track level difficulty description instructorName instructorRole thumbnail videoUrl videoId price duration startDate endDate status isPublished quizPassMarks quizTotalQuestions modules quiz.questionId trainer'
      )
      .sort({ courseId: 1 })
      .lean();

    res.json({
      success: true,
      data: courses.map(formatPublicCourse),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load courses.',
    });
  }
}

/**
 * Public API: Returns a single published, non-archived course by slug, courseId, or MongoDB _id.
 */
export async function getPublicCourseById(req: Request, res: Response): Promise<void> {
  try {
    const param = String(req.params.courseId || '').trim();
    if (!param) {
      res.status(400).json({ success: false, message: 'Course identifier is required.' });
      return;
    }

    const orCriteria: Record<string, unknown>[] = [
      { slug: param.toLowerCase() },
      { courseId: param },
    ];
    if (mongoose.Types.ObjectId.isValid(param)) {
      orCriteria.push({ _id: param });
    }

    const course = await Course.findOne({
      delete_status: 0,
      isPublished: true,
      status: { $ne: 'Archived' },
      $or: orCriteria,
    })
      .populate('trainer', 'fullName handlingSubject')
      .select(
        'courseId slug courseName category track level difficulty description instructorName instructorRole thumbnail videoUrl videoId price duration startDate endDate status isPublished quizPassMarks quizTotalQuestions modules quiz.questionId trainer'
      )
      .lean();

    if (!course) {
      res.status(404).json({ success: false, message: 'Published course not found.' });
      return;
    }

    res.json({
      success: true,
      data: formatPublicCourse(course),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load course details.',
    });
  }
}

/**
 * Legacy Public API: Direct guest registration endpoint (kept for backward compatibility).
 */
export async function publicStudentRegister(req: Request, res: Response): Promise<void> {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const learningMode = req.body.learningMode;
    const courseId = typeof req.body.courseId === 'string' ? req.body.courseId : '';
    const address = typeof req.body.address === 'string' ? req.body.address : '';

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name is required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Valid email is required.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ success: false, message: 'Valid phone number is required.' });
      return;
    }
    if (!['Online', 'Offline'].includes(learningMode)) {
      res.status(400).json({ success: false, message: 'Learning mode must be Online or Offline.' });
      return;
    }
    if (!courseId) {
      res.status(400).json({ success: false, message: 'Course selection is required.' });
      return;
    }

    const { student } = await registerStudentRecord({
      fullName,
      email,
      phone,
      learningMode,
      courseId,
      source: 'Public Website',
      address,
    });

    res.status(201).json({
      success: true,
      message: 'Registration received and recorded successfully.',
      data: {
        studentId: student.studentId,
        fullName: student.fullName,
        email: student.email,
        learningMode: student.learningMode,
        registrationDate: student.registrationDate,
      },
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : 'Registration failed.',
    });
  }
}

/**
 * Student Auth Required: POST /api/public/enroll
 * Enrolls the logged-in student into a published course and records a Payment when price > 0.
 */
export async function enrollInCourse(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const rawCourseId =
      typeof req.body.courseId === 'string' ? req.body.courseId.trim() : '';
    if (!rawCourseId) {
      res.status(400).json({ success: false, message: 'courseId is required.' });
      return;
    }

    const course: any = await resolvePublicCourse(rawCourseId, false);
    if (!course) {
      res.status(404).json({ success: false, message: 'Published course not found.' });
      return;
    }

    const existingEnrollment = await CourseEnrollment.findOne({
      student: req.student!._id,
      course: course._id,
    });

    if (existingEnrollment && existingEnrollment.delete_status === 0) {
      res.status(409).json({
        success: false,
        message: 'You are already enrolled in this course.',
      });
      return;
    }

    const coursePrice = Number(course.price) || 0;
    const allowedMethods = ['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'];
    const paymentMethod =
      typeof req.body.paymentMethod === 'string' && allowedMethods.includes(req.body.paymentMethod)
        ? req.body.paymentMethod
        : 'UPI';
    const transactionReference =
      typeof req.body.transactionReference === 'string'
        ? req.body.transactionReference.trim().slice(0, 120)
        : '';
    const notes =
      typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '';

    const rawAmountPaid = req.body.amountPaid;
    const amountPaid =
      rawAmountPaid === undefined || rawAmountPaid === null || rawAmountPaid === ''
        ? coursePrice
        : Number(rawAmountPaid);

    if (coursePrice > 0) {
      if (Number.isNaN(amountPaid) || amountPaid < 0 || amountPaid > coursePrice) {
        res.status(400).json({
          success: false,
          message: `amountPaid must be between 0 and ${coursePrice}.`,
        });
        return;
      }
    }

    let enrollment;
    if (existingEnrollment && existingEnrollment.delete_status === 1) {
      existingEnrollment.delete_status = 0;
      existingEnrollment.enrolledAt = new Date();
      existingEnrollment.totalCourseFee = coursePrice;
      existingEnrollment.trainer = course.trainer?._id ?? course.trainer ?? null;
      existingEnrollment.progressPercentage = 0;
      existingEnrollment.completedTopicIds = [];
      existingEnrollment.completionStatus = 'Not Started';
      existingEnrollment.completionDate = null;
      enrollment = await existingEnrollment.save();
    } else {
      enrollment = await CourseEnrollment.create({
        student: req.student!._id,
        course: course._id,
        trainer: course.trainer?._id ?? course.trainer ?? null,
        enrolledAt: new Date(),
        startDate: course.startDate ?? null,
        endDate: course.endDate ?? null,
        progressPercentage: 0,
        completedTopicIds: [],
        completionStatus: 'Not Started',
        totalCourseFee: coursePrice,
        delete_status: 0,
      });
    }

    // Set primary student.course if not yet assigned
    await Student.updateOne(
      { _id: req.student!._id, course: null },
      { $set: { course: course._id } }
    );

    let payment: any = null;
    if (coursePrice > 0) {
      const balanceAmount = Math.max(0, coursePrice - amountPaid);
      const paymentStatus =
        balanceAmount === 0 ? 'Paid' : amountPaid > 0 ? 'Partially Paid' : 'Pending';
      const paymentId = await generateNextId(Payment, 'paymentId', 'PAY-', 1001, 4);

      const createdPayment = await Payment.create({
        paymentId,
        student: req.student!._id,
        course: course._id,
        totalCourseFee: coursePrice,
        amountPaid,
        balanceAmount,
        paymentDate: new Date(),
        paymentMethod,
        paymentStatus,
        transactionReference,
        notes: notes || 'LearnSphere student self-enrollment',
      });
      payment = createdPayment.toObject();
    }

    res.status(201).json({
      success: true,
      message: `Enrolled successfully in ${course.courseName}.`,
      data: {
        enrollment: enrollment.toObject(),
        payment,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Enrollment failed.',
    });
  }
}

/**
 * Student Auth Required: PATCH /api/public/enrollments/:courseId/progress
 * Recomputes enrollment progress percentage & completionStatus from completedTopicIds on the server.
 */
export async function updateStudentCourseProgress(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const course: any = await resolvePublicCourse(req.params.courseId, true);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    let nextCompletedIds: string[] = [];
    if (Array.isArray(req.body.completedTopicIds)) {
      nextCompletedIds = req.body.completedTopicIds.map((v: unknown) => String(v || '').trim());
    } else if (typeof req.body.topicId === 'string' && req.body.topicId.trim()) {
      const existing = await CourseEnrollment.findOne({
        student: req.student!._id,
        course: course._id,
        delete_status: 0,
      })
        .select('completedTopicIds')
        .lean();

      if (!existing) {
        res.status(404).json({ success: false, message: 'Enrollment record not found.' });
        return;
      }

      const currentSet = new Set<string>(
        Array.isArray((existing as any).completedTopicIds)
          ? (existing as any).completedTopicIds
          : []
      );
      const tid = req.body.topicId.trim();
      const shouldComplete = req.body.completed !== false;
      if (shouldComplete) {
        currentSet.add(tid);
      } else {
        currentSet.delete(tid);
      }
      nextCompletedIds = Array.from(currentSet);
    } else {
      res.status(400).json({
        success: false,
        message: 'completedTopicIds array (or topicId) is required.',
      });
      return;
    }

    const result = await recalculateEnrollmentTopicProgress(
      req.student!._id,
      course._id,
      nextCompletedIds
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update course progress.';
    const status = msg.includes('not found') ? 404 : 400;
    res.status(status).json({
      success: false,
      message: msg,
    });
  }
}

/**
 * Student Auth Required: GET /api/public/courses/:courseId/quiz
 * Unlocks only at 100% topic completion. Returns shuffled questions & options with ZERO answers.
 */
export async function getStudentQuiz(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const course: any = await resolvePublicCourse(req.params.courseId, false);
    if (!course) {
      res.status(404).json({ success: false, message: 'Published course not found.' });
      return;
    }

    const quizSession = await createShuffledQuizAttempt(req.student!._id, course._id);
    res.json({
      success: true,
      data: quizSession,
    });
  } catch (err: any) {
    res.status(err?.status || 500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load quiz.',
    });
  }
}

/**
 * Student Auth Required: POST /api/public/courses/:courseId/quiz/submit
 * Strictly grades the attempt on the server and auto-issues one-time Certificate on pass.
 */
export async function submitStudentQuiz(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const course: any = await resolvePublicCourse(req.params.courseId, false);
    if (!course) {
      res.status(404).json({ success: false, message: 'Published course not found.' });
      return;
    }

    const attemptId =
      typeof req.body.attemptId === 'string' ? req.body.attemptId.trim() : '';
    const answers = Array.isArray(req.body.answers) ? req.body.answers : [];

    if (!attemptId) {
      res.status(400).json({ success: false, message: 'attemptId is required.' });
      return;
    }

    const result = await gradeAndSubmitQuizAttempt(
      req.student!._id,
      course._id,
      attemptId,
      answers
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    res.status(err?.status || 500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to submit quiz.',
    });
  }
}

/**
 * Student Auth Required: GET /api/public/certificates/me
 */
export async function listMyCertificates(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const certs = await Certificate.find({ student: req.student!._id })
      .populate('course', 'courseId slug courseName category track')
      .sort({ issuedAt: -1 })
      .lean();

    res.json({
      success: true,
      data: certs.map((c: any) => ({ ...c, _id: String(c._id) })),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to fetch certificates.',
    });
  }
}

/**
 * Student Auth Required: GET /api/public/doubts
 */
export async function listMyDoubts(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { student: req.student!._id };
    const rawCourseId =
      typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';

    if (rawCourseId) {
      const course: any = await resolvePublicCourse(rawCourseId, true);
      if (!course) {
        res.json({ success: true, data: [] });
        return;
      }
      filter.course = course._id;
    }

    const doubts = await Doubt.find(filter)
      .populate('course', 'courseId slug courseName instructorName')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: doubts.map((d: any) => ({ ...d, _id: String(d._id) })),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load doubts.',
    });
  }
}

/**
 * Student Auth Required: POST /api/public/doubts
 */
export async function createDoubt(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const rawCourseId =
      typeof req.body.courseId === 'string' ? req.body.courseId.trim() : '';
    const moduleId =
      typeof req.body.moduleId === 'string' ? req.body.moduleId.trim() : '';
    const moduleTitle =
      typeof req.body.moduleTitle === 'string' ? req.body.moduleTitle.trim() : '';
    const topicId =
      typeof req.body.topicId === 'string' ? req.body.topicId.trim() : '';
    const topicTitle =
      typeof req.body.topicTitle === 'string' ? req.body.topicTitle.trim() : '';
    const subject = typeof req.body.subject === 'string' ? req.body.subject.trim() : '';
    const rawQuestion =
      typeof req.body.question === 'string'
        ? req.body.question
        : typeof req.body.message === 'string'
          ? req.body.message
          : '';
    const question = rawQuestion.trim();
    const attachmentUrl =
      typeof req.body.attachmentUrl === 'string' ? req.body.attachmentUrl.trim() : '';
    const attachmentName =
      typeof req.body.attachmentName === 'string' ? req.body.attachmentName.trim() : '';

    if (!rawCourseId) {
      res.status(400).json({ success: false, message: 'courseId is required.' });
      return;
    }
    if (question.length < 5) {
      res.status(400).json({
        success: false,
        message: 'Question must be at least 5 characters.',
      });
      return;
    }

    if (attachmentUrl) {
      let validAttachment = false;
      if (attachmentUrl.startsWith('/') && !attachmentUrl.startsWith('//')) {
        validAttachment = true;
      } else {
        try {
          const parsed = new URL(attachmentUrl);
          validAttachment = parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          validAttachment = false;
        }
      }
      if (!validAttachment) {
        res.status(400).json({
          success: false,
          message: 'Attachment URL must use http(s):// or a valid relative path.',
        });
        return;
      }
    }

    const course: any = await resolvePublicCourse(rawCourseId, false);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    const enrolled = await CourseEnrollment.exists({
      student: req.student!._id,
      course: course._id,
      delete_status: 0,
    });
    if (!enrolled) {
      res.status(403).json({
        success: false,
        message: 'You must be enrolled in this course to post a doubt.',
      });
      return;
    }

    // Resolve moduleTitle/topicTitle from course curriculum if only IDs were sent
    let resolvedModuleTitle = moduleTitle;
    let resolvedTopicTitle = topicTitle;
    if (Array.isArray(course.modules)) {
      for (const mod of course.modules) {
        if (moduleId && mod.moduleId === moduleId && !resolvedModuleTitle) {
          resolvedModuleTitle = mod.title || '';
        }
        if (topicId && Array.isArray(mod.topics)) {
          const matchedTopic = mod.topics.find((t: any) => t.topicId === topicId);
          if (matchedTopic) {
            if (!resolvedTopicTitle) resolvedTopicTitle = matchedTopic.title || '';
            if (!resolvedModuleTitle) resolvedModuleTitle = mod.title || '';
          }
        }
      }
    }

    const year = new Date().getFullYear();
    const doubtId = await generateNextId(Doubt, 'doubtId', `DBT-${year}-`, 1, 4);

    const doubt = await Doubt.create({
      doubtId,
      student: req.student!._id,
      course: course._id,
      moduleId,
      moduleTitle: resolvedModuleTitle,
      topicId,
      topicTitle: resolvedTopicTitle,
      subject,
      question,
      attachmentUrl,
      attachmentName,
      status: 'Pending',
      replies: [],
    });

    res.status(201).json({
      success: true,
      message: 'Doubt submitted to your course instructor.',
      data: doubt.toObject(),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to create doubt.',
    });
  }
}

/**
 * Student Auth Required: POST /api/public/doubts/:id/reply
 */
export async function replyToMyDoubt(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ success: false, message: 'Reply message is required.' });
      return;
    }

    const doubt = await Doubt.findOne({
      _id: req.params.id,
      student: req.student!._id,
    });
    if (!doubt) {
      res.status(404).json({ success: false, message: 'Doubt not found.' });
      return;
    }

    doubt.replies.push({
      authorType: 'student',
      authorId: req.student!._id,
      authorName: req.student!.fullName,
      message,
      createdAt: new Date(),
    });
    if (doubt.status === 'Answered' || doubt.status === 'Resolved') {
      doubt.status = 'Pending';
    }
    await doubt.save();

    res.json({
      success: true,
      message: 'Follow-up reply posted.',
      data: doubt.toObject(),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to reply to doubt.',
    });
  }
}

/**
 * Student Auth Required: POST /api/public/attendance/login
 * Automatically records daily Online attendance using authenticated Student JWT identity.
 */
export async function recordOnlineLoginAttendance(
  req: StudentAuthRequest,
  res: Response
): Promise<void> {
  try {
    const sessionId =
      typeof req.body.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const requestedCourseId =
      typeof req.body.courseId === 'string' ? req.body.courseId.trim() : '';

    const student = await Student.findOne({
      _id: req.student!._id,
      delete_status: 0,
    });

    if (!student) {
      res.status(401).json({
        success: false,
        message: 'Student identity verification failed.',
      });
      return;
    }

    if (student.learningMode !== 'Online') {
      res.status(400).json({
        success: false,
        message: 'Auto-login attendance applies only to Online mode students.',
      });
      return;
    }

    let targetCourseId = student.course;
    if (requestedCourseId) {
      const courseDoc: any = await resolvePublicCourse(requestedCourseId, true);
      if (courseDoc) {
        const isEnrolled = await CourseEnrollment.exists({
          student: student._id,
          course: courseDoc._id,
          delete_status: 0,
        });
        if (isEnrolled) {
          targetCourseId = courseDoc._id;
        }
      }
    }

    if (!targetCourseId) {
      const firstEnrollment = await CourseEnrollment.findOne({
        student: student._id,
        delete_status: 0,
      })
        .sort({ enrolledAt: -1 })
        .select('course')
        .lean();
      targetCourseId = (firstEnrollment as any)?.course ?? null;
    }

    if (!targetCourseId) {
      res.status(400).json({
        success: false,
        message: 'Enroll in a course before recording course login attendance.',
      });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);

    const existing = await StudentAttendance.findOne({
      student: student._id,
      course: targetCourseId,
      date: today,
    });

    if (existing) {
      res.json({
        success: true,
        alreadyRecorded: true,
        message: 'Daily attendance already recorded for today.',
        data: existing,
      });
      return;
    }

    const record = await StudentAttendance.create({
      student: student._id,
      course: targetCourseId,
      date: today,
      loginTimestamp: new Date(),
      status: 'Present',
      markingMethod: 'Auto-Login',
      learningMode: 'Online',
      sessionId: sessionId || `SES-${Date.now()}`,
      remarks: 'Recorded automatically on portal login',
    });

    res.status(201).json({
      success: true,
      alreadyRecorded: false,
      message: 'Online login attendance recorded.',
      data: record,
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && (err as any).code === 11000) {
      res.json({
        success: true,
        alreadyRecorded: true,
        message: 'Daily attendance already recorded for today.',
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to record attendance.',
    });
  }
}
