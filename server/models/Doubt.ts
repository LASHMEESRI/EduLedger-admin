import mongoose from 'mongoose';

export const DOUBT_STATUSES = [
  'Pending',
  'In Progress',
  'Answered',
  'Resolved',
  'Open',
] as const;

const doubtReplySchema = new mongoose.Schema(
  {
    authorType: {
      type: String,
      enum: ['staff', 'admin', 'student'],
      required: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const doubtSchema = new mongoose.Schema(
  {
    doubtId: {
      type: String,
      trim: true,
      index: true,
    },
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
    moduleId: {
      type: String,
      default: '',
      trim: true,
    },
    moduleTitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    topicId: {
      type: String,
      default: '',
      trim: true,
    },
    topicTitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    subject: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    attachmentUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    attachmentName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: DOUBT_STATUSES,
      default: 'Pending',
      index: true,
    },
    replies: {
      type: [doubtReplySchema],
      default: [],
    },
  },
  { timestamps: true }
);

doubtSchema.index({ course: 1, status: 1, createdAt: -1 });
doubtSchema.index({ student: 1, course: 1, createdAt: -1 });
doubtSchema.index({ doubtId: 1 }, { unique: true, sparse: true });

export const Doubt = mongoose.models.Doubt || mongoose.model('Doubt', doubtSchema);
