export const state = {
  config: null, user: null, csrf: null,
  voices: null,            // { configured, provider, count, voices, categories }
  favorites: new Set(),
  selectedVoiceId: localStorage.getItem('vv_voice') || null,
};

const PREF_KEY = 'vv_prefs';
export const prefs = {
  get() { try { return { language: 'hi', speed: 1, mode: 'ai', ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch { return { language: 'hi', speed: 1, mode: 'ai' }; } },
  set(patch) { try { localStorage.setItem(PREF_KEY, JSON.stringify({ ...prefs.get(), ...patch })); } catch { /* storage unavailable */ } },
};
export function selectVoice(id) { state.selectedVoiceId = id; try { localStorage.setItem('vv_voice', id); } catch { /* ignore */ } }

export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

let onAuthLost = () => {};
export const setAuthLostHandler = (fn) => { onAuthLost = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'X-Requested-With': 'voiceverse' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && state.csrf) headers['X-CSRF-Token'] = state.csrf;
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, credentials: 'same-origin', body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the server. Check your internet connection and try again.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON */ }
  if (!res.ok) {
    const e = new ApiError(res.status, data?.error?.code || 'error', data?.error?.message || `Request failed (${res.status}).`);
    if (res.status === 401 && e.code === 'auth_required' && state.user) { state.user = null; state.csrf = null; onAuthLost(); }
    throw e;
  }
  return data;
}

export async function ensureVoices(force = false) {
  if (state.voices && !force) return state.voices;
  state.voices = await api('/voices');
  return state.voices;
}

export async function loadFavorites() {
  if (!state.user) { state.favorites = new Set(); return; }
  try { state.favorites = new Set((await api('/favorites')).ids); } catch { /* non-fatal */ }
}

export function setSession(data) {
  state.user = data.user; state.csrf = data.csrf;
}
