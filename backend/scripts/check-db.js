/**
 * MongoDB connection diagnostic script.
 * Loads the same .env files as the server, reads MONGODB_URI (with MONGODB_URL fallback),
 * prints redacted facts, and attempts a connection with a plain-English verdict.
 */

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the same .env files as the server (backend/.env)
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function redactPassword(uri) {
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)[^:]+:[^@]+@/gi, '$1[credentials-redacted]@');
}

function parseUri(uri) {
  try {
    const url = new URL(uri);
    const scheme = url.protocol.replace(':', '');
    const host = url.hostname;
    const port = url.port || (scheme === 'mongodb+srv' ? '27017' : url.port);
    const dbName = url.pathname.slice(1).split('?')[0] || 'none';
    const username = url.username;
    const hasPassword = !!url.password;
    return { scheme, host, port, dbName, username, hasPassword, valid: true };
  } catch {
    return { valid: false };
  }
}

function checkWindowsEnv(uriFromDotenv) {
  const winUri = process.env.MONGODB_URI;
  if (winUri && winUri !== uriFromDotenv) {
    console.log(`WARNING: a Windows/session MONGODB_URI is set and differs in length from the .env value (.env: ${uriFromDotenv.length}, Windows: ${winUri.length})`);
  }
}

async function main() {
  // Read MONGODB_URI (with MONGODB_URL fallback)
  const uriFromDotenv = process.env.MONGODB_URI || process.env.MONGODB_URL;
  const usedVar = process.env.MONGODB_URI ? 'MONGODB_URI' : (process.env.MONGODB_URL ? 'MONGODB_URL' : 'none');

  console.log('=== MongoDB Connection Diagnostics ===');
  console.log('');

  // Check 1: Variable existence
  if (!uriFromDotenv) {
    console.log('ERROR: Neither MONGODB_URI nor MONGODB_URL is set in the environment.');
    console.log('FIX: Add MONGODB_URI=mongodb://127.0.0.1:27017/zipi_dev to backend/.env (or use Atlas URI).');
    process.exitCode = 1;
    return;
  }

  console.log(`Using variable: ${usedVar}`);
  console.log(`Length: ${uriFromDotenv.length} chars`);

  // Check 2: Surrounding quotes, spaces, carriage returns
  const trimmed = uriFromDotenv.trim();
  if (uriFromDotenv !== trimmed) {
    console.log(`WARNING: URI has leading/trailing whitespace or carriage return (length before trim: ${uriFromDotenv.length}, after: ${trimmed.length}).`);
  }
  if ((uriFromDotenv.startsWith('"') && uriFromDotenv.endsWith('"')) ||
      (uriFromDotenv.startsWith("'") && uriFromDotenv.endsWith("'"))) {
    console.log('WARNING: URI is wrapped in quotes. Remove them.');
  }

  // Check 3: Placeholders
  const placeholderPatterns = ['<password>', '<db_password>', 'YOURPASSWORD', 'yourpassword', '<username>', '<dbname>'];
  for (const p of placeholderPatterns) {
    if (uriFromDotenv.toLowerCase().includes(p.toLowerCase())) {
      console.log(`WARNING: URI appears to contain a placeholder "${p}". Replace with actual value.`);
    }
  }

  // Parse URI
  const parsed = parseUri(trimmed);
  if (!parsed.valid) {
    console.log('ERROR: URI could not be parsed. Check format (mongodb:// or mongodb+srv://).');
    process.exitCode = 1;
    return;
  }

  console.log(`Scheme: ${parsed.scheme}`);
  console.log(`Host: ${parsed.host}`);
  console.log(`Database: ${parsed.dbName}`);
  console.log(`Username length: ${parsed.username.length} chars`);
  console.log(`Password present: ${parsed.hasPassword ? 'yes' : 'no'}`);

  // Check 4: Missing database name
  if (parsed.dbName === 'none' || parsed.dbName === '') {
    console.log('WARNING: Database name is missing from URI. Add /zipi_dev before the "?" (e.g., mongodb://host/zipi_dev).');
  }

  // Check 5: Localhost host
  const isLocal = parsed.host === '127.0.0.1' || parsed.host === 'localhost';
  if (isLocal) {
    console.log('WARNING: Host is 127.0.0.1/localhost (local MongoDB, not Atlas cloud). Ensure mongod is running on port 27017.');
  }

  // Check 6: Unescaped special chars in password
  // We can't see the password directly, but we can check the raw URI for unescaped special chars in the auth section
  const authMatch = trimmed.match(/mongodb(?:\+srv)?:\/\/([^:]+):([^@]+)@/);
  if (authMatch) {
    const passwordPart = authMatch[2];
    const specialChars = ['@', ':', '/', '?', '#', ' '];
    for (const ch of specialChars) {
      if (passwordPart.includes(ch)) {
        console.log(`WARNING: Password appears to contain unescaped special character "${ch}" (must be URL-encoded, e.g., @ -> %40).`);
        break;
      }
    }
  }

  // Check 7: Windows env override
  checkWindowsEnv(uriFromDotenv);

  // Check 8: NODE_ENV
  console.log(`NODE_ENV: ${process.env.NODE_ENV || 'not set (defaults to development)'}`);

  console.log('');
  console.log('=== Connection Test ===');

  // Attempt connection
  try {
    await mongoose.connect(trimmed, { serverSelectionTimeoutMS: 8000 });
    console.log('VERDICT: Connected OK. Connected to database zipi_dev');
    await mongoose.disconnect();
    process.exitCode = 0;
  } catch (error) {
    const msg = String(error?.message || error);
    const redacted = redactPassword(msg);

    let verdict = '';
    let fix = '';

    if (msg.includes('Authentication failed') || msg.includes('bad auth') || msg.includes('auth failed')) {
      verdict = 'Bad authentication';
      fix = 'Wrong user or password. Check Atlas database user credentials.';
    } else if (msg.includes('ENOTFOUND') || msg.includes('getaddrinfo') || msg.includes('DNS') || msg.includes('querySrv')) {
      verdict = 'DNS/host not found';
      fix = 'Typo in host, or network blocks DNS lookup. Try standard non-SRV string: mongodb://user:pass@host:port/db';
    } else if (msg.includes('IP') && msg.includes('not allowed') || msg.includes('whitelist') || msg.includes('network access')) {
      verdict = 'IP not allowed';
      fix = 'Add the current IP in Atlas Network Access (Security > Network Access).';
    } else if (msg.includes('ECONNREFUSED') || msg.includes('connection refused')) {
      verdict = 'Connection refused';
      fix = 'No server at that host/port. For local, run mongod or `npm run dev:db`. For Atlas, check host/port.';
    } else if (msg.includes('timeout') || msg.includes('timed out') || msg.includes('serverSelectionTimeoutMS')) {
      verdict = 'Timeout';
      fix = 'Firewall or network issue. Check VPN, corporate firewall, or Atlas cluster status.';
    } else {
      verdict = 'Unknown error';
      fix = `Raw error (redacted): ${redacted}`;
    }

    console.log(`VERDICT: ${verdict}`);
    console.log(`FIX: ${fix}`);
    await mongoose.disconnect();
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Unexpected error:', redactPassword(String(error)));
  process.exitCode = 1;
});