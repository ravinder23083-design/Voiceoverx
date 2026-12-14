import { config } from '../config.js';
import { HttpError } from '../errors.js';
import { classify } from '../lib/voiceCategories.js';
import { getStyle } from '../lib/styles.js';

const BASE = 'https://api.elevenlabs.io';
export const PROVIDER_NAME = 'ElevenLabs';
export const isConfigured = () => Boolean(config.elevenKey);

/** Turn provider failures into honest, user-readable errors. Never leaks the API key. */
function mapError(status, body) {
  const detail = body?.detail;
  const providerStatus = typeof detail === 'object' ? detail?.status : undefined;
  const providerMsg = typeof detail === 'string' ? detail : detail?.message;
  if (status === 401 || providerStatus === 'invalid_api_key') return new HttpError(502, 'provider_auth', 'The voice provider rejected the server\'s API key. The site owner needs to check ELEVENLABS_API_KEY.');
  if (providerStatus === 'quota_exceeded' || status === 402) return new HttpError(502, 'provider_quota', 'The voice provider account has run out of credits. Please try again later or contact the site owner.');
  if (status === 429) return new HttpError(503, 'provider_busy', 'The voice provider is busy right now. Please wait a moment and try again.');
  if (status === 400 || status === 422) return new HttpError(422, 'provider_rejected', `The voice provider could not process this request${providerMsg ? `: ${String(providerMsg).slice(0, 200)}` : '.'}`);
  if (status === 404) return new HttpError(404, 'provider_voice_missing', 'That voice is no longer available from the provider.');
  return new HttpError(502, 'provider_error', 'The voice provider returned an error. Nothing was generated – please try again.');
}

async function call(path, { method = 'GET', body, timeoutMs = 60_000 } = {}) {
  if (!isConfigured()) throw new HttpError(503, 'not_configured', 'Voice generation is not configured on this server.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      signal: ctrl.signal,
      headers: { 'xi-api-key': config.elevenKey, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw e.name === 'AbortError'
      ? new HttpError(504, 'provider_timeout', 'The voice provider took too long to respond. Nothing was generated – please try again.')
      : new HttpError(502, 'provider_unreachable', 'Could not reach the voice provider. Nothing was generated – please try again.');
  } finally { clearTimeout(timer); }

  if (!res.ok) {
    let parsed = null;
    try { parsed = await res.json(); } catch { /* not JSON */ }
    throw mapError(res.status, parsed);
  }
  return res;
}

const LANG_NAMES = { en: 'English', hi: 'Hindi', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', ta: 'Tamil', bn: 'Bengali', te: 'Telugu', mr: 'Marathi', gu: 'Gujarati', pt: 'Portuguese', it: 'Italian', ar: 'Arabic', ko: 'Korean', zh: 'Chinese', ru: 'Russian', tr: 'Turkish', nl: 'Dutch', pl: 'Polish', id: 'Indonesian' };

export function normalizeVoice(v) {
  const l = v.labels || {};
  const gender = (l.gender || '').toLowerCase();
  const blob = [v.name, v.description, l.descriptive, l.description, l.use_case, l.usecase, l.accent, l.age].filter(Boolean).join(' ');
  const { categories, primary } = classify({ gender, age: l.age || '', blob });
  const verified = Array.isArray(v.verified_languages) ? [...new Set(v.verified_languages.map((x) => (x.language || '').toLowerCase()).filter(Boolean))] : [];
  const langCodes = verified.length ? verified : l.language ? [String(l.language).toLowerCase()] : [];
  return {
    id: v.voice_id,
    name: v.name,
    source: v.category || 'premade',            // premade | cloned | professional | generated …
    gender: gender === 'male' || gender === 'female' ? gender : 'neutral',
    age: l.age || null,
    accent: l.accent || null,
    description: (v.description || [l.descriptive, l.use_case].filter(Boolean).join(' · ') || '').slice(0, 220),
    languages: langCodes.map((c) => LANG_NAMES[c] || c.toUpperCase()),
    previewUrl: typeof v.preview_url === 'string' && v.preview_url.startsWith('https://') ? v.preview_url : null,
    categories,
    primaryCategory: primary,
  };
}

export async function fetchVoices() {
  const all = [];
  let token = null;
  for (let i = 0; i < 20; i++) {
    const qs = new URLSearchParams({ page_size: '100' });
    if (token) qs.set('next_page_token', token);
    let data;
    try {
      data = await (await call(`/v2/voices?${qs}`, { timeoutMs: 20_000 })).json();
    } catch (e) {
      if (i === 0 && e.code === 'provider_voice_missing') {          // older API: fall back to v1
        data = await (await call('/v1/voices', { timeoutMs: 20_000 })).json();
        all.push(...(data.voices || []));
        break;
      }
      throw e;
    }
    all.push(...(data.voices || []));
    if (!data.has_more || !data.next_page_token) break;
    token = data.next_page_token;
  }
  return all.filter((v) => v.voice_id && v.name).map(normalizeVoice);
}

/** Build voice_settings for the model family. */
export function buildSettings(model, styleId, speed) {
  const st = getStyle(styleId);
  if (/v3/i.test(model)) return { stability: st.v3 };
  const s = { stability: st.v2.stability, similarity_boost: 0.75, style: st.v2.style, use_speaker_boost: true };
  if (typeof speed === 'number') s.speed = Math.min(1.2, Math.max(0.7, speed));
  return s;
}

export async function synthesize({ text, voiceId, model, settings, previousText, nextText }) {
  const body = { text, model_id: model, voice_settings: settings };
  if (!/v3/i.test(model)) {
    if (previousText) body.previous_text = previousText;
    if (nextText) body.next_text = nextText;
  }
  const res = await call(`/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, { method: 'POST', body, timeoutMs: 90_000 });
  return Buffer.from(await res.arrayBuffer());
}
