import wsManager from '../websocket/wsServer.js';
import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import argon2 from 'argon2';
import { query } from '../config/database.js';
import { validatePassword } from '../utils/validation.js';
import { clearAuthCookie } from '../utils/cookies.js';

const digest = value => createHash('sha256').update(value).digest('hex');
const emailOf = value => {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : null;
};

export async function subscribe(req, res, next) {
  const email = emailOf(req.body.email);
  if (!email) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  try {
    await query('INSERT INTO newsletter_subscriptions (email) VALUES ($1) ON CONFLICT DO NOTHING', [email]);
    res.json({ success: true });
  } catch (err) { next(err); }
}

export async function requestLink(req, res, next) {
  const { SMTP_URL, SMTP_FROM, CLIENT_URL } = process.env;
  const email = emailOf(req.body.email);
  if (!email) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  if (!SMTP_URL || !SMTP_FROM || !CLIENT_URL) {
    return res.status(503).json({ success: false, message: 'Email delivery is not configured. No link was sent.' });
  }
  const purpose = req.body.purpose === 'verify' ? 'verify' : 'reset';
  try {
    const { rows } = await query('SELECT user_id, is_verified FROM users WHERE email = $1', [email]);
    if (rows.length && !(purpose === 'verify' && rows[0].is_verified)) {
      const token = randomBytes(32).toString('hex');
      const link = new URL('/auth.html', CLIENT_URL);
      link.hash = purpose + '=' + token;
      await query(`INSERT INTO account_email_tokens (user_id, purpose, digest, expires_at)
        VALUES ($1, $2, $3, NOW() + INTERVAL '30 minutes')
        ON CONFLICT (user_id, purpose) DO UPDATE SET digest = EXCLUDED.digest, expires_at = EXCLUDED.expires_at`,
        [rows[0].user_id, purpose, digest(token)]);
      const action = purpose === 'verify' ? 'Verify your email' : 'Reset your password';
      try {
        await nodemailer.createTransport(SMTP_URL).sendMail({
          from: SMTP_FROM, to: { address: email }, subject: action + ' for TrekIndia',
          text: action + ' using this link within 30 minutes.\n\n' + link.href +
            '\n\nYou can ignore this message if you did not request it.'
        });
      } catch {
        await query('DELETE FROM account_email_tokens WHERE digest = $1', [digest(token)]);
        return res.status(503).json({ success: false, message: 'Email delivery is unavailable. Please try again later.' });
      }
    }
    res.json({ success: true });
  } catch (err) { next(err); }
}

export async function redeemLink(req, res, next) {
  const { token, password } = req.body;
  const verify = req.body.purpose === 'verify';
  const errors = [];
  if (!verify) validatePassword(password, errors);
  if (errors.length) return res.status(400).json({ success: false, message: errors.join(' ') });
  const invalid = () => res.status(400).json({ success: false, message: 'This link is invalid or expired. Request another link.' });
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return invalid();
  try {
    const values = [digest(token), verify ? 'verify' : 'reset'];
    if (!verify) values.push(await argon2.hash(password, { type: argon2.argon2id }));
    const result = await query(`WITH redeemed AS (
      DELETE FROM account_email_tokens WHERE digest = $1 AND purpose = $2 AND expires_at > NOW() RETURNING user_id
    ) UPDATE users SET ${verify ? 'is_verified = TRUE' : 'password_hash = $3, session_version = session_version + 1'}
      WHERE user_id IN (SELECT user_id FROM redeemed) RETURNING user_id`, values);
    if (!result.rowCount) return invalid();
    if (!verify) {
      wsManager.disconnectUser(result.rows[0].user_id);
      clearAuthCookie(res);
    }
    res.json({ success: true });
  } catch (err) { next(err); }
}
