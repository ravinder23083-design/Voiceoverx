import path from 'node:path';

try { process.loadEnvFile(); } catch { /* no .env file – real environment variables are used */ }

const env = process.env;
const int = (k, d) => { const n = parseInt(env[k] ?? '', 10); return Number.isFinite(n) && n > 0 ? n : d; };
const bool = (k, d = false) => (env[k] === undefined || env[k] === '' ? d : /^(1|true|yes)$/i.test(env[k]));

export const config = {
  appName: 'VOICEVERSE AI',
  tagline: 'Every Word Deserves a Voice.',
  nodeEnv: env.NODE_ENV || 'development',
  isProd: env.NODE_ENV === 'production',
  port: int('PORT', 3000),
  appUrl: env.APP_URL || `http://localhost:${int('PORT', 3000)}`,
  dataDir: path.resolve(env.DATA_DIR || './data'),
  forceHttps: bool('FORCE_HTTPS', false),
  trustProxy: bool('TRUST_PROXY', false),
  allowRegistration: bool('ALLOW_REGISTRATION', true),
  sessionDays: int('SESSION_DAYS', 14),
  contactEmail: env.CONTACT_EMAIL || '',

  elevenKey: (env.ELEVENLABS_API_KEY || '').trim(),
  modelDefault: env.ELEVEN_MODEL_DEFAULT || 'eleven_multilingual_v2',
  modelIndic: env.ELEVEN_MODEL_INDIC || 'eleven_v3',

  maxChars: int('MAX_CHARS_PER_REQUEST', 10000),
  dailyChars: int('DAILY_CHAR_LIMIT', 30000),
  maxProjects: int('MAX_PROJECTS_PER_USER', 200),
};
