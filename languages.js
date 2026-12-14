import { config } from '../config.js';

// tier "v3" = languages that need the newer multilingual model (Indic scripts not covered by multilingual_v2)
export const LANGUAGES = [
  { code: 'hi',       name: 'Hindi',        native: 'हिन्दी',        bcp47: 'hi-IN', tier: 'v2' },
  { code: 'en-US',    name: 'English (US)', native: 'English (US)', bcp47: 'en-US', tier: 'v2' },
  { code: 'en-GB',    name: 'English (UK)', native: 'English (UK)', bcp47: 'en-GB', tier: 'v2' },
  { code: 'hinglish', name: 'Hinglish',     native: 'Hinglish',     bcp47: 'hi-IN', tier: 'v2' },
  { code: 'bn',       name: 'Bengali',      native: 'বাংলা',         bcp47: 'bn-IN', tier: 'v3' },
  { code: 'ta',       name: 'Tamil',        native: 'தமிழ்',         bcp47: 'ta-IN', tier: 'v2' },
  { code: 'te',       name: 'Telugu',       native: 'తెలుగు',        bcp47: 'te-IN', tier: 'v3' },
  { code: 'mr',       name: 'Marathi',      native: 'मराठी',         bcp47: 'mr-IN', tier: 'v3' },
  { code: 'gu',       name: 'Gujarati',     native: 'ગુજરાતી',       bcp47: 'gu-IN', tier: 'v3' },
  { code: 'es',       name: 'Spanish',      native: 'Español',      bcp47: 'es-ES', tier: 'v2' },
  { code: 'fr',       name: 'French',       native: 'Français',     bcp47: 'fr-FR', tier: 'v2' },
  { code: 'de',       name: 'German',       native: 'Deutsch',      bcp47: 'de-DE', tier: 'v2' },
  { code: 'ja',       name: 'Japanese',     native: '日本語',         bcp47: 'ja-JP', tier: 'v2' },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);
export const getLanguage = (code) => LANGUAGES.find((l) => l.code === code);
export const modelFor = (lang) => (lang.tier === 'v3' ? config.modelIndic : config.modelDefault);

/** What the connected provider/model really supports. The UI only shows controls that are true here. */
export function capabilities(model) {
  const v3 = /v3/i.test(model);
  return {
    model,
    style: true,          // mapped onto the model's stability / expressiveness settings
    speed: !v3,           // voice_settings.speed is not available on the v3 model
    pitch: false,         // ElevenLabs has no pitch parameter
    volume: true,         // applied in the player
    styleMode: v3 ? 'discrete' : 'continuous',
  };
}

export const publicLanguages = () => LANGUAGES.map((l) => ({
  code: l.code, name: l.name, native: l.native, bcp47: l.bcp47,
  capabilities: capabilities(modelFor(l)),
}));
