import mongoose from 'mongoose';

const refreshSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
      ref: 'User',
    },
    tokenHash: {
      type: String,
      required: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 512,
      default: '',
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    familyId: {
      type: String,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

refreshSessionSchema.index({ userId: 1, revokedAt: 1 });
refreshSessionSchema.index({ familyId: 1, revokedAt: 1 });

const REFRESH_TTL_DAYS = 14;

export default mongoose.models.RefreshSession || mongoose.model('RefreshSession', refreshSessionSchema);
export { REFRESH_TTL_DAYS };