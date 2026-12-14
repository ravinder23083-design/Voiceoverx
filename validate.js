import { HttpError } from './errors.js';

const bad = (msg) => new HttpError(400, 'validation', msg);

export function str(v, { name, min = 0, max = 1000, trim = true } = {}) {
  if (typeof v !== 'string') throw bad(`${name} is required.`);
  const s = trim ? v.trim() : v;
  if (s.length < min) throw bad(`${name} must be at least ${min} characters.`);
  if (s.length > max) throw bad(`${name} must be at most ${max} characters.`);
  return s;
}

export function oneOf(v, allowed, name) {
  if (!allowed.includes(v)) throw bad(`${name} is not valid.`);
  return v;
}

export function num(v, { name, min, max, optional = false }) {
  if (v === undefined || v === null || v === '') {
    if (optional) return undefined;
    throw bad(`${name} is required.`);
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw bad(`${name} must be between ${min} and ${max}.`);
  return n;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function email(v) {
  const s = str(v, { name: 'Email', min: 5, max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(s)) throw bad('Please enter a valid email address.');
  return s;
}

export function password(v) {
  const s = str(v, { name: 'Password', min: 10, max: 128, trim: false });
  if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) throw bad('Password needs at least 10 characters with letters and numbers.');
  return s;
}

/** Normalise user text: Unicode NFC, strip control characters (keeps newlines/tabs), tidy blank lines. */
export function cleanText(s) {
  return s
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

/** Single-line display names (project names, user names). */
export function cleanLine(s) {
  return s.normalize('NFC').replace(/[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
}
