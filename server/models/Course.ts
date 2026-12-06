import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    courseId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    courseName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: ['Non-Technical', 'Technical'],
      required: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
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
      enum: ['Upcoming', 'Ongoing', 'Completed'],
      default: 'Upcoming',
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

courseSchema.index({ category: 1, status: 1, delete_status: 1 });
courseSchema.index({ trainer: 1, delete_status: 1 });
courseSchema.index({ reassignmentRequired: 1, delete_status: 1 });

export const Course = mongoose.models.Course || mongoose.model('Course', courseSchema);
