#!/usr/bin/env node
/**
 * ZIPI Drones & Controls - Import Smoke Test
 * Imports every route, middleware and utils module in a try/catch
 * Prints "OK <file>" or "FAILED <file>: <error.name> <redacted message>"
 * Does NOT start the server or connect to the database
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

// All modules to test (paths relative to backend directory)
// Only includes modules that are designed to be imported (not scripts that run on import)
const modulesToTest = [
  // Utils
  { name: 'utils/auth.js', path: '../utils/auth.js' },
  { name: 'utils/emailTrust.js', path: '../utils/emailTrust.js' },
  { name: 'utils/validation.js', path: '../utils/validation.js' },
  { name: 'utils/mailer.js', path: '../utils/mailer.js' },
  
  // Middleware
  { name: 'middleware/auth.js', path: '../middleware/auth.js' },
  { name: 'middleware/csrf.js', path: '../middleware/csrf.js' },
  { name: 'middleware/nosqlSanitizer.js', path: '../middleware/nosqlSanitizer.js' },
  { name: 'middleware/audit.js', path: '../middleware/audit.js' },
  
  // Routes
  { name: 'routes/auth.js', path: '../routes/auth.js' },
  { name: 'routes/inquiries.js', path: '../routes/inquiries.js' },
  { name: 'routes/orders.js', path: '../routes/orders.js' },
  
  // Models
  { name: 'models/User.js', path: '../models/User.js' },
  { name: 'models/EmailCode.js', path: '../models/EmailCode.js' },
  { name: 'models/RefreshSession.js', path: '../models/RefreshSession.js' },
  { name: 'models/Product.js', path: '../models/Product.js' },
  { name: 'models/Order.js', path: '../models/Order.js' },
  { name: 'models/Inquiry.js', path: '../models/Inquiry.js' },
];

function redact(msg) {
  return String(msg || '')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
    .replace(/https?:\/\/[^\s]+/g, '[redacted]')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s]+/g, '[redacted]');
}

async function run() {
  let passed = 0;
  let failed = 0;

  console.log('🔍 Running import smoke test...\n');

  for (const mod of modulesToTest) {
    try {
      await import(mod.path);
      console.log(`OK ${mod.name}`);
      passed++;
    } catch (err) {
      const msg = redact(err?.message || err);
      console.error(`FAILED ${mod.name}: ${err?.name || 'Error'} ${msg.slice(0, 150)}`);
      failed++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60));

  if (failed > 0) {
    process.exit(1);
  }
}

run();