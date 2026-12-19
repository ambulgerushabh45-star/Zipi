#!/usr/bin/env node
/**
 * ZIPI Drones & Controls - SMTP Test Script
 * Sends ONE plain test email to SUPERVISOR_EMAIL from env.
 * Refuses to run in production.
 * Prints only "MAIL OK" or "MAIL FAILED: <error.name> <error.code> <redacted message>"
 */

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Refuse to run in production
if (process.env.NODE_ENV === 'production') {
  console.error('MAIL FAILED: Script disabled in production');
  process.exit(1);
}

const supervisorEmail = process.env.SUPERVISOR_EMAIL?.trim();
if (!supervisorEmail) {
  console.error('MAIL FAILED: SUPERVISOR_EMAIL not set in .env');
  process.exit(1);
}

const SMTP_HOST = process.env.SMTP_HOST?.trim();
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER?.trim();
const SMTP_PASS = process.env.SMTP_PASS?.trim();

if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
  console.error('MAIL FAILED: SMTP credentials not configured (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)');
  process.exit(1);
}

import nodemailer from 'nodemailer';

const isImplicitTLS = SMTP_PORT === 465;

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: isImplicitTLS,
  requireTLS: !isImplicitTLS,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
  pool: true,
  maxConnections: 1,
  maxMessages: 1,
});

async function run() {
  try {
    await transporter.verify();
    
    const fromAddress = SMTP_USER;
    const info = await transporter.sendMail({
      from: `"ZIPI Drones & Controls Test" <${fromAddress}>`,
      to: supervisorEmail,
      subject: 'ZIPI Test Email',
      text: 'This is a test email from ZIPI Drones & Controls backend.\nIf you received this, SMTP is configured correctly.',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#050b14; color:#f1f5f9; padding:24px; border-radius:8px; max-width:600px; margin:0 auto;">
          <h2 style="color:#22d3ee;">ZIPI Test Email</h2>
          <p>This is a test email from ZIPI Drones &amp; Controls backend.</p>
          <p>If you received this, SMTP is configured correctly.</p>
          <p style="color:#94a3b8; font-size:12px;">Sent at: ${new Date().toISOString()}</p>
        </div>
      `,
    });

    console.log('MAIL OK');
  } catch (err) {
    const redacted = String(err?.message || err)
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
      .replace(/https?:\/\/[^\s]+/g, '[redacted]');
    console.error(`MAIL FAILED: ${err?.name || 'Error'} ${err?.code || 'NOCODE'} ${redacted.slice(0, 200)}`);
    process.exit(1);
  }
}

run();