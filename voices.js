import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../security.js';
import { CATEGORIES } from '../lib/voiceCategories.js';
import * as provider from '../providers/elevenlabs.js';

const r = Router();
const TTL = 10 * 60_000;
let cache = { at: 0, voices: [] };

export async function getVoices() {
  if (!provider.isConfigured()) return [];
  if (Date.now() - cache.at < TTL && cache.voices.length) return cache.voices;
  try {
    cache = { at: Date.now(), voices: await provider.fetchVoices() };
  } catch (e) {
    if (cache.voices.length) return cache.voices;   // serve the last good list if the provider hiccups
    throw e;
  }
  return cache.voices;
}

const limiter = rateLimit({
  windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, _res, next) => next(new HttpError(429, 'rate_limited', 'Too many requests. Please slow down.')),
});

r.get('/voices', limiter, async (_req, res) => {
  const configured = provider.isConfigured();
  const voices = await getVoices();
  const categories = CATEGORIES.map((c) => ({ ...c, count: voices.filter((v) => v.categories.includes(c.id)).length }));
  res.json({ configured, provider: provider.PROVIDER_NAME, count: voices.length, voices, categories });
});

const VOICE_ID = /^[A-Za-z0-9]{8,40}$/;
r.get('/favorites', requireAuth, (req, res) => {
  res.json({ ids: db.prepare('SELECT voice_id FROM favorites WHERE user_id = ?').all(req.user.id).map((f) => f.voice_id) });
});
r.put('/favorites/:voiceId', requireAuth, (req, res) => {
  if (!VOICE_ID.test(req.params.voiceId)) throw new HttpError(400, 'validation', 'Invalid voice.');
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, voice_id) VALUES (?, ?)').run(req.user.id, req.params.voiceId);
  res.json({ ok: true });
});
r.delete('/favorites/:voiceId', requireAuth, (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND voice_id = ?').run(req.user.id, req.params.voiceId);
  res.json({ ok: true });
});

export default r;
