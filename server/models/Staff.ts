import mongoose from 'mongoose';

const employmentHistoryEntrySchema = new mongoose.Schema(
  {
    joinedAt: { type: Date, default: null },
    resignedAt: { type: Date, default: null },
    lastWorkingDate: { type: Date, default: null },
    resignationReason: { type: String, default: '', trim: true },
    restoredAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['Active', 'Resigned', 'Restored'],
      default: 'Resigned',
    },
  },
  { _id: false }
);

const staffSchema = new mongoose.Schema(
  {
    staffId: {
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
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    age: {
      type: Number,
      default: null,
      min: 18,
      max: 100,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    handlingSubject: {
      type: String,
      required: true,
      trim: true,
    },
    employmentStatus: {
      type: String,
      enum: ['Active', 'Resigned', 'On Leave'],
      default: 'Active',
    },
    dateOfJoining: {
      type: Date,
      default: null,
    },
    resignedAt: {
      type: Date,
      default: null,
    },
    lastWorkingDate: {
      type: Date,
      default: null,
    },
    resignationReason: {
      type: String,
      default: '',
      trim: true,
    },
    employmentHistory: {
      type: [employmentHistoryEntrySchema],
      default: [],
    },
    passwordHash: {
      type: String,
      default: '',
      select: false,
    },
    accountStatus: {
      type: String,
      enum: ['None', 'Pending', 'Approved', 'Rejected'],
      default: 'None',
      index: true,
    },
    signupRequestedAt: {
      type: Date,
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    rejectedReason: {
      type: String,
      default: '',
      trim: true,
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

staffSchema.index({ fullName: 1, delete_status: 1 });
staffSchema.index({ employmentStatus: 1, delete_status: 1 });
staffSchema.index({ handlingSubject: 1, delete_status: 1 });

export const Staff = mongoose.models.Staff || mongoose.model('Staff', staffSchema);
