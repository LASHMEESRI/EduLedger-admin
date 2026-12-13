import mongoose from 'mongoose';

export const CONTENT_REQUEST_STATUSES = ['Pending', 'Approved', 'Rejected'] as const;

const courseContentRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      required: true,
      index: true,
    },
    changeSummary: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    proposedVideoUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    proposedModules: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    status: {
      type: String,
      enum: CONTENT_REQUEST_STATUSES,
      default: 'Pending',
      index: true,
    },
    adminNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

courseContentRequestSchema.index({ course: 1, status: 1, createdAt: -1 });
courseContentRequestSchema.index({ staff: 1, status: 1, createdAt: -1 });

export const CourseContentRequest =
  mongoose.models.CourseContentRequest ||
  mongoose.model('CourseContentRequest', courseContentRequestSchema);
