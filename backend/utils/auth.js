import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const CODE_LENGTH = 6;
const CODE_PEPPER = process.env.CODE_PEPPER || '';

function assertPepperConfigured() {
  if (!CODE_PEPPER) {
    throw new Error('CODE_PEPPER environment variable is not set. Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  }
  if (CODE_PEPPER.length < 64) {
    throw new Error('CODE_PEPPER must be at least 64 hex characters (32 bytes)');
  }
}

export async function hashPassword(password) {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
}

export async function comparePassword(candidate, hash) {
  return bcrypt.compare(candidate, hash);
}

export function generateCode() {
  return crypto.randomInt(100000, 999999).toString().padStart(CODE_LENGTH, '0');
}

export function hashCode(code) {
  assertPepperConfigured();
  const hmac = crypto.createHmac('sha256', Buffer.from(CODE_PEPPER, 'hex'));
  hmac.update(code);
  return hmac.digest('hex');
}

export function verifyCode(code, codeHash) {
  assertPepperConfigured();
  const computedHash = hashCode(code);
  return crypto.timingSafeEqual(Buffer.from(codeHash, 'hex'), Buffer.from(computedHash, 'hex'));
}

export function generateTokenHash() {
  return crypto.randomBytes(48).toString('hex');
}

export function hashToken(token) {
  const hash = crypto.createHash('sha256');
  hash.update(token);
  return hash.digest('hex');
}

export function constantTimeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export { CODE_LENGTH };