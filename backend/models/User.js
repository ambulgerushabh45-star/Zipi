import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    company: {
      type: String,
      trim: true,
      default: '',
      maxlength: 140,
    },
    role: {
      type: String,
      enum: ['client', 'admin'],
      default: 'client',
      required: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
      required: true,
    },
    failedLogins: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

userSchema.methods.isLocked = function () {
  return this.lockUntil && this.lockUntil > new Date();
};

userSchema.methods.incrementFailedLogins = async function () {
  this.failedLogins += 1;
  if (this.failedLogins >= MAX_FAILED_LOGINS) {
    this.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
  }
  await this.save();
};

userSchema.methods.resetFailedLogins = async function () {
  this.failedLogins = 0;
  this.lockUntil = null;
  await this.save();
};

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (password) {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
export { MAX_FAILED_LOGINS, LOCK_DURATION_MS };