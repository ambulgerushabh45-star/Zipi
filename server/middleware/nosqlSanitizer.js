/**
 * NoSQL injection sanitizer - rejects request bodies/queries containing
 * MongoDB operators ($where, $ne, $gt, etc.) or keys with "." or starting with "$".
 * Applied to auth and form routes.
 */

const FORBIDDEN_KEY_PATTERNS = [
  /^\$/,           // keys starting with $
  /\./,            // keys containing .
];

const FORBIDDEN_OPERATORS = new Set([
  '$where', '$expr', '$jsonSchema', '$mod', '$regex', '$text', '$exists',
  '$type', '$all', '$elemMatch', '$size', '$bitsAllSet', '$bitsAllClear',
  '$bitsAnySet', '$bitsAnyClear', '$comment', '$ne', '$eq', '$gt', '$gte',
  '$lt', '$lte', '$in', '$nin', '$and', '$or', '$not', '$nor',
]);

function isDangerousKey(key) {
  if (typeof key !== 'string') return false;
  return FORBIDDEN_KEY_PATTERNS.some((pattern) => pattern.test(key)) || FORBIDDEN_OPERATORS.has(key);
}

function sanitizeObject(obj, path = '') {
  if (obj === null || obj === undefined) return false;
  if (typeof obj !== 'object') return false;

  for (const key of Object.keys(obj)) {
    const fullPath = path ? `${path}.${key}` : key;
    if (isDangerousKey(key)) {
      return { path: fullPath, key };
    }
    const value = obj[key];
    if (value !== null && typeof value === 'object') {
      const result = sanitizeObject(value, fullPath);
      if (result) return result;
    }
  }
  return false;
}

/**
 * Middleware to reject requests with NoSQL injection attempts in body or query.
 * Apply to auth routes and form submission routes.
 */
export function nosqlSanitizer(req, res, next) {
  // Check body
  if (req.body && typeof req.body === 'object') {
    const bodyResult = sanitizeObject(req.body);
    if (bodyResult) {
      console.warn(`[security] NoSQL injection attempt blocked in body: ${bodyResult.path}`);
      return res.status(400).json({ error: 'Invalid request payload.' });
    }
  }

  // Check query params
  if (req.query && typeof req.query === 'object') {
    const queryResult = sanitizeObject(req.query);
    if (queryResult) {
      console.warn(`[security] NoSQL injection attempt blocked in query: ${queryResult.path}`);
      return res.status(400).json({ error: 'Invalid query parameters.' });
    }
  }

  next();
}

/**
 * Lightweight version for routes that need to accept some dynamic keys
 * (e.g., search). Only blocks explicit operator keys at root level.
 */
export function nosqlSanitizerLight(req, res, next) {
  const check = (obj, source) => {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      if (FORBIDDEN_OPERATORS.has(key)) {
        console.warn(`[security] NoSQL operator blocked in ${source}: ${key}`);
        return res.status(400).json({ error: 'Invalid request.' });
      }
    }
  };

  check(req.body, 'body');
  check(req.query, 'query');
  next();
}