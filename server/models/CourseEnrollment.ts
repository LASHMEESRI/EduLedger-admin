import mongoose from 'mongoose';

const courseEnrollmentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    progressPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    completedTopicIds: {
      type: [String],
      default: [],
    },
    completionStatus: {
      type: String,
      enum: ['Not Started', 'In Progress', 'Completed'],
      default: 'Not Started',
    },
    completionDate: {
      type: Date,
      default: null,
    },
    totalCourseFee: {
      type: Number,
      default: 0,
      min: 0,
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

courseEnrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
courseEnrollmentSchema.index({ completionStatus: 1, delete_status: 1 });
courseEnrollmentSchema.index({ course: 1, delete_status: 1 });

export const CourseEnrollment =
  mongoose.models.CourseEnrollment ||
  mongoose.model('CourseEnrollment', courseEnrollmentSchema);
