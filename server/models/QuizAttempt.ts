import mongoose from 'mongoose';

const deliveredQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, trim: true },
    shuffledOptionIndices: { type: [Number], required: true },
  },
  { _id: false }
);

const attemptAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, trim: true },
    selectedDisplayIndex: { type: Number, required: true, min: 0, max: 3 },
    selectedOriginalIndex: { type: Number, required: true, min: 0, max: 3 },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['InProgress', 'Submitted'],
      default: 'InProgress',
      index: true,
    },
    deliveredQuestions: {
      type: [deliveredQuestionSchema],
      default: [],
    },
    answers: {
      type: [attemptAnswerSchema],
      default: [],
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
    },
    total: {
      type: Number,
      default: 10,
      min: 1,
    },
    passed: {
      type: Boolean,
      default: false,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

quizAttemptSchema.index({ student: 1, course: 1, attemptNumber: 1 });

export const QuizAttempt =
  mongoose.models.QuizAttempt || mongoose.model('QuizAttempt', quizAttemptSchema);
