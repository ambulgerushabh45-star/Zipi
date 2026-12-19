#!/usr/bin/env node
/**
 * ZIPI Drones & Controls - Register Debug Script
 * Tests the registration flow with a FAKE account at example.invalid
 * Refuses to run in production.
 * Prints step-by-step results without printing secrets, tokens, or links.
 */

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Refuse to run in production
if (process.env.NODE_ENV === 'production') {
  console.error('FAILED: Script disabled in production');
  process.exit(1);
}

// Import after dotenv config
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import User from '../models/User.js';
import EmailCode from '../models/EmailCode.js';
import { hashPassword } from '../utils/auth.js';
import { validateEmailAddress, normaliseEmailForRateLimit, normaliseEmail } from '../utils/emailTrust.js';
import { sendVerificationLink } from '../utils/mailer.js';
import { validateStringFields } from '../utils/validation.js';
import { validatePasswordStrength } from '../routes/auth.js';

const MONGODB_URI = process.env.MONGODB_URI?.trim();
if (!MONGODB_URI) {
  console.error('FAILED: MONGODB_URI not set in .env');
  process.exit(1);
}

const results = [];

function log(step, pass, error = null) {
  const status = pass ? 'OK' : 'FAILED';
  let msg = `${status} ${step}`;
  if (!pass && error) {
    const redacted = String(error?.message || error)
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
      .replace(/https?:\/\/[^\s]+/g, '[redacted]');
    msg += `: ${error?.name || 'Error'} ${error?.code || 'NOCODE'} ${redacted.slice(0, 150)}`;
  }
  console.log(msg);
  results.push({ step, pass, error: error ? `${error?.name} ${error?.code}` : null });
}

async function run() {
  let conn = null;
  let testUserId = null;
  let testEmail = null;

  try {
    // Connect to MongoDB
    console.log('🔌 Connecting to MongoDB...');
    conn = await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('✅ MongoDB connected\n');

    // Generate fake test data (example.invalid domain)
    const randomSuffix = crypto.randomBytes(8).toString('hex');
    const fakeEmail = `testregister${randomSuffix}@example.invalid`;
    const fakePassword = 'TestPass123!';
    const fakeName = 'Test User';
    const fakeCompany = 'Test Org';

    testEmail = fakeEmail;

    console.log(`🧪 Testing register flow with: ${fakeEmail}\n`);

    // Step 1: validateStringFields
    const testBody = { email: fakeEmail, password: fakePassword, name: fakeName, company: fakeCompany };
    const badField = validateStringFields(testBody, ['email', 'password', 'name', 'company']);
    log('validateStringFields', badField === null, badField ? new Error(`Bad field: ${badField}`) : null);

    // Step 2: Required fields check
    log('Required fields present', !!(fakeEmail && fakePassword && fakeName));

    // Step 3: validateEmailAddress
    let emailValidation = null;
    try {
      emailValidation = await validateEmailAddress(fakeEmail, { blockRoleEmails: false });
      log('validateEmailAddress', emailValidation?.valid === true, emailValidation?.valid ? null : new Error(emailValidation?.reason || 'Invalid'));
    } catch (e) {
      log('validateEmailAddress', false, e);
    }

    // Step 4: validatePasswordStrength
    let passwordError = null;
    try {
      passwordError = validatePasswordStrength(fakePassword, fakeEmail, fakeName);
      log('validatePasswordStrength', passwordError === null, passwordError ? new Error(passwordError) : null);
    } catch (e) {
      log('validatePasswordStrength', false, e);
    }

    // Step 5: normaliseEmail and normaliseEmailForRateLimit
    const normalised = normaliseEmail(fakeEmail);
    const rateLimited = normaliseEmailForRateLimit(fakeEmail);
    log('normaliseEmail', typeof normalised === 'string' && normalised.length > 0);
    log('normaliseEmailForRateLimit', typeof rateLimited === 'string' && rateLimited.length > 0);
    console.log(`   normalised (storage): ${normalised}`);
    console.log(`   rateLimited (cooldown): ${rateLimited}`);

    // Step 6: Check existing user
    let existingUser = null;
    try {
      existingUser = await User.findOne({ email: normalised }).select('+passwordHash').lean();
      log('User.findOne (existing check)', true);
      console.log(`   existingUser: ${existingUser ? 'found' : 'none'}`);
    } catch (e) {
      log('User.findOne (existing check)', false, e);
    }

    // Step 7: hashPassword
    let passwordHash = null;
    try {
      passwordHash = await hashPassword(fakePassword);
      log('hashPassword', typeof passwordHash === 'string' && passwordHash.length > 0);
    } catch (e) {
      log('hashPassword', false, e);
    }

    // Step 8: Create user (if not exists)
    let userCreated = false;
    if (!existingUser) {
      try {
        const created = await User.create({
          email: normalised,
          passwordHash,
          name: fakeName.trim(),
          company: fakeCompany?.trim() || '',
          role: 'client',
          emailVerified: false,
        });
        testUserId = created._id;
        userCreated = true;
        log('User.create', true);
      } catch (e) {
        log('User.create', false, e);
      }
    } else {
      log('User.create (skipped - existing)', true);
      testUserId = existingUser._id;
    }

    // Step 9: sendVerificationLink (without sending mail - we'll just test EmailCode creation)
    if (testUserId) {
      try {
        // Test EmailCode creation directly (bypassing actual mail send)
        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const rateLimitedEmail = normaliseEmailForRateLimit(normalised);
        const storageEmail = normalised; // normaliseEmail preserves +alias

        // Invalidate old codes (rate-limited email)
        await EmailCode.updateMany(
          { email: rateLimitedEmail, purpose: 'verify_email', usedAt: null },
          { usedAt: new Date() }
        );

        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const codeDoc = await EmailCode.create({
          email: normalised, // storage email
          purpose: 'verify_email',
          codeHash: tokenHash,
          expiresAt,
          ip: '127.0.0.1',
        });

        log('EmailCode.create (storage email)', true);
        console.log(`   EmailCode email: ${codeDoc.email}`);
        console.log(`   EmailCode purpose: ${codeDoc.purpose}`);
        console.log(`   EmailCode expiresAt: ${codeDoc.expiresAt}`);

        // Clean up test EmailCode
        await EmailCode.deleteOne({ _id: codeDoc._id });
        log('EmailCode.deleteOne (cleanup)', true);
      } catch (e) {
        log('EmailCode.create', false, e);
      }
    }

    // Step 10: Test sendVerificationLink (without actual mail - it will skip if no SMTP)
    if (testUserId) {
      try {
        const mailResult = await sendVerificationLink(normalised, '127.0.0.1');
        log('sendVerificationLink', mailResult.sent || mailResult.reason === 'smtp_unconfigured_or_disabled', 
            mailResult.sent || mailResult.reason === 'smtp_unconfigured_or_disabled' ? null : new Error(`mailResult: ${JSON.stringify(mailResult)}`));
        console.log(`   mailResult: ${JSON.stringify(mailResult)}`);
      } catch (e) {
        log('sendVerificationLink', false, e);
      }
    }

    console.log('\n📊 SUMMARY');
    console.log('='.repeat(60));
    results.forEach(r => {
      console.log(`${r.pass ? '✅' : '❌'} ${r.step}${r.error ? ` (${r.error})` : ''}`);
    });
    const passed = results.filter(r => r.pass).length;
    const failed = results.filter(r => !r.pass).length;
    console.log('='.repeat(60));
    console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);

  } catch (e) {
    console.error('Fatal error:', e);
  } finally {
    // Cleanup: delete fake user and any EmailCode records
    if (testUserId) {
      try {
        await User.deleteOne({ _id: testUserId });
        console.log('\n🧹 Cleaned up test user');
      } catch (e) {
        console.error('Cleanup user error:', e.message);
      }
    }
    if (testEmail) {
      const normalised = normaliseEmail(testEmail);
      const rateLimited = normaliseEmailForRateLimit(testEmail);
      try {
        await EmailCode.deleteMany({ email: { $in: [normalised, rateLimited] } });
        console.log('🧹 Cleaned up test EmailCode records');
      } catch (e) {
        console.error('Cleanup EmailCode error:', e.message);
      }
    }
    if (conn) {
      await mongoose.disconnect();
      console.log('🔌 MongoDB disconnected');
    }
  }
}

run();