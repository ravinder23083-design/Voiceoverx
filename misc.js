import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { str, email, cleanText, cleanLine } from '../validate.js';
import { publicLanguages } from '../lib/languages.js';
import { STYLES } from '../lib/styles.js';
import { ffmpegAvailable } from '../lib/audio.js';
import * as provider from '../providers/elevenlabs.js';

const r = Router();

r.get('/config', (_req, res) => {
  res.json({
    appName: config.appName,
    tagline: config.tagline,
    appUrl: config.appUrl,
    providerConfigured: provider.isConfigured(),
    providerName: provider.PROVIDER_NAME,
    languages: publicLanguages(),
    styles: STYLES.map(({ id, label }) => ({ id, label })),
    limits: { maxChars: config.maxChars, dailyChars: config.dailyChars, maxProjects: config.maxProjects },
    wavAvailable: ffmpegAvailable,
    registrationOpen: config.allowRegistration,
    contactEmail: config.contactEmail,
  });
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, _res, next) => next(new HttpError(429, 'rate_limited', 'You have sent several messages recently. Please try again later.')),
});

r.post('/contact', contactLimiter, (req, res) => {
  const name = cleanLine(str(req.body?.name, { name: 'Name', min: 1, max: 80 }));
  const mail = email(req.body?.email);
  const message = cleanText(str(req.body?.message, { name: 'Message', min: 10, max: 2000, trim: false }));
  db.prepare('INSERT INTO contact_messages (name, email, message, created_at) VALUES (?, ?, ?, ?)').run(name, mail, message, new Date().toISOString());
  res.status(201).json({ ok: true });
});

export default r;
