import { LEARNSPHERE_SEED_COURSES } from '../../seed/coursesData.ts';
import { Course } from '../models/Course.ts';
import { Staff } from '../models/Staff.ts';
import { generateNextId } from '../utils/idGenerator.ts';
import {
  DEFAULT_COURSE_VIDEO_ID,
  DEFAULT_COURSE_VIDEO_URL,
  normalizeCourseVideo,
} from '../utils/youtube.ts';

export async function seedLearnSphereCourses(): Promise<{
  createdCount: number;
  updatedCount: number;
  backfilledVideos: number;
  totalProcessed: number;
}> {
  const allStaff = await Staff.find({ delete_status: 0 }).lean();
  const staffByName = new Map(
    allStaff.map((s: any) => [String(s.fullName || '').trim().toUpperCase(), s])
  );

  const videoMigration = await Course.updateMany(
    { $or: [{ videoUrl: { $exists: false } }, { videoUrl: '' }, { videoUrl: null }] },
    { $set: { videoUrl: DEFAULT_COURSE_VIDEO_URL, videoId: DEFAULT_COURSE_VIDEO_ID } }
  );

  let createdCount = 0;
  let updatedCount = 0;

  for (const seed of LEARNSPHERE_SEED_COURSES) {
    const slug = seed.id.trim().toLowerCase();
    const titleRegex = new RegExp(
      `^${seed.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );

    const existing = await Course.findOne({
      $or: [{ slug }, { courseName: titleRegex }],
    });

    const matchedStaff: any = staffByName.get(seed.instructorName.trim().toUpperCase());
    const resolvedVideo = normalizeCourseVideo(seed.videoUrl || DEFAULT_COURSE_VIDEO_URL);

    const normalizedModules = seed.modules.map((mod, mIdx) => ({
      moduleId: mod.moduleId,
      title: mod.title,
      description: mod.description,
      order: mIdx + 1,
      topics: mod.topics.map((top, tIdx) => ({
        topicId: top.topicId,
        title: top.title,
        duration: top.duration,
        summary: top.summary,
        order: tIdx + 1,
        studyNotes: top.studyNotes.map((note, nIdx) => ({
          noteId: `${top.topicId}-note-${nIdx + 1}`,
          title: note.title,
          content: note.content,
        })),
        keyConcepts: top.keyConcepts.map((kc, kIdx) => ({
          conceptId: `${top.topicId}-con-${kIdx + 1}`,
          title: kc.title,
          content: kc.content,
        })),
        practicalExample: top.practicalExample,
        practicalExamples: top.practicalExample
          ? [
              {
                exampleId: `${top.topicId}-ex-1`,
                title: top.practicalExample.label || 'Practical Example',
                content: top.practicalExample.content,
              },
            ]
          : [],
      })),
    }));

    const normalizedQuiz = seed.quiz.map((q) => ({
      questionId: q.questionId,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    }));

    if (existing) {
      existing.slug = slug;
      existing.courseName = seed.title;
      existing.description = seed.description;
      existing.category = seed.category;
      existing.track = seed.track;
      existing.level = seed.level;
      existing.difficulty = seed.level;
      existing.duration = seed.duration;
      if (!existing.price || existing.price === 0) {
        existing.price = seed.priceInr;
      }
      if (!existing.instructorName) {
        existing.instructorName = seed.instructorName;
      }
      if (!existing.instructorRole) {
        existing.instructorRole = seed.instructorRole;
      }
      if (!existing.trainer && matchedStaff?._id) {
        existing.trainer = matchedStaff._id;
      }
      if (!existing.videoUrl) {
        existing.videoUrl = resolvedVideo.videoUrl;
        existing.videoId = resolvedVideo.videoId;
      }
      existing.quizPassMarks = existing.quizPassMarks || 9;
      existing.quizTotalQuestions = normalizedQuiz.length;
      if (!Array.isArray(existing.modules) || existing.modules.length === 0) {
        existing.set('modules', normalizedModules);
      }
      if (!Array.isArray(existing.quiz) || existing.quiz.length === 0) {
        existing.set('quiz', normalizedQuiz);
      }
      if (existing.delete_status === 0 && existing.status === 'Upcoming') {
        existing.status = 'Ongoing';
        existing.previousStatus = 'Ongoing';
      }
      existing.isPublished = true;
      await existing.save();
      updatedCount += 1;
    } else {
      const courseId = await generateNextId(Course, 'courseId', 'CRS-', 101, 3);
      await Course.create({
        courseId,
        slug,
        courseName: seed.title,
        description: seed.description,
        category: seed.category,
        track: seed.track,
        level: seed.level,
        difficulty: seed.level,
        duration: seed.duration,
        price: seed.priceInr,
        instructorName: seed.instructorName,
        instructorRole: seed.instructorRole,
        trainer: matchedStaff?._id ?? null,
        videoUrl: resolvedVideo.videoUrl,
        videoId: resolvedVideo.videoId,
        quizPassMarks: 9,
        quizTotalQuestions: normalizedQuiz.length,
        modules: normalizedModules,
        quiz: normalizedQuiz,
        status: 'Ongoing',
        previousStatus: 'Ongoing',
        isPublished: true,
        delete_status: 0,
      });
      createdCount += 1;
    }
  }

  return {
    createdCount,
    updatedCount,
    backfilledVideos: videoMigration.modifiedCount || 0,
    totalProcessed: LEARNSPHERE_SEED_COURSES.length,
  };
}
