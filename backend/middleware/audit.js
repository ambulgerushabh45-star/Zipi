import crypto from 'node:crypto';

/**
 * Minimal audit logging - no sensitive data (passwords, codes, tokens).
 * Logs: event type, user id (or 'anonymous'), time, IP hash.
 */

function hashIp(ip) {
  if (!ip) return 'unknown';
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
}

const SENSITIVE_FIELDS = new Set([
  'password', 'passwordHash', 'currentPassword', 'newPassword',
  'code', 'codeHash', 'token', 'refreshToken', 'accessToken',
  'authorization', 'cookie', 'x-admin-key', 'x-csrf-token',
]);

function sanitizeForAudit(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_FIELDS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (value && typeof value === 'object') {
      sanitized[key] = sanitizeForAudit(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function auditLog(eventType, extra = {}) {
  return (req, res, next) => {
    const originalSend = res.send;
    res.send = function (body) {
      const statusCode = res.statusCode;
      const isError = statusCode >= 400;

      // Only log certain event types or errors
      const shouldLog = isError || ['auth_login', 'auth_logout', 'auth_register', 'auth_password_reset', 'auth_password_change', 'admin_action'].includes(eventType);

      if (shouldLog) {
        const logEntry = {
          event: eventType,
          userId: req.user?._id?.toString() || 'anonymous',
          time: new Date().toISOString(),
          ipHash: hashIp(req.ip),
          method: req.method,
          path: req.path,
          statusCode,
          ...extra,
        };

        // Don't log request bodies for auth routes (they contain codes/passwords)
        const isAuthRoute = req.path.startsWith('/api/auth/');
        if (!isAuthRoute && req.body && Object.keys(req.body).length > 0) {
          logEntry.body = sanitizeForAudit(req.body);
        }

        console.log(`[audit] ${JSON.stringify(logEntry)}`);
      }

      return originalSend.call(this, body);
    };
    next();
  };
}

/**
 * Special audit for admin actions - logs more context
 */
export function auditAdmin(action) {
  return (req, res, next) => {
    const originalSend = res.send;
    res.send = function (body) {
      const logEntry = {
        event: 'admin_action',
        action,
        userId: req.user?._id?.toString() || 'unknown',
        time: new Date().toISOString(),
        ipHash: hashIp(req.ip),
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        target: req.params?.ref || req.params?.id || req.body?.ref || null,
      };
      console.log(`[audit] ${JSON.stringify(logEntry)}`);
      return originalSend.call(this, body);
    };
    next();
  };
}