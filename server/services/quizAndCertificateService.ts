import mongoose from 'mongoose';
import { Certificate } from '../models/Certificate.ts';
import { CertificateSettings } from '../models/CertificateSettings.ts';
import { Course } from '../models/Course.ts';
import { CourseEnrollment } from '../models/CourseEnrollment.ts';
import { QuizAttempt } from '../models/QuizAttempt.ts';
import { Student } from '../models/Student.ts';
import { generateNextId } from '../utils/idGenerator.ts';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function extractCourseTopicIds(course: any): string[] {
  if (!course || !Array.isArray(course.modules)) return [];
  const ids: string[] = [];
  for (const mod of course.modules) {
    if (!mod || !Array.isArray(mod.topics)) continue;
    for (const top of mod.topics) {
      if (top && typeof top.topicId === 'string' && top.topicId.trim()) {
        ids.push(top.topicId.trim());
      }
    }
  }
  return ids;
}

export async function getEffectiveCertificateSettings() {
  const settings = await CertificateSettings.findOne({ key: 'default' }).lean();
  return {
    organisationName: (settings as any)?.organisationName || 'LearnSphere',
    logoUrl: (settings as any)?.logoUrl || '',
    directorName: (settings as any)?.directorName || 'Training Director',
    directorSignatureUrl: (settings as any)?.directorSignatureUrl || '',
  };
}

export async function recalculateEnrollmentTopicProgress(
  studentObjectId: string | mongoose.Types.ObjectId,
  courseObjectId: string | mongoose.Types.ObjectId,
  completedTopicIds: string[]
) {
  const [enrollment, course] = await Promise.all([
    CourseEnrollment.findOne({
      student: studentObjectId,
      course: courseObjectId,
      delete_status: 0,
    }),
    Course.findById(courseObjectId).select('modules').lean(),
  ]);

  if (!enrollment) {
    throw new Error('Enrollment record not found for this student and course.');
  }
  if (!course) {
    throw new Error('Course not found.');
  }

  const validTopicIds = extractCourseTopicIds(course);
  const validSet = new Set(validTopicIds);
  const dedupedCompleted = Array.from(
    new Set(
      completedTopicIds
        .map((id) => String(id || '').trim())
        .filter((id) => Boolean(id) && validSet.has(id))
    )
  );

  const totalTopics = validTopicIds.length;
  const progressPercentage =
    totalTopics > 0 ? Math.round((dedupedCompleted.length / totalTopics) * 100) : 0;

  let completionStatus: 'Not Started' | 'In Progress' | 'Completed' = 'Not Started';
  if (progressPercentage >= 100) {
    completionStatus = 'Completed';
    if (!enrollment.completionDate) {
      enrollment.completionDate = new Date();
    }
  } else if (progressPercentage > 0) {
    completionStatus = 'In Progress';
    enrollment.completionDate = null;
  } else {
    completionStatus = 'Not Started';
    enrollment.completionDate = null;
  }

  enrollment.completedTopicIds = dedupedCompleted;
  enrollment.progressPercentage = progressPercentage;
  enrollment.completionStatus = completionStatus;
  await enrollment.save();

  return {
    enrollment: enrollment.toObject(),
    totalTopics,
    completedCount: dedupedCompleted.length,
    quizUnlocked: totalTopics > 0 && dedupedCompleted.length >= totalTopics,
  };
}

export async function createShuffledQuizAttempt(
  studentObjectId: string | mongoose.Types.ObjectId,
  courseObjectId: string | mongoose.Types.ObjectId
) {
  const [enrollment, course, previousAttemptsCount] = await Promise.all([
    CourseEnrollment.findOne({
      student: studentObjectId,
      course: courseObjectId,
      delete_status: 0,
    }).lean(),
    Course.findOne({
      _id: courseObjectId,
      delete_status: 0,
      status: { $ne: 'Archived' },
    }).lean(),
    QuizAttempt.countDocuments({
      student: studentObjectId,
      course: courseObjectId,
      status: 'Submitted',
    }),
  ]);

  if (!course) {
    throw Object.assign(new Error('Course not found or archived.'), { status: 404 });
  }
  if (!enrollment) {
    throw Object.assign(new Error('You must be enrolled in this course before taking the quiz.'), {
      status: 403,
    });
  }

  const validTopicIds = extractCourseTopicIds(course);
  const completedSet = new Set(
    Array.isArray((enrollment as any).completedTopicIds)
      ? (enrollment as any).completedTopicIds
      : []
  );
  const completedCount = validTopicIds.filter((id) => completedSet.has(id)).length;
  const allTopicsDone =
    (validTopicIds.length > 0 && completedCount >= validTopicIds.length) ||
    Number((enrollment as any).progressPercentage) >= 100;

  if (!allTopicsDone) {
    throw Object.assign(
      new Error(
        `Complete all ${validTopicIds.length} course topics before unlocking the final quiz (${completedCount}/${validTopicIds.length} completed).`
      ),
      { status: 403 }
    );
  }

  const quizQuestions = Array.isArray((course as any).quiz) ? (course as any).quiz : [];
  if (quizQuestions.length === 0) {
    throw Object.assign(new Error('This course does not have quiz questions configured yet.'), {
      status: 400,
    });
  }

  // Shuffle questions AND option indices per attempt so no answer index leaks
  const shuffledQuestions = shuffleArray(quizQuestions);
  const deliveredQuestions: Array<{ questionId: string; shuffledOptionIndices: number[] }> = [];
  const clientQuestions: Array<{ questionId: string; question: string; options: string[] }> = [];

  for (const q of shuffledQuestions as any[]) {
    const permutation = shuffleArray([0, 1, 2, 3]);
    deliveredQuestions.push({
      questionId: q.questionId,
      shuffledOptionIndices: permutation,
    });
    clientQuestions.push({
      questionId: q.questionId,
      question: q.question,
      options: permutation.map((origIdx) => String(q.options[origIdx] ?? '')),
    });
  }

  // Remove stale InProgress drafts so one clean draft exists per active attempt
  await QuizAttempt.deleteMany({
    student: studentObjectId,
    course: courseObjectId,
    status: 'InProgress',
  });

  const attempt = await QuizAttempt.create({
    student: studentObjectId,
    course: courseObjectId,
    attemptNumber: previousAttemptsCount + 1,
    status: 'InProgress',
    deliveredQuestions,
    total: quizQuestions.length,
  });

  return {
    attemptId: String(attempt._id),
    attemptNumber: attempt.attemptNumber,
    courseId: (course as any).courseId,
    courseName: (course as any).courseName,
    passMarks: Number((course as any).quizPassMarks) || 9,
    totalQuestions: quizQuestions.length,
    questions: clientQuestions,
  };
}

export async function gradeAndSubmitQuizAttempt(
  studentObjectId: string | mongoose.Types.ObjectId,
  courseObjectId: string | mongoose.Types.ObjectId,
  attemptId: string,
  submittedAnswers: Array<{ questionId: string; selectedIndex: number }>
) {
  if (!mongoose.Types.ObjectId.isValid(attemptId)) {
    throw Object.assign(new Error('Valid attemptId is required.'), { status: 400 });
  }

  const [attempt, course, student] = await Promise.all([
    QuizAttempt.findOne({
      _id: attemptId,
      student: studentObjectId,
      course: courseObjectId,
    }),
    Course.findById(courseObjectId)
      .populate('trainer', 'fullName handlingSubject')
      .lean(),
    Student.findById(studentObjectId).lean(),
  ]);

  if (!attempt) {
    throw Object.assign(new Error('Quiz attempt session not found.'), { status: 404 });
  }
  if (attempt.status === 'Submitted') {
    throw Object.assign(new Error('This quiz attempt has already been submitted.'), {
      status: 409,
    });
  }
  if (!course || !student) {
    throw Object.assign(new Error('Course or student record not found.'), { status: 404 });
  }

  const quizQuestions = Array.isArray((course as any).quiz) ? (course as any).quiz : [];
  const questionById = new Map<string, any>(
    quizQuestions.map((q: any) => [String(q.questionId), q])
  );
  const deliveredMap = new Map<string, number[]>(
    (attempt.deliveredQuestions || []).map((dq: any) => [
      String(dq.questionId),
      dq.shuffledOptionIndices,
    ])
  );
  const answerInputMap = new Map<string, number>();
  for (const a of submittedAnswers) {
    if (a && typeof a.questionId === 'string') {
      answerInputMap.set(a.questionId.trim(), Number(a.selectedIndex));
    }
  }

  let score = 0;
  const gradedRecords: Array<{
    questionId: string;
    selectedDisplayIndex: number;
    selectedOriginalIndex: number;
    correctIndex: number;
    isCorrect: boolean;
  }> = [];

  const reviewBreakdown: Array<{
    questionId: string;
    question: string;
    selectedOption: string | null;
    correctOption: string;
    isCorrect: boolean;
    explanation: string;
  }> = [];

  for (const dq of attempt.deliveredQuestions as any[]) {
    const q = questionById.get(String(dq.questionId));
    if (!q) continue;

    const permutation = deliveredMap.get(String(dq.questionId)) || [0, 1, 2, 3];
    const selectedDisplay = answerInputMap.get(String(dq.questionId));
    const hasValidChoice =
      selectedDisplay !== undefined &&
      Number.isInteger(selectedDisplay) &&
      selectedDisplay >= 0 &&
      selectedDisplay <= 3;

    const selectedOrig = hasValidChoice ? permutation[selectedDisplay] : -1;
    const isCorrect = selectedOrig === q.correctIndex;
    if (isCorrect) score += 1;

    if (hasValidChoice) {
      gradedRecords.push({
        questionId: String(dq.questionId),
        selectedDisplayIndex: selectedDisplay,
        selectedOriginalIndex: selectedOrig,
        correctIndex: q.correctIndex,
        isCorrect,
      });
    }

    reviewBreakdown.push({
      questionId: String(dq.questionId),
      question: q.question,
      selectedOption:
        selectedOrig >= 0 && selectedOrig <= 3 ? String(q.options[selectedOrig] ?? '') : null,
      correctOption: String(q.options[q.correctIndex] ?? ''),
      isCorrect,
      explanation: q.explanation || '',
    });
  }

  const total = quizQuestions.length;
  const passMarks = Number((course as any).quizPassMarks) || 9;
  const passed = score >= passMarks;

  attempt.answers = gradedRecords as any;
  attempt.score = score;
  attempt.total = total;
  attempt.passed = passed;
  attempt.status = 'Submitted';
  attempt.submittedAt = new Date();
  await attempt.save();

  let certificate: any = null;
  if (passed) {
    certificate = await Certificate.findOne({
      student: studentObjectId,
      course: courseObjectId,
    }).lean();

    if (!certificate) {
      const settings = await getEffectiveCertificateSettings();
      const year = new Date().getFullYear();
      const certificateId = await generateNextId(
        Certificate,
        'certificateId',
        `CERT-${year}-`,
        1,
        4
      );
      const instructorName =
        (course as any).instructorName ||
        (course as any).trainer?.fullName ||
        'Program Instructor';

      const created = await Certificate.create({
        certificateId,
        student: studentObjectId,
        course: courseObjectId,
        studentName: (student as any).fullName,
        courseName: (course as any).courseName,
        issuedAt: new Date(),
        score,
        total,
        directorName: settings.directorName,
        directorSignatureUrl: settings.directorSignatureUrl,
        instructorName,
        organisationName: settings.organisationName,
        logoUrl: settings.logoUrl,
      });
      certificate = created.toObject();
    }
  }

  return {
    attemptId: String(attempt._id),
    attemptNumber: attempt.attemptNumber,
    score,
    total,
    passMarks,
    passed,
    submittedAt: attempt.submittedAt,
    review: reviewBreakdown,
    certificate,
  };
}
