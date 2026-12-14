import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import './db.js';
import { HttpError } from './errors.js';
import { attachSession, csrfGuard, cleanupSessions } from './security.js';
import api from './routes/index.js';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  if (config.forceHttps) {
    app.use((req, res, next) => (req.secure ? next() : res.redirect(308, `https://${req.get('host')}${req.originalUrl}`)));
  }

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        mediaSrc: ["'self'", 'blob:', 'https:'],     // voice preview clips are hosted by the TTS provider
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        ...(config.forceHttps ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    hsts: config.forceHttps ? { maxAge: 15_552_000, includeSubDomains: true } : false,
    crossOriginEmbedderPolicy: false,
  }));
  app.use((_req, res, next) => { res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()'); next(); });

  const apiLimiter = rateLimit({
    windowMs: 60_000, limit: 240, standardHeaders: 'draft-7', legacyHeaders: false,
    handler: (_req, _res, next) => next(new HttpError(429, 'rate_limited', 'Too many requests. Please slow down.')),
  });

  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); },
    apiLimiter, express.json({ limit: '256kb' }), attachSession, csrfGuard, api);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'not_found', 'Not found.')));

  app.use(express.static(publicDir, { maxAge: config.isProd ? '1h' : 0, index: 'index.html' }));
  app.use((req, res) => (req.method === 'GET' ? res.sendFile(path.join(publicDir, 'index.html')) : res.status(404).end()));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'bad_json', message: 'Invalid request body.' } });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'Request is too large.' } });
    console.error('[error]', err?.stack || err);     // never logs request bodies (user text)
    res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.' } });
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createApp();
  cleanupSessions();
  setInterval(cleanupSessions, 3_600_000).unref();
  const server = app.listen(config.port, () => {
    console.log(`VOICEVERSE AI running on ${config.appUrl}  (provider ${config.elevenKey ? 'configured' : 'NOT configured – demo mode only'})`);
    if (config.isProd && !config.forceHttps) console.warn('⚠ NODE_ENV=production but FORCE_HTTPS is not true. Serve over HTTPS.');
  });
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
}
