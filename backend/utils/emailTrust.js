import { promises as dns } from 'node:dns';
import { isDisposableDomain } from '../data/disposable-domains.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const DNS_TIMEOUT_MS = 2000;
const ROLE_BASED_PREFIXES = new Set(['admin', 'info', 'test', 'support', 'sales', 'noreply', 'no-reply', 'postmaster', 'webmaster', 'abuse', 'security', 'root', 'hostmaster', 'usenet', 'news', 'ftp', 'www', 'mail', 'email', 'help', 'contact', 'billing', 'accounts', 'marketing', 'hr', 'jobs', 'careers', 'privacy', 'legal', 'compliance', 'dpo', 'gdpr', 'ops', 'devops', 'sysadmin', 'admin', 'administrator']);

/**
 * Normalise email for storage/comparison: lowercase + trim.
 * Does NOT remove dots/plus for stored email — only for rate-limit key.
 */
export function normaliseEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

/**
 * Normalise email for rate-limit KEY only (gmail-style).
 * Removes dots and plus-addressing for gmail/googlemail.
 * Other providers keep as-is (just lowercased).
 */
export function normaliseEmailForRateLimit(email) {
  const norm = normaliseEmail(email);
  const atIndex = norm.indexOf('@');
  if (atIndex === -1) return norm;
  const local = norm.slice(0, atIndex);
  const domain = norm.slice(atIndex + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const cleanedLocal = local.replace(/\./g, '').split('+')[0];
    return `${cleanedLocal}@${domain}`;
  }
  return norm;
}

/**
 * Check for control characters or unicode tricks in email.
 */
function hasControlChars(str) {
  // eslint-disable-next-line no-control-regex
  return /[\u0000-\u001F\u007F]/.test(str);
}

/**
 * Validate email address with trust checks.
 * Returns { valid: boolean, reason?: string, normalised?: string, rateLimitKey?: string }
 */
export async function validateEmailAddress(email, options = {}) {
  const {
    blockRoleEmails = false, // controlled by BLOCK_ROLE_EMAILS env flag
    checkDns = true,
    allowUnknownDns = true, // if DNS fails to respond, don't hard-fail
  } = options;

  // 1. Basic type/length/syntax
  if (typeof email !== 'string') {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_EMAIL_LENGTH) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }
  if (hasControlChars(trimmed)) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }

  // 2. Normalise
  const normalised = normaliseEmail(trimmed);
  const rateLimitKey = normaliseEmailForRateLimit(normalised);

  // 3. Split domain
  const atIndex = normalised.indexOf('@');
  if (atIndex <= 0 || atIndex === normalised.length - 1) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }
  const domain = normalised.slice(atIndex + 1);
  const localPart = normalised.slice(0, atIndex);

  // 4. Block disposable/temporary domains (including subdomains)
  if (isDisposableDomain(domain)) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }

  // 5. Optional role-based blocking for account creation
  if (blockRoleEmails && ROLE_BASED_PREFIXES.has(localPart)) {
    return { valid: false, reason: 'Please use a valid, permanent email address' };
  }

  // 6. DNS check (MX or A fallback)
  if (checkDns) {
    try {
      const dnsResult = await Promise.race([
        dns.resolveMx(domain),
        new Promise((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), DNS_TIMEOUT_MS)),
      ]);
      if (!dnsResult || dnsResult.length === 0) {
        // No MX records, try A record fallback
        try {
          await Promise.race([
            dns.resolve4(domain),
            new Promise((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), DNS_TIMEOUT_MS)),
          ]);
        } catch {
          if (!allowUnknownDns) {
            return { valid: false, reason: 'Please use a valid, permanent email address' };
          }
        }
      }
    } catch {
      if (!allowUnknownDns) {
        return { valid: false, reason: 'Please use a valid, permanent email address' };
      }
      // DNS failed to respond — allow code step to decide
    }
  }

  return { valid: true, normalised, rateLimitKey };
}

export { ROLE_BASED_PREFIXES, EMAIL_REGEX, MAX_EMAIL_LENGTH };