import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';
import { HttpError } from './errors.js';

export const COOKIE_NAME = config.isProd ? '__Host-vv_sid' : 'vv_sid';
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  const expires = Date.now() + config.sessionDays * 86_400_000;
  db.prepare('INSERT INTO sessions (id_hash, user_id, csrf, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(sha256(token), userId, csrf, new Date().toISOString(), expires);
  return { token, csrf, expires };
}

export function setSessionCookie(res, { token, expires }) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, secure: config.isProd || config.forceHttps, sameSite: 'lax', path: '/', expires: new Date(expires),
  });
}
export const clearSessionCookie = (res) => res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: config.isProd || config.forceHttps, sameSite: 'lax', path: '/' });

export function destroySessionByToken(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE id_hash = ?').run(sha256(token));
}
export const destroyOtherSessions = (userId, keepToken) =>
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND id_hash != ?').run(userId, sha256(keepToken ?? ''));

/** Loads req.user / req.csrf / req.sessionToken when a valid session cookie is present. */
export function attachSession(req, _res, next) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  req.user = null;
  if (token) {
    const row = db.prepare(`SELECT s.csrf, s.expires_at, u.id, u.email, u.name, u.consent_at, u.created_at
                            FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?`).get(sha256(token));
    if (row && row.expires_at > Date.now()) {
      req.user = { id: row.id, email: row.email, name: row.name, consentAt: row.consent_at, createdAt: row.created_at };
      req.csrf = row.csrf;
      req.sessionToken = token;
    } else if (row) {
      db.prepare('DELETE FROM sessions WHERE id_hash = ?').run(sha256(token));
    }
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'auth_required', 'Please sign in to continue.'));
  next();
}

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
/** CSRF defence: same-origin check + custom header + per-session token for signed-in users. */
export function csrfGuard(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  const origin = req.get('origin');
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === req.get('host'); } catch { /* invalid origin */ }
    if (!ok) return next(new HttpError(403, 'bad_origin', 'Cross-site request blocked.'));
  } else if (!['same-origin', 'none', undefined].includes(req.get('sec-fetch-site'))) {
    return next(new HttpError(403, 'bad_origin', 'Cross-site request blocked.'));
  }
  if (req.get('x-requested-with') !== 'voiceverse') return next(new HttpError(403, 'bad_request', 'Missing request header.'));
  if (req.user) {
    const sent = Buffer.from(req.get('x-csrf-token') || '');
    const real = Buffer.from(req.csrf);
    if (sent.length !== real.length || !crypto.timingSafeEqual(sent, real)) return next(new HttpError(403, 'bad_csrf', 'Your session token is invalid. Please refresh the page.'));
  }
  next();
}

export function cleanupSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
}

/** Tiny in-memory per-key limiter (used per signed-in user for generation). */
export function userLimiter({ max, windowMs, message }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.every((t) => now - t > windowMs)) hits.delete(k); }, windowMs).unref();
  return (req, _res, next) => {
    const key = req.user?.id ?? req.ip;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return next(new HttpError(429, 'rate_limited', message));
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
