import mongoose from 'mongoose';

const studentAttendanceSchema = new mongoose.Schema(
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
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    loginTimestamp: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['Present', 'Absent'],
      required: true,
    },
    markingMethod: {
      type: String,
      enum: ['Auto-Login', 'Manual'],
      required: true,
    },
    learningMode: {
      type: String,
      enum: ['Online', 'Offline'],
      required: true,
    },
    sessionId: {
      type: String,
      default: '',
      trim: true,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

// Strictly prevent duplicate attendance records per student, course, and calendar day
studentAttendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });
studentAttendanceSchema.index({ date: 1, learningMode: 1 });

export const StudentAttendance =
  mongoose.models.StudentAttendance ||
  mongoose.model('StudentAttendance', studentAttendanceSchema);
