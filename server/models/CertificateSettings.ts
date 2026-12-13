import mongoose from 'mongoose';

const certificateSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      trim: true,
    },
    organisationName: {
      type: String,
      default: 'LearnSphere',
      trim: true,
      maxlength: 120,
    },
    logoUrl: {
      type: String,
      default: '',
      maxlength: 700000,
    },
    directorName: {
      type: String,
      default: 'Training Director',
      trim: true,
      maxlength: 120,
    },
    directorSignatureUrl: {
      type: String,
      default: '',
      maxlength: 700000,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true }
);

export const CertificateSettings =
  mongoose.models.CertificateSettings ||
  mongoose.model('CertificateSettings', certificateSettingsSchema);
