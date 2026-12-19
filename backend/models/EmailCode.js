import mongoose from 'mongoose';

const emailCodeSchema = new mongoose.Schema(
  {
    purpose: {
      type: String,
      enum: ['verify_email', 'reset_password', 'enquiry'],
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      index: true,
    },
    codeHash: {
      type: String,
      required: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

emailCodeSchema.index({ email: 1, purpose: 1 });
emailCodeSchema.index({ email: 1, purpose: 1, createdAt: -1 });

const MAX_ATTEMPTS = 5;
const CODE_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;

export default mongoose.models.EmailCode || mongoose.model('EmailCode', emailCodeSchema);
export { MAX_ATTEMPTS, CODE_TTL_MINUTES, RESEND_COOLDOWN_SECONDS, MAX_SENDS_PER_HOUR };