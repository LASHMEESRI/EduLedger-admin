import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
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
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    courseName: {
      type: String,
      required: true,
      trim: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    total: {
      type: Number,
      default: 10,
      min: 1,
    },
    directorName: {
      type: String,
      default: 'Training Director',
      trim: true,
    },
    directorSignatureUrl: {
      type: String,
      default: '',
    },
    instructorName: {
      type: String,
      default: 'Program Instructor',
      trim: true,
    },
    organisationName: {
      type: String,
      default: 'LearnSphere',
      trim: true,
    },
    logoUrl: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

certificateSchema.index({ student: 1, course: 1 }, { unique: true });

export const Certificate =
  mongoose.models.Certificate || mongoose.model('Certificate', certificateSchema);
