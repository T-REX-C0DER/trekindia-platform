import { query } from '../config/database.js';
import jwt from 'jsonwebtoken';

const COOKIE_NAME = 'trekindia_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Generate a signed JWT token for user session
 */
export function generateToken(user) {
  const secret = process.env.SESSION_SECRET;
  return jwt.sign(
    {
      user_id: user.user_id,
      email: user.email,
      session_version: user.session_version || 0,
      role: user.role
    },
    secret,
    { expiresIn: '7d' }
  );
}

/**
 * Verify JWT token
 */
export async function verifyToken(token) {
  const secret = process.env.SESSION_SECRET;
  try {
    const decoded = jwt.verify(token, secret);
    const { rows } = await query('SELECT role, session_version, username, full_name, profile_image, is_verified FROM users WHERE user_id = $1', [decoded.user_id]);
    if (!rows.length || rows[0].session_version !== (decoded.session_version || 0)) return null;
    return { ...decoded, ...rows[0] };
  } catch (err) {
    return null;
  }
}

/**
 * Set secure HttpOnly cookie on response
 */
export function setAuthCookie(res, token, remember = true) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    ...(remember ? { maxAge: SEVEN_DAYS_MS } : {}),
    path: '/'
  });
}

/**
 * Clear authentication cookie
 */
export function clearAuthCookie(res) {
  const isProduction = process.env.NODE_ENV === 'production';

  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/'
  });
}

export { COOKIE_NAME };
