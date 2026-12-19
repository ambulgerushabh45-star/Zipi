import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;

/**
 * requireAuth - validates access token from cookie, attaches req.user
 * Returns 401 if no valid token.
 */
export async function requireAuth(req, res, next) {
  try {
    const accessToken = req.cookies?.access_token;
    if (!accessToken) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    let payload;
    try {
      payload = jwt.verify(accessToken, JWT_ACCESS_SECRET, { issuer: 'zipi-api', audience: 'zipi-client' });
    } catch {
      return res.status(401).json({ error: 'Invalid or expired access token.' });
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User not found.' });
    }

    req.user = user;
    req.authPayload = payload;
    next();
  } catch (err) {
    console.error('requireAuth error:', err);
    return res.status(500).json({ error: 'Authentication error.' });
  }
}

/**
 * requireRole - checks user role after requireAuth
 * Usage: requireRole('admin') or requireRole(['admin', 'moderator'])
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const roles = allowedRoles.flat();
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions.' });
    }
    next();
  };
}

/**
 * optionalAuth - attaches user if valid token exists, but doesn't require it
 * Useful for routes that work for both authenticated and anonymous users
 */
export async function optionalAuth(req, res, next) {
  try {
    const accessToken = req.cookies?.access_token;
    if (!accessToken) {
      return next();
    }

    let payload;
    try {
      payload = jwt.verify(accessToken, JWT_ACCESS_SECRET, { issuer: 'zipi-api', audience: 'zipi-client' });
    } catch {
      return next();
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (user) {
      req.user = user;
      req.authPayload = payload;
    }
    next();
  } catch {
    next();
  }
}