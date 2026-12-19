import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import Inquiry from '../models/Inquiry.js';
import Order from '../models/Order.js';
import EmailCode from '../models/EmailCode.js';
import { normaliseEmail, normaliseEmailForRateLimit } from '../utils/emailTrust.js';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const TYPE_LABELS = {
  order: 'Place an Order',
  dealer: 'Dealer / Partner',
  rfp: 'Enterprise RFP',
  support: 'Support Query',
};

/**
 * Escapes user-provided strings before inserting them into HTML email templates.
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function renderInquiryOrderSummary(inquiry) {
  const categories = Array.isArray(inquiry?.interests)
    ? inquiry.interests
        .filter((category) => typeof category === 'string' && category.trim())
        .map((category) =>
          category
            .replace(/[-_]+/g, ' ')
            .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
        )
        .join(', ')
    : '';
  const productName = typeof inquiry?.productName === 'string' ? inquiry.productName.trim() : '';
  const productSku = typeof inquiry?.productSku === 'string' ? inquiry.productSku.trim() : '';
  const product = [
    productName,
    productSku ? `(${productSku})` : '',
  ]
    .filter(Boolean)
    .join(' ') || inquiry?.product;
  const sectorLabels = {
    defence: 'Defence ISR',
    agriculture: 'Precision Agriculture',
  };
  const fields = [
    ['Reference', inquiry?.ref],
    ['Enquiry Type', TYPE_LABELS[inquiry?.type] || inquiry?.type],
    ['Category', categories],
    ['Product Name + SKU', product],
    ['Sector', sectorLabels[inquiry?.sector] || inquiry?.sector],
    ['Quantity', inquiry?.quantity],
    ['Timeline', inquiry?.timeline],
    ['Customer Name', inquiry?.name],
    ['Email', inquiry?.email],
    ['Phone', inquiry?.phone],
    ['Organisation', inquiry?.company],
    ['Region / Territory', inquiry?.region],
    ['Message', inquiry?.message],
  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim());

  const text = fields.map(([label, value]) => `${label}: ${value}`).join('\n');
  const html = `
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;color:#cbd5e1;margin:16px 0;">
      <tbody>
        ${fields
          .map(
            ([label, value]) => `
              <tr style="border-bottom:1px solid #1e293b;">
                <th scope="row" style="padding:8px 12px 8px 0;text-align:left;vertical-align:top;color:#94a3b8;font-weight:500;">
                  ${escapeHtml(label)}
                </th>
                <td style="padding:8px 0;white-space:pre-wrap;overflow-wrap:anywhere;">
                  ${escapeHtml(value).replace(/\r\n?|\n/g, '<br />')}
                </td>
              </tr>
            `
          )
          .join('')}
      </tbody>
    </table>
  `;

  return { html, text };
}

let cachedTransporter = null;

/**
 * Builds or returns the shared transporter.
 */
export function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  // For port 587: use STARTTLS (secure: false, requireTLS: true)
  // For port 465: use implicit TLS (secure: true)
  const isImplicitTLS = port === 465;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: isImplicitTLS,
    requireTLS: !isImplicitTLS, // Force STARTTLS for port 587
    auth: user && pass ? { user, pass } : undefined,
    // Connection pooling for better performance
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    rateDelta: 1000,
    rateLimit: 5,
  });

  return cachedTransporter;
}

/**
 * Allows test scripts or custom setups to set/override the shared transporter.
 */
export function setTransporter(transporter) {
  cachedTransporter = transporter;
}

/**
 * Verifies SMTP connectivity at startup.
 */
export async function verifySmtp() {
  const host = process.env.SMTP_HOST?.trim();
  const supervisor = process.env.SUPERVISOR_EMAIL?.trim();

  if (!host || !supervisor) {
    console.warn(
      '[mail] SMTP not configured. Emails will be skipped. To enable, configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SUPERVISOR_EMAIL in backend/.env.'
    );
    return false;
  }

  const transporter = getTransporter();
  if (!transporter) {
    console.warn('[mail] Unable to initialize SMTP transporter.');
    return false;
  }

  try {
    await transporter.verify();
    console.log('[mail] SMTP connection verified.');
    return true;
  } catch (err) {
    const errCode = err?.code || 'UNKNOWN';
    console.error(`[mail] SMTP verification failed (${errCode}).`);
    return false;
  }
}

/**
 * Get the base URL for email links and assets.
 * Uses PUBLIC_SITE_URL (required in production, must be https).
 * Falls back to CLIENT_ORIGIN for local development.
 */
function getPublicSiteUrl() {
  const url = process.env.PUBLIC_SITE_URL?.trim();
  if (url) return url;
  return process.env.CLIENT_ORIGIN?.trim() || 'http://localhost:5173';
}

/**
 * Builds the verification/reset link URL from PUBLIC_SITE_URL (or CLIENT_ORIGIN fallback).
 */
function buildAuthLink(path, email, token) {
  const origin = getPublicSiteUrl();
  const params = new URLSearchParams({ email, token });
  return `${origin.replace(/\/$/, '')}${path}?${params.toString()}`;
}

/**
 * Get the logo URL for emails - uses absolute URL from PUBLIC_SITE_URL
 */
export function getLogoUrl() {
  const baseUrl = getPublicSiteUrl();
  return `${baseUrl.replace(/\/$/, '')}/zipi-mark-transparent.png`;
}

/**
 * Sends a generic link email (verification or password reset).
 * Does not log links or tokens.
 */
async function sendAuthLinkEmail({ email, subject, textBody, htmlBody, purpose, devLogPrefix }) {
  const transporter = getTransporter();
  const mailDisabled = String(process.env.MAIL_DISABLED || 'false').toLowerCase() === 'true';

  if (!transporter || mailDisabled) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV] ${devLogPrefix} email skipped (SMTP not configured)`);
    }
    return { sent: false, reason: 'smtp_unconfigured_or_disabled' };
  }

  const fromAddress = process.env.SMTP_USER?.trim() || 'noreply@zipi.aero';

  try {
    const info = await transporter.sendMail({
      from: `"ZIPI Drones & Controls" <${fromAddress}>`,
      to: email,
      subject,
      text: textBody,
      html: htmlBody,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    return { sent: true, messageId: info.messageId, previewUrl: previewUrl || null };
  } catch (err) {
    const errCode = err?.code || 'ERROR';
    console.error(`[mail] ${devLogPrefix} failed for ${email} (${errCode}).`);
    return { sent: false, error: `${purpose}_email_failed`, code: errCode };
  }
}

/**
 * Sends email verification link.
 * Generates a 32-byte random token, stores SHA-256 hash in EmailCode, and emails the link.
 * Returns { sent: boolean, cooldown: number|null, reason?: string }
 */
export async function sendVerificationLink(email, ip) {
  // Use rate-limited email for cooldown checks (prevents +alias bypass)
  const rateLimitedEmail = normaliseEmailForRateLimit(email);
  // Use full normalized email for storage and link (preserves +alias)
  const storageEmail = normaliseEmail(email);
  const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

  // Check for cooldown on the most recent unused code (rate-limited email)
  const recentCode = await EmailCode.findOne({
    email: rateLimitedEmail,
    purpose: 'verify_email',
    usedAt: null,
  }).sort({ createdAt: -1 });

  const now = new Date();
  if (recentCode && recentCode.createdAt) {
    const elapsed = now - recentCode.createdAt;
    if (elapsed < RESEND_COOLDOWN_MS) {
      // Cooldown active - don't send new email
      return { sent: false, cooldown: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000), reason: 'cooldown' };
    }
  }

  // Generate 32-byte random token
  const token = crypto.randomBytes(32).toString('hex');
  // Hash token with SHA-256 for storage (not HMAC - token is random, not a code)
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const verifyUrl = buildAuthLink('/verify-email', email, token);

  // Invalidate any existing unused verification codes for this email (rate-limited)
  await EmailCode.updateMany(
    { email: rateLimitedEmail, purpose: 'verify_email', usedAt: null },
    { usedAt: new Date() }
  );

  // Store the token hash in EmailCode with 24-hour expiry (using storage email)
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await EmailCode.create({
    email: storageEmail,
    purpose: 'verify_email',
    codeHash: tokenHash,
    expiresAt,
    ip,
  });

  const textBody = [
    'ZIPI DRONES & CONTROLS // MISSION CONTROL DESK',
    'Verify Your Email Address',
    '',
    `Please click the link below to verify your email address:`,
    verifyUrl,
    '',
    'This link expires in 24 hours and can only be used once.',
    'If you did not create an account, please ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#050b14; color:#f1f5f9; padding:28px; border-radius:12px; max-width:640px; margin:0 auto;">
      <img src="${escapeHtml(getLogoUrl())}" alt="ZIPI INNOVATION" style="display:block;width:220px;height:auto;margin-bottom:18px;" />
      <p style="color:#22d3ee; font-size:11px; letter-spacing:2px; text-transform:uppercase; margin:0 0 8px; font-family:monospace;">
        ZIPI DRONES &amp; CONTROLS // EMAIL VERIFICATION
      </p>
      <h2 style="margin:0 0 16px; font-size:22px; color:#f1f5f9;">Verify Your Email Address</h2>
      <p style="margin:0 0 16px; color:#cbd5e1; line-height:1.6;">
        Thank you for registering with ZIPI Drones &amp; Controls. Please click the button below to verify your email address.
      </p>
      <p style="margin:24px 0; text-align:center;">
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:linear-gradient(90deg,#00c8e8,#0ea5e9);color:#050b14;font-weight:bold;padding:14px 28px;border-radius:8px;text-decoration:none;font-size:14px;">
          Verify Email Address
        </a>
      </p>
      <p style="margin:0 0 8px; color:#94a3b8; font-size:13px;">
        Or copy this link: <br/><a href="${escapeHtml(verifyUrl)}" style="color:#22d3ee;word-break:break-all;">${escapeHtml(verifyUrl)}</a>
      </p>
      <p style="margin:16px 0 0; color:#94a3b8; font-size:12px;">
        This link expires in 24 hours and can only be used once. If you did not create an account, please ignore this email.
      </p>
    </div>
  `;

  const mailResult = await sendAuthLinkEmail({
    email,
    subject: 'Verify your ZIPI Drones & Controls account',
    textBody,
    htmlBody,
    purpose: 'verify_email',
    devLogPrefix: 'Verification link',
  });
  return { sent: mailResult.sent, cooldown: null, reason: mailResult.reason };
}

/**
 * Sends password reset link.
 * Generates a 32-byte random token, stores SHA-256 hash in EmailCode, and emails the link.
 * Returns { sent: boolean, cooldown: number|null, reason?: string }
 */
export async function sendPasswordResetLink(email, ip) {
  // Use rate-limited email for cooldown checks (prevents +alias bypass)
  const rateLimitedEmail = normaliseEmailForRateLimit(email);
  // Use full normalized email for storage and link (preserves +alias)
  const storageEmail = normaliseEmail(email);
  const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

  // Check for cooldown on the most recent unused code (rate-limited email)
  const recentCode = await EmailCode.findOne({
    email: rateLimitedEmail,
    purpose: 'reset_password',
    usedAt: null,
  }).sort({ createdAt: -1 });

  const now = new Date();
  if (recentCode && recentCode.createdAt) {
    const elapsed = now - recentCode.createdAt;
    if (elapsed < RESEND_COOLDOWN_MS) {
      return { sent: false, cooldown: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000), reason: 'cooldown' };
    }
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const resetUrl = buildAuthLink('/reset-password', email, token);

  // Invalidate any existing unused reset codes for this email (rate-limited)
  await EmailCode.updateMany(
    { email: rateLimitedEmail, purpose: 'reset_password', usedAt: null },
    { usedAt: new Date() }
  );

  // Store the token hash in EmailCode with 30-minute expiry (using storage email)
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await EmailCode.create({
    email: storageEmail,
    purpose: 'reset_password',
    codeHash: tokenHash,
    expiresAt,
    ip,
  });

  const textBody = [
    'ZIPI DRONES & CONTROLS // MISSION CONTROL DESK',
    'Password Reset Request',
    '',
    `You requested a password reset for your ZIPI Drones & Controls account.`,
    `Please click the link below to set a new password:`,
    resetUrl,
    '',
    'This link expires in 30 minutes and can only be used once.',
    'If you did not request a password reset, please ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#050b14; color:#f1f5f9; padding:28px; border-radius:12px; max-width:640px; margin:0 auto;">
      <img src="${escapeHtml(getLogoUrl())}" alt="ZIPI INNOVATION" style="display:block;width:220px;height:auto;margin-bottom:18px;" />
      <p style="color:#22d3ee; font-size:11px; letter-spacing:2px; text-transform:uppercase; margin:0 0 8px; font-family:monospace;">
        ZIPI DRONES &amp; CONTROLS // PASSWORD RESET
      </p>
      <h2 style="margin:0 0 16px; font-size:22px; color:#f1f5f9;">Reset Your Password</h2>
      <p style="margin:0 0 16px; color:#cbd5e1; line-height:1.6;">
        You requested a password reset. Please click the button below to set a new password.
      </p>
      <p style="margin:24px 0; text-align:center;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:linear-gradient(90deg,#00c8e8,#0ea5e9);color:#050b14;font-weight:bold;padding:14px 28px;border-radius:8px;text-decoration:none;font-size:14px;">
          Reset Password
        </a>
      </p>
      <p style="margin:0 0 8px; color:#94a3b8; font-size:13px;">
        Or copy this link: <br/><a href="${escapeHtml(resetUrl)}" style="color:#22d3ee;word-break:break-all;">${escapeHtml(resetUrl)}</a>
      </p>
      <p style="margin:16px 0 0; color:#94a3b8; font-size:12px;">
        This link expires in 30 minutes and can only be used once. If you did not request a password reset, please ignore this email.
      </p>
    </div>
  `;

  const mailResult = await sendAuthLinkEmail({
    email,
    subject: 'Reset your ZIPI Drones & Controls password',
    textBody,
    htmlBody,
    purpose: 'reset_password',
    devLogPrefix: 'Password reset link',
  });
  return { sent: mailResult.sent, cooldown: null, reason: mailResult.reason };
}

/**
 * Sends a supervisor notification email for a Contact enquiry.
 * Updates inquiry.emailStatus and inquiry.emailError in MongoDB.
 */
export async function sendSupervisorNotification(inquiry) {
  const transporter = getTransporter();
  const supervisorEmail = process.env.SUPERVISOR_EMAIL?.trim();

  if (!transporter || !supervisorEmail) {
    if (inquiry?._id) {
      await Inquiry.findByIdAndUpdate(inquiry._id, {
        emailStatus: 'skipped',
        emailError: '',
      }).catch(() => {});
    }
    console.log(`[mail] Supervisor enquiry notification skipped for ${inquiry?.ref} (SMTP not configured)`);
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const fromAddress = process.env.SMTP_USER?.trim() || 'noreply@zipi.aero';
  const typeLabel = TYPE_LABELS[inquiry.type] || inquiry.type;
  const summary = renderInquiryOrderSummary(inquiry);

  const textBody = [
    `ZIPI DRONES & CONTROLS // MISSION CONTROL DESK`,
    `New ${typeLabel} Enquiry [${inquiry.ref}]`,
    ``,
    summary.text,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#050b14; color:#f1f5f9; padding:28px; border-radius:12px; max-width:640px; margin:0 auto;">
      <img src="${escapeHtml(getLogoUrl())}" alt="ZIPI INNOVATION" style="display:block;width:220px;height:auto;margin-bottom:18px;" />
      <p style="color:#22d3ee; font-size:11px; letter-spacing:2px; text-transform:uppercase; margin:0 0 8px; font-family:monospace;">
        ZIPI DRONES &amp; CONTROLS // MISSION CONTROL DESK
      </p>
      <h2 style="margin:0 0 16px; font-size:22px; color:#f1f5f9;">New Enquiry ${escapeHtml(inquiry.ref)} (${escapeHtml(typeLabel)})</h2>
      ${summary.html}
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"ZIPI Drones & Controls" <${fromAddress}>`,
      to: supervisorEmail,
      replyTo: inquiry.email,
      subject: `[ZIPI ${inquiry.ref}] New ${typeLabel} enquiry from ${inquiry.name}`,
      text: textBody,
      html: htmlBody,
    });

    if (inquiry?._id) {
      await Inquiry.findByIdAndUpdate(inquiry._id, {
        emailStatus: 'sent',
        emailError: '',
      }).catch(() => {});
    }

    const previewUrl = nodemailer.getTestMessageUrl(info);

    return { sent: true, messageId: info.messageId, previewUrl: previewUrl || null };
  } catch (err) {
    const errCode = err?.code || 'ERROR';

    if (inquiry?._id) {
      await Inquiry.findByIdAndUpdate(inquiry._id, {
        emailStatus: 'failed',
        emailError: `[${errCode}] Supervisor notification failed.`,
      }).catch(() => {});
    }

    console.error(`[mail] Supervisor notification failed for enquiry ${inquiry.ref} (${errCode}).`);
    return { sent: false, error: 'supervisor_notification_failed', code: errCode };
  }
}

/**
 * Sends a supervisor notification email for a Checkout order.
 * Updates order.emailStatus and order.emailError in MongoDB.
 */
export async function sendOrderSupervisorNotification(order) {
  const transporter = getTransporter();
  const supervisorEmail = process.env.SUPERVISOR_EMAIL?.trim();

  if (!transporter || !supervisorEmail) {
    if (order?._id) {
      await Order.findByIdAndUpdate(order._id, {
        emailStatus: 'skipped',
        emailError: '',
      }).catch(() => {});
    }
    console.log(`[mail] Supervisor order notification skipped for ${order?.ref} (SMTP not configured)`);
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const fromAddress = process.env.SMTP_USER?.trim() || 'noreply@zipi.aero';

  const safeRef = escapeHtml(order.ref);
  const safeName = escapeHtml(order.name);
  const safeEmail = escapeHtml(order.email);
  const safePhone = escapeHtml(order.phone);
  const safeCompany = escapeHtml(order.company || 'Not provided');
  const safeAddress = escapeHtml(
    `${order.address}, ${order.city}, ${order.state} ${order.postalCode}, ${order.country}`
  );
  const safeNotes = escapeHtml(order.notes || 'None');
  const safeClaimedTotal = escapeHtml(
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(order.claimedTotal || 0)
  );

  const itemsRowsHtml = (order.items || [])
    .map((item) => {
      const lineTotal = (item.unitPrice || 0) * (item.quantity || 1);
      const formattedUnit = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(item.unitPrice || 0);
      const formattedTotal = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(lineTotal);

      return `
        <tr style="border-bottom:1px solid #1e293b;">
          <td style="padding:8px 6px; font-weight:600; color:#f1f5f9;">
            ${escapeHtml(item.name)}
            ${item.color ? `<br/><span style="font-size:11px; color:#94a3b8;">Finish: ${escapeHtml(item.color)}</span>` : ''}
          </td>
          <td style="padding:8px 6px; text-align:center;">${escapeHtml(item.quantity)}</td>
          <td style="padding:8px 6px; text-align:right;">${escapeHtml(formattedUnit)}</td>
          <td style="padding:8px 6px; text-align:right; font-weight:bold; color:#22d3ee;">${escapeHtml(formattedTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const itemsText = (order.items || [])
    .map(
      (item) =>
        `- ${item.name} (${item.productId}${item.color ? `, ${item.color}` : ''}): Qty ${item.quantity} x $${item.unitPrice} = $${
          item.quantity * item.unitPrice
        }`
    )
    .join('\n');

  const textBody = [
    `ZIPI DRONES & CONTROLS // FLEET ORDER DISPATCH`,
    `New Order [${order.ref}] from ${order.name}`,
    ``,
    `Order Reference: ${order.ref}`,
    `Customer Name: ${order.name}`,
    `Email: ${order.email}`,
    `Phone: ${order.phone}`,
    `Company: ${order.company || 'Not provided'}`,
    `Shipping Address: ${order.address}, ${order.city}, ${order.state} ${order.postalCode}, ${order.country}`,
    `Notes: ${order.notes || 'None'}`,
    ``,
    `Ordered Items:`,
    itemsText,
    ``,
    `Claimed Total: ${safeClaimedTotal}`,
    ``,
    `Notice: Prices come from the customer's browser and are unverified. Supervisor to confirm the final amount.`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#050b14; color:#f1f5f9; padding:28px; border-radius:12px; max-width:660px; margin:0 auto;">
      <img src="${escapeHtml(getLogoUrl())}" alt="ZIPI INNOVATION" style="display:block;width:220px;height:auto;margin-bottom:18px;" />
      <p style="color:#22d3ee; font-size:11px; letter-spacing:2px; text-transform:uppercase; margin:0 0 8px; font-family:monospace;">
        ZIPI DRONES &amp; CONTROLS // FLEET ORDER DISPATCH
      </p>
      <h2 style="margin:0 0 16px; font-size:22px; color:#f1f5f9;">New Order ${safeRef}</h2>

      <div style="background:#08121f; border:1px solid #1e293b; border-radius:8px; padding:16px; margin-bottom:20px;">
        <h3 style="margin:0 0 10px; font-size:13px; text-transform:uppercase; letter-spacing:1px; color:#22d3ee; font-family:monospace;">Customer &amp; Shipping Depot</h3>
        <table style="width:100%; border-collapse:collapse; font-size:13px; color:#cbd5e1;">
          <tbody>
            <tr><td style="padding:4px 0; color:#94a3b8; width:140px;">Name</td><td style="padding:4px 0; font-weight:bold; color:#f1f5f9;">${safeName}</td></tr>
            <tr><td style="padding:4px 0; color:#94a3b8;">Email</td><td style="padding:4px 0;"><a href="mailto:${safeEmail}" style="color:#22d3ee; text-decoration:none;">${safeEmail}</a></td></tr>
            <tr><td style="padding:4px 0; color:#94a3b8;">Phone</td><td style="padding:4px 0;">${safePhone}</td></tr>
            <tr><td style="padding:4px 0; color:#94a3b8;">Company</td><td style="padding:4px 0;">${safeCompany}</td></tr>
            <tr><td style="padding:4px 0; color:#94a3b8;">Shipping Address</td><td style="padding:4px 0;">${safeAddress}</td></tr>
            <tr><td style="padding:4px 0; color:#94a3b8;">Notes</td><td style="padding:4px 0;">${safeNotes}</td></tr>
          </tbody>
        </table>
      </div>

      <div style="background:#0b1a2c; border:1px solid #1e293b; border-radius:8px; padding:16px; margin-bottom:20px;">
        <h3 style="margin:0 0 12px; font-size:13px; text-transform:uppercase; letter-spacing:1px; color:#22d3ee; font-family:monospace;">Order Manifest</h3>
        <table style="width:100%; border-collapse:collapse; font-size:13px; color:#cbd5e1;">
          <thead>
            <tr style="border-bottom:1px solid #334155; text-align:left; font-size:11px; text-transform:uppercase; color:#94a3b8;">
              <th style="padding:6px;">Product</th>
              <th style="padding:6px; text-align:center;">Qty</th>
              <th style="padding:6px; text-align:right;">Unit Price</th>
              <th style="padding:6px; text-align:right;">Line Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding:12px 6px 4px; text-align:right; font-weight:bold; color:#f1f5f9;">Claimed Total:</td>
              <td style="padding:12px 6px 4px; text-align:right; font-size:16px; font-weight:bold; color:#22d3ee; font-family:monospace;">${safeClaimedTotal}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div style="padding:12px 16px; border:1px dashed #fbbf24; border-radius:8px; background:rgba(251,191,36,0.08); color:#fde68a; font-size:12px; line-height:1.5;">
        <strong>Notice:</strong> Prices come from the customer&#39;s browser and are unverified. Supervisor to confirm the final amount.
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"ZIPI Drones & Controls" <${fromAddress}>`,
      to: supervisorEmail,
      replyTo: order.email,
      subject: `[ZIPI ${order.ref}] New order from ${order.name}`,
      text: textBody,
      html: htmlBody,
    });

    if (order?._id) {
      await Order.findByIdAndUpdate(order._id, {
        emailStatus: 'sent',
        emailError: '',
      }).catch(() => {});
    }

    const previewUrl = nodemailer.getTestMessageUrl(info);
    console.log(
      `[mail] Supervisor order email sent for ${order.ref} (messageId: ${info.messageId})${
        previewUrl ? ` | preview: ${previewUrl}` : ''
      }`
    );

    return { sent: true, messageId: info.messageId, previewUrl: previewUrl || null };
  } catch (err) {
    const errCode = err?.code || 'ERROR';

    if (order?._id) {
      await Order.findByIdAndUpdate(order._id, {
        emailStatus: 'failed',
        emailError: `[${errCode}] Supervisor notification failed.`,
      }).catch(() => {});
    }

    console.error(`[mail] Supervisor order notification failed for order ${order.ref} (${errCode}).`);
    return { sent: false, error: 'supervisor_notification_failed', code: errCode };
  }
}

/**
 * Sends a receipt email to the customer unless explicitly disabled.
 */
export async function sendCustomerConfirmation(inquiry) {
  const enabled = String(process.env.SEND_CUSTOMER_CONFIRMATION ?? 'true').toLowerCase() !== 'false';
  if (!enabled) {
    return { sent: false, reason: 'disabled' };
  }

  const transporter = getTransporter();
  if (!transporter || !inquiry?.email) {
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const safeRef = escapeHtml(inquiry.ref);
  const safeName = escapeHtml(inquiry.name);
  const safeType = escapeHtml(TYPE_LABELS[inquiry.type] || inquiry.type);
  const fromAddress = process.env.SMTP_USER?.trim() || 'noreply@zipi.aero';
  const summary = renderInquiryOrderSummary(inquiry);

  try {
    const info = await transporter.sendMail({
      from: `"ZIPI Drones & Controls" <${fromAddress}>`,
      to: inquiry.email,
      subject: `We received your enquiry, reference ${inquiry.ref}`,
      text: `Hello ${inquiry.name},\n\nWe received your enquiry (${TYPE_LABELS[inquiry.type] || inquiry.type}), reference ${inquiry.ref}.\n\n${summary.text}\n\nA ZIPI Drones & Controls supervisor has been assigned and will respond shortly.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background:#050b14; color:#f1f5f9; padding:24px; border-radius:12px;">
          <img src="${escapeHtml(getLogoUrl())}" alt="ZIPI INNOVATION" style="display:block;width:220px;height:auto;margin-bottom:18px;" />
          <p style="color:#22d3ee; font-size:11px; letter-spacing:2px; text-transform:uppercase; margin:0 0 8px; font-family:monospace;">
            ZIPI DRONES &amp; CONTROLS // RECEIPT CONFIRMATION
          </p>
          <h2 style="margin:0 0 12px; font-size:18px;">Hello ${safeName},</h2>
          <p style="margin:0 0 12px; color:#cbd5e1; line-height:1.6;">
            We received your enquiry (${safeType}), reference <strong style="color:#22d3ee; font-family:monospace;">${safeRef}</strong>.
          </p>
          ${summary.html}
          <p style="margin:0; color:#94a3b8; font-size:13px;">
            A ZIPI Drones &amp; Controls supervisor has been assigned and our team will respond shortly.
          </p>
        </div>
      `,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);

    return { sent: true, messageId: info.messageId, previewUrl: previewUrl || null };
  } catch (err) {
    const errCode = err?.code || 'ERROR';
    console.error(`[mail] Customer confirmation failed for enquiry ${inquiry.ref} (${errCode}).`);
    return { sent: false, error: 'customer_confirmation_failed', code: errCode };
  }
}
