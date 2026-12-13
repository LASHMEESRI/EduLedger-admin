import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    enrollmentDate: {
      type: Date,
      default: Date.now,
    },
    learningMode: {
      type: String,
      enum: ['Online', 'Offline'],
      default: 'Online',
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
      index: true,
    },
    source: {
      type: String,
      enum: ['Public Website', 'Admin Portal'],
      default: 'Admin Portal',
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    passwordHash: {
      type: String,
      default: '',
      select: false,
    },
    hasAccount: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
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

studentSchema.index({ fullName: 1, delete_status: 1 });
studentSchema.index({ learningMode: 1, delete_status: 1 });
studentSchema.index({ email: 1, course: 1, delete_status: 1 });
studentSchema.index({ phone: 1, course: 1, delete_status: 1 });
studentSchema.index({ registrationDate: -1, delete_status: 1 });

export const Student = mongoose.models.Student || mongoose.model('Student', studentSchema);
