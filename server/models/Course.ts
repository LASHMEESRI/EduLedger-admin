import mongoose from 'mongoose';
import { DEFAULT_COURSE_VIDEO_ID, DEFAULT_COURSE_VIDEO_URL } from '../utils/youtube.ts';

export const COURSE_CATEGORIES = ['Technical', 'Non-Technical'] as const;
export const COURSE_TRACKS = [
  'Coding Classes',
  'Spoken English',
  'Technology Training',
  'Foundation Skills',
] as const;
export const COURSE_DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const COURSE_STATUSES = ['Upcoming', 'Ongoing', 'Completed', 'Archived'] as const;
export const ACTIVE_COURSE_STATUSES = ['Upcoming', 'Ongoing', 'Completed'] as const;

const studyNoteSchema = new mongoose.Schema(
  {
    noteId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const keyConceptSchema = new mongoose.Schema(
  {
    conceptId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const practicalExampleSchema = new mongoose.Schema(
  {
    exampleId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const practicalExampleSingleSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false }
);

const topicResourceSchema = new mongoose.Schema(
  {
    resourceId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    type: {
      type: String,
      enum: ['PDF', 'Document', 'Link'],
      default: 'Link',
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { _id: false }
);

const topicSchema = new mongoose.Schema(
  {
    topicId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    duration: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    summary: {
      type: String,
      default: '',
      trim: true,
    },
    videoUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    studyNotes: {
      type: [studyNoteSchema],
      default: [],
    },
    keyConcepts: {
      type: [keyConceptSchema],
      default: [],
    },
    practicalExample: {
      type: practicalExampleSingleSchema,
      default: undefined,
    },
    practicalExamples: {
      type: [practicalExampleSchema],
      default: [],
    },
    resources: {
      type: [topicResourceSchema],
      default: [],
    },
  },
  { _id: false }
);

const moduleSchema = new mongoose.Schema(
  {
    moduleId: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    topics: {
      type: [topicSchema],
      default: [],
    },
  },
  { _id: false }
);

const quizQuestionSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true,
      trim: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => Boolean(o && o.trim())),
        message: 'Each quiz question must have exactly 4 non-empty options.',
      },
    },
    correctIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
  },
  { _id: false }
);

const courseSchema = new mongoose.Schema(
  {
    courseId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    courseName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: COURSE_CATEGORIES,
      required: true,
    },
    track: {
      type: String,
      default: 'Foundation Skills',
      trim: true,
      maxlength: 120,
    },
    level: {
      type: String,
      enum: COURSE_DIFFICULTIES,
      default: 'Beginner',
    },
    difficulty: {
      type: String,
      enum: COURSE_DIFFICULTIES,
      default: 'Beginner',
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    instructorName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    instructorRole: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    thumbnail: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    videoUrl: {
      type: String,
      default: DEFAULT_COURSE_VIDEO_URL,
      trim: true,
      maxlength: 500,
    },
    videoId: {
      type: String,
      default: DEFAULT_COURSE_VIDEO_ID,
      trim: true,
      maxlength: 50,
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
    trainerAssignedAt: {
      type: Date,
      default: null,
    },
    reassignmentRequired: {
      type: Boolean,
      default: false,
    },
    duration: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: COURSE_STATUSES,
      default: 'Upcoming',
    },
    previousStatus: {
      type: String,
      enum: ACTIVE_COURSE_STATUSES,
      default: 'Upcoming',
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    quizPassMarks: {
      type: Number,
      default: 9,
      min: 1,
      max: 100,
    },
    quizTotalQuestions: {
      type: Number,
      default: 10,
      min: 1,
      max: 100,
    },
    modules: {
      type: [moduleSchema],
      default: [],
    },
    quiz: {
      type: [quizQuestionSchema],
      default: [],
    },
    delete_status: {
      type: Number,
      enum: [0, 1],
      default: 0,
      index: true,
    },
  },
  { timestamps: true }
);

courseSchema.index({ slug: 1 }, { unique: true, sparse: true });
courseSchema.index({ category: 1, track: 1, difficulty: 1, status: 1, delete_status: 1 });
courseSchema.index({ trainer: 1, delete_status: 1 });
courseSchema.index({ reassignmentRequired: 1, delete_status: 1 });
courseSchema.index({ isPublished: 1, delete_status: 1 });

export const Course = mongoose.models.Course || mongoose.model('Course', courseSchema);
