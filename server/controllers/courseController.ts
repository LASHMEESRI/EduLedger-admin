import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import {
  ACTIVE_COURSE_STATUSES,
  Course,
  COURSE_CATEGORIES,
  COURSE_DIFFICULTIES,
  COURSE_STATUSES,
} from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { Payment } from '../models/Payment.ts';
import { Staff } from '../models/Staff.ts';
import { generateNextId } from '../utils/idGenerator.ts';
import {
  DEFAULT_COURSE_VIDEO_ID,
  DEFAULT_COURSE_VIDEO_URL,
  isValidCourseVideoUrl,
  normalizeCourseVideo,
} from '../utils/youtube.ts';

function isValidSafeThumbnailUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyCourseTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function normalizeAndValidateModules(rawModules: unknown) {
  if (rawModules === undefined) return { ok: true as const, modules: undefined };
  if (!Array.isArray(rawModules)) {
    return { ok: false as const, error: 'Modules must be an array.' };
  }

  const seenModuleIds = new Set<string>();
  const normalizedModules = [];

  for (let mIdx = 0; mIdx < rawModules.length; mIdx++) {
    const mod = rawModules[mIdx] as Record<string, unknown> | null;
    if (!mod || typeof mod !== 'object') {
      return { ok: false as const, error: `Module #${mIdx + 1} is invalid.` };
    }

    const title = typeof mod.title === 'string' ? mod.title.trim() : '';
    if (!title) {
      return {
        ok: false as const,
        error: `Module #${mIdx + 1} requires a module title.`,
      };
    }

    const rawModId = typeof mod.moduleId === 'string' ? mod.moduleId.trim() : '';
    const moduleId = rawModId || `MOD-${mIdx + 1}`;
    if (seenModuleIds.has(moduleId)) {
      return {
        ok: false as const,
        error: `Duplicate Module ID "${moduleId}" within course.`,
      };
    }
    seenModuleIds.add(moduleId);

    const description = typeof mod.description === 'string' ? mod.description.trim() : '';
    const parsedOrder = Number(mod.order);
    const order = Number.isInteger(parsedOrder) && parsedOrder >= 1 ? parsedOrder : mIdx + 1;

    const rawTopics = Array.isArray(mod.topics) ? mod.topics : [];
    const seenTopicIds = new Set<string>();
    const normalizedTopics = [];

    for (let tIdx = 0; tIdx < rawTopics.length; tIdx++) {
      const topic = rawTopics[tIdx] as Record<string, unknown> | null;
      if (!topic || typeof topic !== 'object') {
        return {
          ok: false as const,
          error: `Module "${title}" topic #${tIdx + 1} is invalid.`,
        };
      }

      const topicTitle = typeof topic.title === 'string' ? topic.title.trim() : '';
      if (!topicTitle) {
        return {
          ok: false as const,
          error: `Module "${title}" topic #${tIdx + 1} requires a topic title.`,
        };
      }

      const rawTopicId = typeof topic.topicId === 'string' ? topic.topicId.trim() : '';
      const topicId = rawTopicId || `TOP-${mIdx + 1}-${tIdx + 1}`;
      if (seenTopicIds.has(topicId)) {
        return {
          ok: false as const,
          error: `Duplicate Topic ID "${topicId}" inside module "${title}".`,
        };
      }
      seenTopicIds.add(topicId);

      const duration = typeof topic.duration === 'string' ? topic.duration.trim() : '';
      const summary = typeof topic.summary === 'string' ? topic.summary.trim() : '';
      const rawTopicVideoUrl = typeof topic.videoUrl === 'string' ? topic.videoUrl.trim() : '';
      if (rawTopicVideoUrl && !isValidCourseVideoUrl(rawTopicVideoUrl)) {
        return {
          ok: false as const,
          error: `Topic "${topicTitle}" video URL must be a valid YouTube link.`,
        };
      }
      const parsedTopicOrder = Number(topic.order);
      const topicOrder =
        Number.isInteger(parsedTopicOrder) && parsedTopicOrder >= 1 ? parsedTopicOrder : tIdx + 1;

      // Study Notes (accept object or plain string entries)
      const rawNotes = Array.isArray(topic.studyNotes) ? topic.studyNotes : [];
      const studyNotes = [];
      for (let nIdx = 0; nIdx < rawNotes.length; nIdx++) {
        const note = rawNotes[nIdx] as Record<string, unknown> | string | null;
        if (typeof note === 'string') {
          const text = note.trim();
          if (!text) continue;
          studyNotes.push({
            noteId: `NOTE-${mIdx + 1}-${tIdx + 1}-${nIdx + 1}`,
            title: `Study Note ${nIdx + 1}`,
            content: text,
          });
          continue;
        }
        if (!note || typeof note !== 'object') continue;
        const noteTitle = typeof note.title === 'string' ? note.title.trim() : '';
        const noteContent = typeof note.content === 'string' ? note.content.trim() : '';
        if (!noteTitle || !noteContent) {
          return {
            ok: false as const,
            error: `Study note #${nIdx + 1} in topic "${topicTitle}" requires both a title and content.`,
          };
        }
        const noteId =
          typeof note.noteId === 'string' && note.noteId.trim()
            ? note.noteId.trim()
            : `NOTE-${mIdx + 1}-${tIdx + 1}-${nIdx + 1}`;
        studyNotes.push({ noteId, title: noteTitle, content: noteContent });
      }

      // Key Concepts
      const rawConcepts = Array.isArray(topic.keyConcepts) ? topic.keyConcepts : [];
      const keyConcepts = [];
      for (let cIdx = 0; cIdx < rawConcepts.length; cIdx++) {
        const concept = rawConcepts[cIdx] as Record<string, unknown> | string | null;
        if (typeof concept === 'string') {
          const text = concept.trim();
          if (!text) continue;
          keyConcepts.push({
            conceptId: `CON-${mIdx + 1}-${tIdx + 1}-${cIdx + 1}`,
            title: '',
            content: text,
          });
          continue;
        }
        if (!concept || typeof concept !== 'object') continue;
        const conceptTitle = typeof concept.title === 'string' ? concept.title.trim() : '';
        const conceptContent = typeof concept.content === 'string' ? concept.content.trim() : '';
        if (!conceptContent) {
          return {
            ok: false as const,
            error: `Key concept #${cIdx + 1} in topic "${topicTitle}" requires content.`,
          };
        }
        const conceptId =
          typeof concept.conceptId === 'string' && concept.conceptId.trim()
            ? concept.conceptId.trim()
            : `CON-${mIdx + 1}-${tIdx + 1}-${cIdx + 1}`;
        keyConcepts.push({ conceptId, title: conceptTitle, content: conceptContent });
      }

      // Practical Examples (plural array + singular practicalExample compatibility)
      const rawExamples = Array.isArray(topic.practicalExamples) ? topic.practicalExamples : [];
      const practicalExamples = [];
      for (let eIdx = 0; eIdx < rawExamples.length; eIdx++) {
        const ex = rawExamples[eIdx] as Record<string, unknown> | null;
        if (!ex || typeof ex !== 'object') continue;
        const exTitle = typeof ex.title === 'string' ? ex.title.trim() : '';
        const exContent = typeof ex.content === 'string' ? ex.content.trim() : '';
        if (!exTitle || !exContent) {
          return {
            ok: false as const,
            error: `Practical example #${eIdx + 1} in topic "${topicTitle}" requires both a title and explanation.`,
          };
        }
        const exampleId =
          typeof ex.exampleId === 'string' && ex.exampleId.trim()
            ? ex.exampleId.trim()
            : `EX-${mIdx + 1}-${tIdx + 1}-${eIdx + 1}`;
        practicalExamples.push({ exampleId, title: exTitle, content: exContent });
      }

      const rawSingleEx = topic.practicalExample as Record<string, unknown> | null | undefined;
      let practicalExample: { label: string; content: string } | undefined;
      if (rawSingleEx && typeof rawSingleEx === 'object') {
        const label = typeof rawSingleEx.label === 'string' ? rawSingleEx.label.trim() : '';
        const content = typeof rawSingleEx.content === 'string' ? rawSingleEx.content.trim() : '';
        if (label || content) {
          practicalExample = { label: label || 'Example', content };
          if (practicalExamples.length === 0 && content) {
            practicalExamples.push({
              exampleId: `EX-${mIdx + 1}-${tIdx + 1}-1`,
              title: label || 'Practical Example',
              content,
            });
          }
        }
      } else if (practicalExamples.length > 0) {
        practicalExample = {
          label: practicalExamples[0].title,
          content: practicalExamples[0].content,
        };
      }

      // Topic Resources (PDF, Document, External Link)
      const rawResources = Array.isArray(topic.resources) ? topic.resources : [];
      const resources = [];
      for (let rIdx = 0; rIdx < rawResources.length; rIdx++) {
        const resItem = rawResources[rIdx] as Record<string, unknown> | null;
        if (!resItem || typeof resItem !== 'object') continue;
        const resTitle = typeof resItem.title === 'string' ? resItem.title.trim() : '';
        const resUrl = typeof resItem.url === 'string' ? resItem.url.trim() : '';
        const resType = ['PDF', 'Document', 'Link'].includes(String(resItem.type))
          ? (String(resItem.type) as 'PDF' | 'Document' | 'Link')
          : 'Link';
        if (!resTitle || !resUrl) {
          return {
            ok: false as const,
            error: `Resource #${rIdx + 1} in topic "${topicTitle}" requires both a title and URL.`,
          };
        }
        if (!isValidSafeThumbnailUrl(resUrl)) {
          return {
            ok: false as const,
            error: `Resource "${resTitle}" URL must use http(s):// or a valid relative path.`,
          };
        }
        const resourceId =
          typeof resItem.resourceId === 'string' && resItem.resourceId.trim()
            ? resItem.resourceId.trim()
            : `RES-${mIdx + 1}-${tIdx + 1}-${rIdx + 1}`;
        resources.push({ resourceId, title: resTitle, type: resType, url: resUrl });
      }

      normalizedTopics.push({
        topicId,
        title: topicTitle,
        duration,
        summary,
        videoUrl: rawTopicVideoUrl,
        order: topicOrder,
        studyNotes,
        keyConcepts,
        practicalExample,
        practicalExamples,
        resources,
      });
    }

    normalizedTopics.sort((a, b) => a.order - b.order);
    normalizedTopics.forEach((t, idx) => {
      t.order = idx + 1;
    });

    normalizedModules.push({
      moduleId,
      title,
      description,
      order,
      topics: normalizedTopics,
    });
  }

  normalizedModules.sort((a, b) => a.order - b.order);
  normalizedModules.forEach((m, idx) => {
    m.order = idx + 1;
  });

  return { ok: true as const, modules: normalizedModules };
}

export function normalizeAndValidateQuiz(rawQuiz: unknown) {
  if (rawQuiz === undefined) return { ok: true as const, quiz: undefined };
  if (!Array.isArray(rawQuiz)) {
    return { ok: false as const, error: 'Quiz must be an array of MCQ questions.' };
  }

  const seenIds = new Set<string>();
  const normalizedQuiz = [];

  for (let i = 0; i < rawQuiz.length; i++) {
    const item = rawQuiz[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return { ok: false as const, error: `Quiz question #${i + 1} is invalid.` };
    }

    const question = typeof item.question === 'string' ? item.question.trim() : '';
    if (!question) {
      return { ok: false as const, error: `Quiz question #${i + 1} requires question text.` };
    }

    const rawQId = typeof item.questionId === 'string' ? item.questionId.trim() : '';
    const questionId = rawQId || `Q-${i + 1}`;
    if (seenIds.has(questionId)) {
      return { ok: false as const, error: `Duplicate Quiz Question ID "${questionId}".` };
    }
    seenIds.add(questionId);

    const rawOpts = Array.isArray(item.options) ? item.options : [];
    const options = rawOpts.map((o) => (typeof o === 'string' ? o.trim() : ''));
    if (options.length !== 4 || options.some((o) => !o)) {
      return {
        ok: false as const,
        error: `Quiz question #${i + 1} must contain exactly 4 non-empty options.`,
      };
    }

    const correctIndex = Number(item.correctIndex);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return {
        ok: false as const,
        error: `Quiz question #${i + 1} correctIndex must be an integer between 0 and 3.`,
      };
    }

    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';

    normalizedQuiz.push({
      questionId,
      question,
      options,
      correctIndex,
      explanation,
    });
  }

  return { ok: true as const, quiz: normalizedQuiz };
}

function validateCoursePublishReadiness(
  modules: any[],
  quiz: any[],
  quizTotalQuestions = 10
): string | null {
  if (!Array.isArray(modules) || modules.length < 1) {
    return 'Cannot publish course: at least 1 module with curriculum content is required.';
  }
  const expectedQuizCount = quizTotalQuestions === 10 ? 10 : 10;
  if (!Array.isArray(quiz) || quiz.length !== expectedQuizCount) {
    return `Cannot publish course: exactly ${expectedQuizCount} valid MCQ quiz questions are required (currently ${Array.isArray(quiz) ? quiz.length : 0}).`;
  }
  return null;
}

function enrichCourseDefaults(c: any, countsOverride?: { moduleCount: number; topicCount: number; quizCount: number }) {
  const hasModulesArray = Array.isArray(c.modules);
  const sortedModules = hasModulesArray
    ? [...c.modules]
        .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
        .map((m: any, mIdx: number) => ({
          ...m,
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
                      ? { label: practicalExamples[0].title, content: practicalExamples[0].content }
                      : undefined;
                  return {
                    ...t,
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
        }))
    : undefined;

  const totalTopics =
    countsOverride?.topicCount ??
    (sortedModules ? sortedModules.reduce((acc, m) => acc + m.topics.length, 0) : 0);

  const resolvedVideo = normalizeCourseVideo(c.videoUrl);
  const level = c.level || c.difficulty || 'Beginner';

  const result: Record<string, unknown> = {
    ...c,
    slug: c.slug || undefined,
    track: c.track || 'Foundation Skills',
    level,
    difficulty: level,
    isPublished: Boolean(c.isPublished),
    videoUrl: c.videoUrl ? c.videoUrl : DEFAULT_COURSE_VIDEO_URL,
    videoId: c.videoId || resolvedVideo.videoId || DEFAULT_COURSE_VIDEO_ID,
    quizPassMarks: Number(c.quizPassMarks) || 9,
    quizTotalQuestions: Number(c.quizTotalQuestions) || 10,
    instructorName: c.instructorName || c.trainer?.fullName || '',
    instructorRole: c.instructorRole || c.trainer?.handlingSubject || '',
    thumbnail: c.thumbnail || '',
    moduleCount: countsOverride?.moduleCount ?? (sortedModules ? sortedModules.length : 0),
    topicCount: totalTopics,
    quizCount: countsOverride?.quizCount ?? (Array.isArray(c.quiz) ? c.quiz.length : 0),
  };

  if (sortedModules !== undefined) {
    result.modules = sortedModules;
  }
  if (Array.isArray(c.quiz)) {
    result.quiz = c.quiz;
  }

  return result;
}

export async function getNextCourseId(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const courseId = await generateNextId(Course, 'courseId', 'CRS-', 101, 3);
    res.json({ success: true, data: { courseId } });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to generate next course ID.',
    });
  }
}

export async function listCourses(req: AuthRequest, res: Response): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const deletedParam =
      status === 'Archived' ? 1 : req.query.deleted === '1' ? 1 : 0;
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const track = typeof req.query.track === 'string' ? req.query.track : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : '';
    const reassignmentOnly = req.query.reassignmentRequired === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 0;
    const limit = limitParam > 0 ? Math.min(200, limitParam) : 0;

    const filter: Record<string, unknown> = { delete_status: deletedParam };
    if (category && (COURSE_CATEGORIES as readonly string[]).includes(category)) {
      filter.category = category;
    }
    if (track && track !== 'All') {
      filter.track = track;
    }
    if (difficulty && (COURSE_DIFFICULTIES as readonly string[]).includes(difficulty)) {
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        { $or: [{ difficulty }, { level: difficulty }] },
      ];
    }
    if (status && status !== 'Archived' && (ACTIVE_COURSE_STATUSES as readonly string[]).includes(status)) {
      filter.status = status;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { courseId: regex },
        { slug: regex },
        { courseName: regex },
        { description: regex },
        { track: regex },
        { instructorName: regex },
      ];
    }

    // Exclude heavy modules & quiz payloads from listCourses query, fetch lightweight counts separately
    const [courses, countsAgg, enrollments, payments] = await Promise.all([
      Course.find(filter)
        .select('-modules -quiz')
        .populate('trainer', 'staffId fullName handlingSubject employmentStatus delete_status resignedAt')
        .sort({ courseId: 1 })
        .lean(),
      Course.aggregate([
        { $match: filter },
        {
          $project: {
            moduleCount: { $size: { $ifNull: ['$modules', []] } },
            topicCount: {
              $reduce: {
                input: { $ifNull: ['$modules', []] },
                initialValue: 0,
                in: { $add: ['$$value', { $size: { $ifNull: ['$$this.topics', []] } }] },
              },
            },
            quizCount: { $size: { $ifNull: ['$quiz', []] } },
          },
        },
      ]),
      CourseEnrollment.find({ delete_status: 0 }).lean(),
      Payment.find({}).lean(),
    ]);

    const countsByCourse = new Map<string, { moduleCount: number; topicCount: number; quizCount: number }>();
    for (const row of countsAgg as any[]) {
      countsByCourse.set(String(row._id), {
        moduleCount: Number(row.moduleCount) || 0,
        topicCount: Number(row.topicCount) || 0,
        quizCount: Number(row.quizCount) || 0,
      });
    }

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

    let enriched = courses.map((rawCourse: any) => {
      const cid = String(rawCourse._id);
      const counts = countsByCourse.get(cid) ?? { moduleCount: 0, topicCount: 0, quizCount: 0 };
      const c = enrichCourseDefaults(rawCourse, counts);
      const stats = enrollmentStats.get(cid) ?? {
        total: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
      };
      const totalCollected = collectedByCourse.get(cid) ?? 0;
      const expectedTotal = stats.total * (Number(c.price) || 0);
      const trainerIsResigned = Boolean(
        rawCourse.trainer &&
          (rawCourse.trainer.delete_status === 1 || rawCourse.trainer.employmentStatus === 'Resigned')
      );
      const needsTrainerReassignment = Boolean(rawCourse.reassignmentRequired || trainerIsResigned);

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

    const normalized = enrichCourseDefaults(course);

    res.json({
      success: true,
      data: {
        ...normalized,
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
    const rawCourseName =
      typeof req.body.courseName === 'string'
        ? req.body.courseName
        : typeof req.body.title === 'string'
        ? req.body.title
        : '';
    const courseName = rawCourseName.trim();
    const rawCourseId = typeof req.body.courseId === 'string' ? req.body.courseId.trim() : '';
    const rawSlug = typeof req.body.slug === 'string' ? slugifyCourseTitle(req.body.slug) : '';
    const category = req.body.category;
    const track =
      typeof req.body.track === 'string' && req.body.track.trim()
        ? req.body.track.trim()
        : 'Foundation Skills';
    const level = req.body.level || req.body.difficulty || 'Beginner';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const price = req.body.price !== undefined ? Number(req.body.price) : 0;
    const duration = typeof req.body.duration === 'string' ? req.body.duration.trim() : '';
    const thumbnail = typeof req.body.thumbnail === 'string' ? req.body.thumbnail.trim() : '';
    const rawVideoUrl = typeof req.body.videoUrl === 'string' ? req.body.videoUrl.trim() : '';
    const rawStatus = req.body.status;
    const status = (COURSE_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : 'Upcoming';
    const startDate = req.body.startDate ? new Date(req.body.startDate) : null;
    const endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    const trainerId = req.body.trainer || null;
    const isPublished = Boolean(req.body.isPublished);
    const quizPassMarks =
      req.body.quizPassMarks !== undefined ? Number(req.body.quizPassMarks) : 9;
    const quizTotalQuestions =
      req.body.quizTotalQuestions !== undefined ? Number(req.body.quizTotalQuestions) : 10;

    let instructorName =
      typeof req.body.instructorName === 'string' ? req.body.instructorName.trim() : '';
    let instructorRole =
      typeof req.body.instructorRole === 'string' ? req.body.instructorRole.trim() : '';

    if (!courseName) {
      res.status(400).json({ success: false, message: 'Course title is required.' });
      return;
    }
    if (!(COURSE_CATEGORIES as readonly string[]).includes(category)) {
      res.status(400).json({
        success: false,
        message: 'Category must be Technical or Non-Technical.',
      });
      return;
    }
    if (!(COURSE_DIFFICULTIES as readonly string[]).includes(level)) {
      res.status(400).json({
        success: false,
        message: 'Level must be Beginner, Intermediate, or Advanced.',
      });
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      res.status(400).json({
        success: false,
        message: 'Course price must be a non-negative INR amount.',
      });
      return;
    }
    if (!isValidSafeThumbnailUrl(thumbnail)) {
      res.status(400).json({
        success: false,
        message: 'Course thumbnail URL must use http(s):// or a valid relative path.',
      });
      return;
    }
    if (!isValidCourseVideoUrl(rawVideoUrl)) {
      res.status(400).json({
        success: false,
        message: 'Video URL must be a valid YouTube link (youtu.be, youtube.com/watch?v=, or /embed/).',
      });
      return;
    }
    if (
      !Number.isInteger(quizPassMarks) ||
      quizPassMarks < 1 ||
      quizPassMarks > quizTotalQuestions
    ) {
      res.status(400).json({
        success: false,
        message: 'Quiz pass marks must be between 1 and total questions.',
      });
      return;
    }
    if (startDate && Number.isNaN(startDate.getTime())) {
      res.status(400).json({ success: false, message: 'Invalid start date.' });
      return;
    }
    if (endDate && Number.isNaN(endDate.getTime())) {
      res.status(400).json({ success: false, message: 'Invalid end date.' });
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      res.status(400).json({
        success: false,
        message: 'End date cannot precede start date.',
      });
      return;
    }

    const moduleCheck = normalizeAndValidateModules(req.body.modules);
    if (!moduleCheck.ok) {
      res.status(400).json({ success: false, message: moduleCheck.error });
      return;
    }

    const quizCheck = normalizeAndValidateQuiz(req.body.quiz);
    if (!quizCheck.ok) {
      res.status(400).json({ success: false, message: quizCheck.error });
      return;
    }

    const modulesList = moduleCheck.modules ?? [];
    const quizList = quizCheck.quiz ?? [];

    if (isPublished) {
      const publishErr = validateCoursePublishReadiness(modulesList, quizList, quizTotalQuestions);
      if (publishErr) {
        res.status(400).json({ success: false, message: publishErr });
        return;
      }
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
      if (!instructorName) instructorName = trainer.fullName;
      if (!instructorRole) instructorRole = trainer.handlingSubject || 'Course Instructor';
    }

    let courseId = rawCourseId;
    if (courseId) {
      const existingByCode = await Course.findOne({ courseId }).lean();
      if (existingByCode) {
        res.status(409).json({
          success: false,
          message: `Course ID "${courseId}" already exists. Please use a unique Course ID.`,
        });
        return;
      }
    } else {
      courseId = await generateNextId(Course, 'courseId', 'CRS-', 101, 3);
    }

    const resolvedSlug = rawSlug || slugifyCourseTitle(courseName) || undefined;
    if (resolvedSlug) {
      const dupSlug = await Course.findOne({ slug: resolvedSlug }).lean();
      if (dupSlug) {
        res.status(409).json({
          success: false,
          message: `Course slug "${resolvedSlug}" already exists.`,
        });
        return;
      }
    }

    const { videoUrl, videoId } = normalizeCourseVideo(rawVideoUrl);
    const isArchivedStatus = status === 'Archived';

    const created = await Course.create({
      courseId,
      ...(resolvedSlug ? { slug: resolvedSlug } : {}),
      courseName,
      category,
      track,
      level,
      difficulty: level,
      description,
      instructorName,
      instructorRole,
      thumbnail,
      videoUrl,
      videoId,
      price,
      duration,
      status,
      previousStatus: isArchivedStatus ? 'Upcoming' : status,
      isPublished,
      quizPassMarks,
      quizTotalQuestions,
      startDate,
      endDate,
      trainer: trainerId,
      trainerAssignedAt: trainerId ? new Date() : null,
      reassignmentRequired: false,
      modules: modulesList,
      quiz: quizList,
      delete_status: isArchivedStatus ? 1 : 0,
    });

    const populated = await Course.findById(created._id)
      .populate('trainer', 'staffId fullName handlingSubject employmentStatus delete_status')
      .lean();

    res.status(201).json({
      success: true,
      data: enrichCourseDefaults(populated),
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && (err as any).code === 11000) {
      res.status(409).json({
        success: false,
        message: 'A course with this Course ID or slug already exists.',
      });
      return;
    }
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

    if (typeof req.body.courseId === 'string' && req.body.courseId.trim()) {
      const nextCode = req.body.courseId.trim();
      if (nextCode !== course.courseId) {
        const dup = await Course.findOne({
          courseId: nextCode,
          _id: { $ne: course._id },
        }).lean();
        if (dup) {
          res.status(409).json({
            success: false,
            message: `Course ID "${nextCode}" is already used by another course.`,
          });
          return;
        }
        course.courseId = nextCode;
      }
    }

    if (typeof req.body.slug === 'string') {
      const nextSlug = slugifyCourseTitle(req.body.slug);
      if (nextSlug) {
        const dupSlug = await Course.findOne({
          slug: nextSlug,
          _id: { $ne: course._id },
        }).lean();
        if (dupSlug) {
          res.status(409).json({
            success: false,
            message: `Course slug "${nextSlug}" is already used by another course.`,
          });
          return;
        }
        course.slug = nextSlug;
      } else {
        course.set('slug', undefined);
      }
    }

    const nextName =
      typeof req.body.courseName === 'string'
        ? req.body.courseName.trim()
        : typeof req.body.title === 'string'
        ? req.body.title.trim()
        : '';
    if (nextName) {
      course.courseName = nextName;
    }

    if (req.body.category !== undefined) {
      if (!(COURSE_CATEGORIES as readonly string[]).includes(req.body.category)) {
        res.status(400).json({
          success: false,
          message: 'Category must be Technical or Non-Technical.',
        });
        return;
      }
      course.category = req.body.category;
    }

    if (typeof req.body.track === 'string' && req.body.track.trim()) {
      course.track = req.body.track.trim();
    }

    const incomingLevel = req.body.level !== undefined ? req.body.level : req.body.difficulty;
    if (incomingLevel !== undefined) {
      if (!(COURSE_DIFFICULTIES as readonly string[]).includes(incomingLevel)) {
        res.status(400).json({
          success: false,
          message: 'Level must be Beginner, Intermediate, or Advanced.',
        });
        return;
      }
      course.level = incomingLevel;
      course.difficulty = incomingLevel;
    }

    if (typeof req.body.description === 'string') {
      course.description = req.body.description.trim();
    }
    if (typeof req.body.instructorName === 'string') {
      course.instructorName = req.body.instructorName.trim();
    }
    if (typeof req.body.instructorRole === 'string') {
      course.instructorRole = req.body.instructorRole.trim();
    }
    if (typeof req.body.thumbnail === 'string') {
      const thumb = req.body.thumbnail.trim();
      if (!isValidSafeThumbnailUrl(thumb)) {
        res.status(400).json({
          success: false,
          message: 'Course thumbnail URL must use http(s):// or a valid relative path.',
        });
        return;
      }
      course.thumbnail = thumb;
    }

    if (req.body.videoUrl !== undefined) {
      const rawVideoUrl = typeof req.body.videoUrl === 'string' ? req.body.videoUrl.trim() : '';
      if (!isValidCourseVideoUrl(rawVideoUrl)) {
        res.status(400).json({
          success: false,
          message: 'Video URL must be a valid YouTube link (youtu.be, youtube.com/watch?v=, or /embed/).',
        });
        return;
      }
      const { videoUrl, videoId } = normalizeCourseVideo(rawVideoUrl);
      course.videoUrl = videoUrl;
      course.videoId = videoId;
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

    if (req.body.status !== undefined) {
      if (!(COURSE_STATUSES as readonly string[]).includes(req.body.status)) {
        res.status(400).json({ success: false, message: 'Invalid course status.' });
        return;
      }
      if (req.body.status === 'Archived') {
        if (course.status !== 'Archived') {
          course.previousStatus = (ACTIVE_COURSE_STATUSES as readonly string[]).includes(course.status)
            ? (course.status as 'Upcoming' | 'Ongoing' | 'Completed')
            : 'Upcoming';
        }
        course.status = 'Archived';
        course.delete_status = 1;
        course.isPublished = false;
      } else {
        course.status = req.body.status;
        course.previousStatus = req.body.status;
        course.delete_status = 0;
      }
    }

    if (req.body.startDate !== undefined) {
      const start = req.body.startDate ? new Date(req.body.startDate) : null;
      if (start && Number.isNaN(start.getTime())) {
        res.status(400).json({ success: false, message: 'Invalid start date.' });
        return;
      }
      course.startDate = start;
    }
    if (req.body.endDate !== undefined) {
      const end = req.body.endDate ? new Date(req.body.endDate) : null;
      if (end && Number.isNaN(end.getTime())) {
        res.status(400).json({ success: false, message: 'Invalid end date.' });
        return;
      }
      course.endDate = end;
    }
    if (course.startDate && course.endDate && course.endDate < course.startDate) {
      res.status(400).json({ success: false, message: 'End date cannot precede start date.' });
      return;
    }

    if (req.body.modules !== undefined) {
      const moduleCheck = normalizeAndValidateModules(req.body.modules);
      if (!moduleCheck.ok) {
        res.status(400).json({ success: false, message: moduleCheck.error });
        return;
      }
      course.set('modules', moduleCheck.modules ?? []);
    }

    if (req.body.quiz !== undefined) {
      const quizCheck = normalizeAndValidateQuiz(req.body.quiz);
      if (!quizCheck.ok) {
        res.status(400).json({ success: false, message: quizCheck.error });
        return;
      }
      course.set('quiz', quizCheck.quiz ?? []);
    }

    if (req.body.quizTotalQuestions !== undefined) {
      const totalQ = Number(req.body.quizTotalQuestions);
      if (!Number.isInteger(totalQ) || totalQ < 1 || totalQ > 100) {
        res.status(400).json({ success: false, message: 'Total quiz questions must be between 1 and 100.' });
        return;
      }
      course.quizTotalQuestions = totalQ;
    }

    if (req.body.quizPassMarks !== undefined) {
      const passMarks = Number(req.body.quizPassMarks);
      const maxQ = Number(course.quizTotalQuestions) || 10;
      if (!Number.isInteger(passMarks) || passMarks < 1 || passMarks > maxQ) {
        res.status(400).json({
          success: false,
          message: `Quiz pass marks must be an integer between 1 and ${maxQ}.`,
        });
        return;
      }
      course.quizPassMarks = passMarks;
    }

    if (req.body.isPublished !== undefined) {
      const nextPublished = Boolean(req.body.isPublished);
      if (nextPublished) {
        const publishErr = validateCoursePublishReadiness(
          course.modules as any[],
          course.quiz as any[],
          Number(course.quizTotalQuestions) || 10
        );
        if (publishErr) {
          res.status(400).json({ success: false, message: publishErr });
          return;
        }
      }
      course.isPublished = nextPublished;
    } else if (course.isPublished) {
      // Keep published course valid if modules or quiz were edited while published
      const publishErr = validateCoursePublishReadiness(
        course.modules as any[],
        course.quiz as any[],
        Number(course.quizTotalQuestions) || 10
      );
      if (publishErr) {
        course.isPublished = false;
      }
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
        course.trainerAssignedAt = new Date();
        course.reassignmentRequired = false;
        if (!course.instructorName) {
          course.instructorName = trainer.fullName;
        }
        if (!course.instructorRole) {
          course.instructorRole = trainer.handlingSubject || 'Course Instructor';
        }
      } else {
        course.trainer = null;
        course.trainerAssignedAt = null;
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

    const populated = await Course.findById(course._id)
      .populate('trainer', 'staffId fullName handlingSubject employmentStatus delete_status')
      .lean();

    res.json({ success: true, data: enrichCourseDefaults(populated) });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && (err as any).code === 11000) {
      res.status(409).json({
        success: false,
        message: 'A course with this Course ID or slug already exists.',
      });
      return;
    }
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
      course.trainerAssignedAt = new Date();
      course.reassignmentRequired = false;
      course.instructorName = trainer.fullName;
      if (!course.instructorRole) {
        course.instructorRole = trainer.handlingSubject || 'Course Instructor';
      }
    } else {
      course.trainer = null;
      course.trainerAssignedAt = null;
      course.reassignmentRequired = false;
    }

    await course.save();
    await CourseEnrollment.updateMany(
      { course: course._id, delete_status: 0 },
      { trainer: course.trainer }
    );

    const populated = await Course.findById(course._id)
      .populate('trainer', 'staffId fullName handlingSubject employmentStatus delete_status')
      .lean();
    res.json({
      success: true,
      message: trainerId
        ? 'Trainer reassigned and active enrollments updated.'
        : 'Trainer unassigned from course.',
      data: enrichCourseDefaults(populated),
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
    const course = await Course.findById(req.params.id);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    if (course.status !== 'Archived') {
      course.previousStatus = (ACTIVE_COURSE_STATUSES as readonly string[]).includes(course.status)
        ? (course.status as 'Upcoming' | 'Ongoing' | 'Completed')
        : 'Upcoming';
    }
    course.status = 'Archived';
    course.delete_status = 1;
    course.isPublished = false;
    await course.save();

    res.json({
      success: true,
      message: 'Course archived and hidden from public catalogue.',
      data: enrichCourseDefaults(course.toObject()),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to archive course.',
    });
  }
}

export async function restoreCourse(req: AuthRequest, res: Response): Promise<void> {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found.' });
      return;
    }

    const restoredStatus =
      course.previousStatus &&
      (ACTIVE_COURSE_STATUSES as readonly string[]).includes(course.previousStatus)
        ? course.previousStatus
        : 'Upcoming';

    course.delete_status = 0;
    course.status = restoredStatus;
    await course.save();

    res.json({
      success: true,
      message: `Course restored with status "${restoredStatus}".`,
      data: enrichCourseDefaults(course.toObject()),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to restore course.',
    });
  }
}

export async function seedCatalogFromAdmin(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const { seedLearnSphereCourses } = await import('../services/seedLearnSphereService.ts');
    const summary = await seedLearnSphereCourses();
    res.json({
      success: true,
      message: `LearnSphere catalog synced (${summary.createdCount} created, ${summary.updatedCount} updated).`,
      data: summary,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to seed LearnSphere courses.',
    });
  }
}
