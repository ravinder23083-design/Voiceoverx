import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, today } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { str, oneOf, num, cleanText, cleanLine } from '../validate.js';
import { requireAuth, userLimiter } from '../security.js';
import { LANGUAGE_CODES, getLanguage, modelFor, capabilities } from '../lib/languages.js';
import { STYLE_IDS } from '../lib/styles.js';
import { splitText } from '../lib/chunk.js';
import { concatMp3, looksLikeMp3, mp3ToWav, ffmpegAvailable } from '../lib/audio.js';
import * as provider from '../providers/elevenlabs.js';
import { getVoices } from './voices.js';

const r = Router();
const audioDir = (userId) => path.join(config.dataDir, 'audio', String(userId));
const audioPath = (userId, id) => path.join(audioDir(userId), `${id}.mp3`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const toProject = (p, full = false) => ({
  id: p.id, name: p.name, language: p.language, voiceId: p.voice_id, voiceName: p.voice_name, style: p.style,
  speed: p.speed, chars: p.chars, bytes: p.bytes, createdAt: p.created_at,
  text: full ? p.text : p.text.slice(0, 160),
});

function ownProject(req) {
  if (!UUID.test(req.params.id)) throw new HttpError(404, 'not_found', 'Project not found.');
  const p = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);   // user isolation
  if (!p) throw new HttpError(404, 'not_found', 'Project not found.');
  return p;
}

const usageToday = (userId) => db.prepare('SELECT chars, requests FROM usage WHERE user_id = ? AND day = ?').get(userId, today()) ?? { chars: 0, requests: 0 };

r.get('/usage', requireAuth, (req, res) => {
  const u = usageToday(req.user.id);
  const projects = db.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?').get(req.user.id).n;
  res.json({ today: u, projects, limits: { dailyChars: config.dailyChars, maxChars: config.maxChars, maxProjects: config.maxProjects } });
});

r.get('/projects', requireAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const rows = q
    ? db.prepare("SELECT * FROM projects WHERE user_id = ? AND (name LIKE ? ESCAPE '\\' OR text LIKE ? ESCAPE '\\' OR voice_name LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT 300").all(req.user.id, like, like, like)
    : db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 300').all(req.user.id);
  res.json({ projects: rows.map((p) => toProject(p)), wavAvailable: ffmpegAvailable });
});

r.get('/projects/:id', requireAuth, (req, res) => res.json({ project: toProject(ownProject(req), true) }));

r.patch('/projects/:id', requireAuth, (req, res) => {
  const p = ownProject(req);
  const name = cleanLine(str(req.body?.name, { name: 'Project name', min: 1, max: 80 }));
  db.prepare('UPDATE projects SET name = ? WHERE id = ?').run(name, p.id);
  res.json({ project: toProject({ ...p, name }) });
});

r.delete('/projects/:id', requireAuth, (req, res) => {
  const p = ownProject(req);
  fs.rmSync(audioPath(req.user.id, p.id), { force: true });
  db.prepare('DELETE FROM projects WHERE id = ?').run(p.id);
  res.json({ ok: true });
});

function disposition(name, ext) {
  const base = (name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60) || 'voiceverse-audio');
  const ascii = base.replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '').trim() || 'voiceverse-audio';
  return `attachment; filename="${ascii}.${ext}"; filename*=UTF-8''${encodeURIComponent(base)}.${ext}`;
}

r.get('/projects/:id/audio', requireAuth, async (req, res) => {
  const p = ownProject(req);
  const file = audioPath(req.user.id, p.id);
  if (!fs.existsSync(file)) throw new HttpError(404, 'not_found', 'The audio file for this project is missing.');
  const format = oneOf(req.query.format ?? 'mp3', ['mp3', 'wav'], 'Format');
  const download = req.query.download === '1';
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });

  if (format === 'wav') {
    if (!ffmpegAvailable) throw new HttpError(501, 'wav_unavailable', 'WAV export is not available on this server (ffmpeg is not installed).');
    let wav;
    try { wav = await mp3ToWav(fs.readFileSync(file)); }
    catch { throw new HttpError(500, 'convert_failed', 'Could not convert this audio to WAV.'); }
    res.set({ 'Content-Type': 'audio/wav', 'Content-Length': wav.length });
    if (download) res.set('Content-Disposition', disposition(p.name, 'wav'));
    return res.end(wav);
  }
  if (download) res.set('Content-Disposition', disposition(p.name, 'mp3'));
  res.type('audio/mpeg');
  res.sendFile(file, { acceptRanges: true, cacheControl: false, headers: { 'Cache-Control': 'private, no-store' } });
});

// ───────── generation ─────────
const inFlight = new Set();
const genLimiter = userLimiter({ max: 8, windowMs: 60_000, message: 'You are generating too quickly. Please wait a minute.' });

r.post('/generate', requireAuth, genLimiter, async (req, res) => {
  if (!provider.isConfigured()) throw new HttpError(503, 'not_configured', 'Voice generation is not configured on this server yet. The site owner must add a TTS API key.');
  if (!req.user.consentAt) throw new HttpError(403, 'consent_required', 'Turn on "Allow my text to be sent to the voice provider" in Settings to generate audio.');

  const b = req.body ?? {};
  const text = cleanText(str(b.text, { name: 'Text', min: 1, max: config.maxChars * 3, trim: false }));
  if (!text) throw new HttpError(400, 'validation', 'Please enter some text.');
  if (text.length > config.maxChars) throw new HttpError(413, 'too_long', `Text is too long. The limit is ${config.maxChars.toLocaleString()} characters per generation.`);
  const language = getLanguage(oneOf(b.language, LANGUAGE_CODES, 'Language'));
  const style = oneOf(b.style ?? 'normal', STYLE_IDS, 'Style');
  const voiceId = str(b.voiceId, { name: 'Voice', min: 8, max: 40 });
  const model = modelFor(language);
  const caps = capabilities(model);
  const speed = caps.speed ? num(b.speed, { name: 'Speed', min: 0.7, max: 1.2, optional: true }) : undefined;
  const name = b.name ? cleanLine(str(b.name, { name: 'Name', max: 80 })) : '';

  const used = usageToday(req.user.id);
  if (used.chars + text.length > config.dailyChars) {
    throw new HttpError(429, 'daily_limit', `Daily limit reached (${config.dailyChars.toLocaleString()} characters). You have ${Math.max(0, config.dailyChars - used.chars).toLocaleString()} left today.`);
  }
  if (db.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?').get(req.user.id).n >= config.maxProjects) {
    throw new HttpError(409, 'project_limit', `You have reached the limit of ${config.maxProjects} saved projects. Delete some to continue.`);
  }
  if (inFlight.has(req.user.id)) throw new HttpError(429, 'busy', 'Another generation is still running. Please wait for it to finish.');

  const voices = await getVoices();
  const voice = voices.find((v) => v.id === voiceId);
  if (!voice) throw new HttpError(400, 'validation', 'That voice is not available. Please choose another voice.');

  inFlight.add(req.user.id);
  let file;
  try {
    const chunks = splitText(text, 4000);
    const settings = provider.buildSettings(model, style, speed);
    const parts = [];
    for (let i = 0; i < chunks.length; i++) {
      parts.push(await provider.synthesize({
        text: chunks[i], voiceId, model, settings,
        previousText: i > 0 ? chunks[i - 1].slice(-300) : undefined,
        nextText: i < chunks.length - 1 ? chunks[i + 1].slice(0, 300) : undefined,
      }));
    }
    const audio = concatMp3(parts);
    if (!looksLikeMp3(audio) || audio.length < 500) throw new HttpError(502, 'provider_error', 'The voice provider returned invalid audio. Nothing was saved – please try again.');

    const id = crypto.randomUUID();
    fs.mkdirSync(audioDir(req.user.id), { recursive: true, mode: 0o700 });
    file = audioPath(req.user.id, id);
    fs.writeFileSync(file, audio, { mode: 0o600 });
    const now = new Date().toISOString();
    const title = name || `${text.replace(/\s+/g, ' ').slice(0, 32)}${text.length > 32 ? '…' : ''}`;
    db.prepare(`INSERT INTO projects (id, user_id, name, text, language, voice_id, voice_name, style, speed, model, chars, bytes, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, req.user.id, title, text, language.code, voice.id, voice.name, style, speed ?? null, model, text.length, audio.length, now);
    db.prepare(`INSERT INTO usage (user_id, day, chars, requests) VALUES (?, ?, ?, 1)
                ON CONFLICT(user_id, day) DO UPDATE SET chars = chars + excluded.chars, requests = requests + 1`).run(req.user.id, today(), text.length);
    res.status(201).json({ project: toProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(id), true) });
  } catch (e) {
    if (file) fs.rmSync(file, { force: true });
    throw e;
  } finally {
    inFlight.delete(req.user.id);
  }
});

export default r;
