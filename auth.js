import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { db, tx } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { str, email, password, cleanLine } from '../validate.js';
import { createSession, setSessionCookie, clearSessionCookie, destroySessionByToken, destroyOtherSessions, requireAuth } from '../security.js';

const r = Router();
const COST = 12;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', COST);

const authLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, _res, next) => next(new HttpError(429, 'rate_limited', 'Too many attempts. Please wait a few minutes and try again.')),
});

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt ?? u.created_at, consent: Boolean(u.consentAt ?? u.consent_at) });

r.get('/auth/me', (req, res) => {
  res.json(req.user ? { user: publicUser(req.user), csrf: req.csrf } : { user: null, csrf: null });
});

r.post('/auth/register', authLimiter, async (req, res) => {
  if (!config.allowRegistration) throw new HttpError(403, 'registration_closed', 'New registrations are closed on this server.');
  const name = cleanLine(str(req.body?.name, { name: 'Name', min: 1, max: 60 }));
  const mail = email(req.body?.email);
  const pw = password(req.body?.password);
  if (req.body?.consent !== true) throw new HttpError(400, 'consent_required', 'Please confirm you understand how your text is processed (see Privacy Policy).');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(mail)) throw new HttpError(409, 'email_taken', 'An account with this email already exists.');

  const hash = await bcrypt.hash(pw, COST);
  const now = new Date().toISOString();
  let id;
  try {
    id = Number(db.prepare('INSERT INTO users (email, name, password_hash, consent_at, created_at) VALUES (?, ?, ?, ?, ?)').run(mail, name, hash, now, now).lastInsertRowid);
  } catch { throw new HttpError(409, 'email_taken', 'An account with this email already exists.'); }
  const s = createSession(id);
  setSessionCookie(res, s);
  res.status(201).json({ user: publicUser({ id, name, email: mail, createdAt: now, consentAt: now }), csrf: s.csrf });
});

r.post('/auth/login', authLimiter, async (req, res) => {
  const mail = email(req.body?.email);
  const pw = str(req.body?.password, { name: 'Password', min: 1, max: 128, trim: false });
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(mail);
  const ok = await bcrypt.compare(pw, row ? row.password_hash : DUMMY_HASH);   // constant-ish time whether or not the user exists
  if (!row || !ok) throw new HttpError(401, 'bad_credentials', 'Incorrect email or password.');
  destroySessionByToken(req.sessionToken);
  const s = createSession(row.id);
  setSessionCookie(res, s);
  res.json({ user: publicUser(row), csrf: s.csrf });
});

r.post('/auth/logout', (req, res) => {
  destroySessionByToken(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

r.patch('/account', requireAuth, (req, res) => {
  const name = cleanLine(str(req.body?.name, { name: 'Name', min: 1, max: 60 }));
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ user: publicUser({ ...req.user, name }) });
});

r.post('/account/consent', requireAuth, (req, res) => {
  const on = req.body?.consent === true;
  db.prepare('UPDATE users SET consent_at = ? WHERE id = ?').run(on ? new Date().toISOString() : null, req.user.id);
  res.json({ consent: on });
});

r.post('/account/password', authLimiter, requireAuth, async (req, res) => {
  const current = str(req.body?.currentPassword, { name: 'Current password', min: 1, max: 128, trim: false });
  const next = password(req.body?.newPassword);
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!(await bcrypt.compare(current, row.password_hash))) throw new HttpError(403, 'bad_credentials', 'Your current password is incorrect.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(next, COST), req.user.id);
  destroyOtherSessions(req.user.id, req.sessionToken);
  res.json({ ok: true });
});

r.get('/account/export', requireAuth, (req, res) => {
  const u = req.user;
  const projects = db.prepare('SELECT id, name, text, language, voice_id, voice_name, style, speed, model, chars, created_at FROM projects WHERE user_id = ? ORDER BY created_at').all(u.id);
  const favorites = db.prepare('SELECT voice_id FROM favorites WHERE user_id = ?').all(u.id).map((f) => f.voice_id);
  res.set('Content-Disposition', 'attachment; filename="voiceverse-my-data.json"');
  res.json({ exportedAt: new Date().toISOString(), account: { name: u.name, email: u.email, createdAt: u.createdAt, consentAt: u.consentAt }, favorites, projects });
});

/** Delete every project + audio file but keep the account. */
r.delete('/projects', requireAuth, (req, res) => {
  fs.rmSync(path.join(config.dataDir, 'audio', String(req.user.id)), { recursive: true, force: true });
  const n = Number(db.prepare('DELETE FROM projects WHERE user_id = ?').run(req.user.id).changes);
  res.json({ deleted: n });
});

/** Delete the account, all projects, audio, favourites, usage and sessions. */
r.delete('/account', authLimiter, requireAuth, async (req, res) => {
  const pw = str(req.body?.password, { name: 'Password', min: 1, max: 128, trim: false });
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!(await bcrypt.compare(pw, row.password_hash))) throw new HttpError(403, 'bad_credentials', 'Password is incorrect.');
  fs.rmSync(path.join(config.dataDir, 'audio', String(req.user.id)), { recursive: true, force: true });
  tx(() => db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id));   // cascades to sessions, projects, favourites, usage
  clearSessionCookie(res);
  res.json({ ok: true });
});

export default r;
