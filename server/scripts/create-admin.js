import { createInterface } from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Import after dotenv config
const { hashPassword } = await import('../utils/auth.js');
const User = (await import('../models/User.js')).default;

const MONGODB_URI = process.env.MONGODB_URI?.trim();
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const CONFIRM_PRODUCTION = process.argv.includes('--confirm-production');

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI is not set in environment.');
  process.exit(1);
}

if (!ADMIN_EMAIL) {
  console.error('❌ ADMIN_EMAIL is not set in environment.');
  process.exit(1);
}

if (IS_PRODUCTION && !CONFIRM_PRODUCTION) {
  console.error('❌ Refusing to run in production without --confirm-production flag.');
  console.error('   Use: NODE_ENV=production node server/scripts/create-admin.js --confirm-production');
  process.exit(1);
}

function askPassword(prompt) {
  return new Promise((resolve) => {
    const rl = createInterface({ input, output });
    // Disable echo
    const originalWrite = output.write.bind(output);
    let password = '';
    
    rl.question(prompt, (answer) => {
      // We can't easily hide input in Node without external packages
      // So we'll just use a simple prompt and warn the user
      rl.close();
      resolve(answer.trim());
    });
    
    // For true hidden input, we'd need a TTY approach
    // This is a fallback that works in most environments
    process.stdin.setRawMode?.(true);
    process.stdin.on('data', (char) => {
      char = char.toString();
      if (char === '\n' || char === '\r' || char === '\u0004') {
        process.stdin.setRawMode?.(false);
        console.log('');
        rl.close();
        resolve(password);
      } else if (char === '\u0003') {
        process.exit(1);
      } else if (char === '\b' || char === '\u007f') {
        if (password.length > 0) {
          password = password.slice(0, -1);
          // Move cursor back, write space, move cursor back
          process.stdout.write('\b \b');
        }
      } else {
        password += char;
        process.stdout.write('*');
      }
    });
  });
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║              ZIPI Admin Account Creator                        ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Admin email: ${ADMIN_EMAIL}`);
  console.log('');

  let password;
  while (true) {
    password = await askPassword('Enter admin password (min 10 chars, hidden): ');
    if (password.length >= 10) break;
    console.log('❌ Password must be at least 10 characters. Try again.');
  }

  console.log('');
  let confirm = await askPassword('Confirm password: ');
  if (password !== confirm) {
    console.log('❌ Passwords do not match. Aborting.');
    process.exit(1);
  }

  console.log('');
  console.log('🔐 Hashing password...');
  const passwordHash = await hashPassword(password);
  console.log('✅ Password hashed (bcrypt cost 12)');

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('✅ Connected to MongoDB');

    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
      console.log('⚠️  User already exists. Updating password and role...');
      existing.passwordHash = passwordHash;
      existing.role = 'admin';
      existing.emailVerified = true;
      await existing.save();
      console.log('✅ Admin account updated');
    } else {
      await User.create({
        email: ADMIN_EMAIL,
        passwordHash,
        name: 'Administrator',
        company: '',
        role: 'admin',
        emailVerified: true,
      });
      console.log('✅ Admin account created');
    }

    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║  SUCCESS: Admin account is ready                               ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
    process.exit(0);
  }
}

main();