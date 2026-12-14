import { h, icon, toast, fmtTime, fmtDate, fmtBytes, confirmDialog, promptDialog } from './ui.js';
import { api, state, selectVoice, ApiError } from './api.js';

/* ───────── audio player with real waveform ───────── */
const players = new Set();
let audioCtx;

export function createPlayer(src, { volume = 1 } = {}) {
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.src = src;
  audio.volume = volume;
  players.add(audio);

  const canvas = h('canvas', { class: 'wave', role: 'img', 'aria-label': 'Audio waveform. Click or tap to jump to a position.' });
  const playBtn = h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Play' }, icon('play', 16), h('span', {}, 'Play'));
  const stopBtn = h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Stop', title: 'Stop' }, icon('stop', 14));
  const replayBtn = h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Replay from start', title: 'Replay' }, icon('replay', 16));
  const time = h('span', { class: 'time' }, '0:00 / 0:00');
  const seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, step: 1, 'aria-label': 'Seek' });
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: volume, 'aria-label': 'Volume' });
  const el = h('div', { class: 'player' }, canvas,
    h('div', { class: 'controls' }, playBtn, stopBtn, replayBtn, h('span', { class: 'vol' }, icon('volume', 16), vol), time), seek);

  let peaks = null, raf = 0, dead = false;

  const setPlayLabel = (playing) => {
    playBtn.replaceChildren(icon(playing ? 'pause' : 'play', 16), h('span', {}, playing ? 'Pause' : audio.currentTime > 0 && !audio.ended ? 'Resume' : 'Play'));
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };
  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, hgt = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const css = getComputedStyle(document.documentElement);
    const n = peaks ? peaks.length : 80, gap = 2, bw = Math.max(2, w / n - gap);
    const prog = audio.duration ? audio.currentTime / audio.duration : 0;
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, css.getPropertyValue('--accent').trim()); grad.addColorStop(1, css.getPropertyValue('--primary').trim());
    for (let i = 0; i < n; i++) {
      const v = peaks ? peaks[i] : 0.08;
      const bh = Math.max(3, v * (hgt - 14));
      g.fillStyle = i / n <= prog ? grad : 'rgba(185,170,203,.35)';
      g.beginPath(); g.roundRect(i * (bw + gap), (hgt - bh) / 2, bw, bh, 2); g.fill();
    }
  }
  function tick() {
    draw();
    time.textContent = `${fmtTime(audio.currentTime)} / ${fmtTime(audio.duration)}`;
    if (audio.duration) seek.value = Math.round((audio.currentTime / audio.duration) * 1000);
    if (!audio.paused && !dead) raf = requestAnimationFrame(tick);
  }

  audio.addEventListener('play', () => { for (const a of players) if (a !== audio) a.pause(); setPlayLabel(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); });
  audio.addEventListener('pause', () => { setPlayLabel(false); tick(); });
  audio.addEventListener('ended', () => { setPlayLabel(false); tick(); });
  audio.addEventListener('loadedmetadata', tick);
  audio.addEventListener('error', () => { time.textContent = 'Audio could not be loaded'; });

  playBtn.onclick = () => (audio.paused ? audio.play().catch(() => toast('Playback was blocked by the browser. Tap Play again.', { type: 'error' })) : audio.pause());
  stopBtn.onclick = () => { audio.pause(); audio.currentTime = 0; setPlayLabel(false); tick(); };
  replayBtn.onclick = () => { audio.currentTime = 0; audio.play().catch(() => {}); };
  seek.oninput = () => { if (audio.duration) { audio.currentTime = (seek.value / 1000) * audio.duration; tick(); } };
  vol.oninput = () => { audio.volume = Number(vol.value); };
  canvas.addEventListener('click', (e) => {
    if (!audio.duration) return;
    const r = canvas.getBoundingClientRect();
    audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration; tick();
  });
  const ro = new ResizeObserver(draw); ro.observe(canvas);

  // Decode the real audio to draw its actual waveform.
  (async () => {
    try {
      const buf = await (await fetch(src, { credentials: 'same-origin' })).arrayBuffer();
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const dec = await audioCtx.decodeAudioData(buf);
      if (dead) return;
      const ch = dec.getChannelData(0), N = 96, size = Math.floor(ch.length / N) || 1;
      const raw = Array.from({ length: N }, (_, i) => { let m = 0; for (let j = i * size; j < (i + 1) * size && j < ch.length; j += 8) m = Math.max(m, Math.abs(ch[j])); return m; });
      const top = Math.max(...raw) || 1;
      peaks = raw.map((v) => Math.max(0.06, v / top));
      draw();
    } catch { /* waveform is decorative – playback still works */ }
  })();

  setPlayLabel(false);
  requestAnimationFrame(draw);
  return {
    el, audio,
    setVolume(v) { audio.volume = v; vol.value = v; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); audio.pause(); audio.removeAttribute('src'); audio.load(); players.delete(audio); },
  };
}

/* ───────── voice preview (provider-hosted sample clips) ───────── */
let previewAudio = null, previewBtn = null;
export function stopPreview() {
  if (previewAudio) { previewAudio.pause(); previewAudio = null; }
  if (previewBtn) { previewBtn.replaceChildren(icon('play', 14), ' Preview'); previewBtn = null; }
}
export function togglePreview(url, btn) {
  if (previewBtn === btn) return stopPreview();
  stopPreview();
  if (!url) return toast('This voice has no preview clip. Generate a short sample in the Studio instead.', { type: 'info' });
  previewAudio = new Audio(url);
  previewBtn = btn;
  btn.replaceChildren(icon('stop', 14), ' Stop');
  previewAudio.addEventListener('ended', stopPreview);
  previewAudio.addEventListener('error', () => { stopPreview(); toast('The preview clip could not be loaded.', { type: 'error' }); });
  previewAudio.play().catch(() => { stopPreview(); toast('Preview was blocked by the browser. Tap again.', { type: 'error' }); });
}

export async function toggleFavorite(voiceId, btn) {
  if (!state.user) { toast('Sign in to save favourite voices.', { action: 'Sign in', onAction: () => { location.hash = '#/auth'; } }); return false; }
  const on = !state.favorites.has(voiceId);
  try {
    await api(`/favorites/${encodeURIComponent(voiceId)}`, { method: on ? 'PUT' : 'DELETE' });
    on ? state.favorites.add(voiceId) : state.favorites.delete(voiceId);
    btn?.classList.toggle('on', on);
    btn?.setAttribute('aria-pressed', String(on));
    btn?.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
    toast(on ? 'Added to favourites' : 'Removed from favourites', { type: 'ok', ms: 2000 });
    return on;
  } catch (e) { toast(e.message, { type: 'error' }); return null; }
}

const catLabel = (id) => state.voices?.categories.find((c) => c.id === id)?.label.replace(/ voices?$/i, '').replace(/ styles$/i, '') ?? id;

export function voiceCard(v, { onSelect, onFavChange } = {}) {
  const fav = state.favorites.has(v.id);
  const sel = state.selectedVoiceId === v.id;
  const prev = h('button', { class: 'btn ghost sm', type: 'button', onclick: (e) => togglePreview(v.previewUrl, e.currentTarget) }, icon('play', 14), ' Preview');
  const heart = h('button', { class: `icon-btn sm ${fav ? 'on' : ''}`, type: 'button', 'aria-pressed': String(fav), 'aria-label': fav ? 'Remove from favourites' : 'Add to favourites',
    onclick: async (e) => { const r = await toggleFavorite(v.id, e.currentTarget); if (r !== null) onFavChange?.(v, r); } }, icon('heart', 16));
  const selectBtn = h('button', { class: 'btn sm', type: 'button', onclick: () => { selectVoice(v.id); onSelect?.(v); } }, sel ? [icon('check', 14), ' Selected'] : 'Select voice');
  return h('article', { class: `glass voice ${sel ? 'selected' : ''}`, 'data-voice': v.id },
    h('div', { class: 'top' }, h('div', { class: 'avatar', 'aria-hidden': 'true' }, (v.name[0] || '?').toUpperCase()),
      h('div', {}, h('h3', {}, v.name), h('div', { class: 'small muted' }, v.languages.length ? v.languages.slice(0, 3).join(', ') : 'Multilingual'))),
    h('div', { class: 'meta' },
      h('span', { class: 'badge' }, v.primaryCategory ? catLabel(v.primaryCategory) : 'General'),
      h('span', { class: 'badge' }, v.gender === 'neutral' ? 'Neutral' : v.gender === 'male' ? 'Male' : 'Female'),
      v.accent && h('span', { class: 'badge' }, v.accent),
      v.source !== 'premade' && h('span', { class: 'badge warn' }, v.source)),
    h('p', { class: 'desc' }, v.description || 'A voice from your connected provider account.'),
    h('div', { class: 'row' }, prev, heart, selectBtn));
}

/* ───────── project card actions (rename / download / delete) ───────── */
export function downloadLinks(p, wavAvailable) {
  const dl = (fmt) => h('a', { class: 'btn ghost sm', href: `/api/projects/${p.id}/audio?format=${fmt}&download=1`, download: '' }, icon('download', 14), ` ${fmt.toUpperCase()}`);
  return [dl('mp3'), wavAvailable && dl('wav')];
}

export async function renameProject(p, onDone) {
  const name = await promptDialog({ title: 'Rename project', label: 'Project name', value: p.name, maxLength: 80 });
  if (name == null || !name.trim() || name.trim() === p.name) return;
  try { const { project } = await api(`/projects/${p.id}`, { method: 'PATCH', body: { name } }); toast('Project renamed', { type: 'ok' }); onDone?.(project); }
  catch (e) { toast(e.message, { type: 'error' }); }
}
export async function deleteProject(p, onDone) {
  if (!(await confirmDialog({ title: 'Delete this audio?', message: `"${p.name}" and its audio file will be permanently deleted.`, confirmLabel: 'Delete', danger: true }))) return;
  try { await api(`/projects/${p.id}`, { method: 'DELETE' }); toast('Project deleted', { type: 'ok' }); onDone?.(); }
  catch (e) { toast(e.message, { type: 'error' }); }
}

export const projectMeta = (p) => `${fmtDate(p.createdAt)} · ${p.voiceName} · ${p.language} · ${p.chars.toLocaleString()} chars · ${fmtBytes(p.bytes)}`;

export function signInPrompt(what = 'this page') {
  return h('div', { class: 'glass empty' }, icon('lock', 36), h('h2', {}, 'Sign in to continue'),
    h('p', {}, `Your account keeps ${what} private to you.`), h('a', { class: 'btn', href: '#/auth' }, 'Sign in or create account'));
}

export function errorBox(message, title = 'Something went wrong') {
  return h('div', { class: 'alert error', role: 'alert' }, icon('alert', 20), h('div', {}, h('strong', {}, title), h('p', {}, message)));
}
export { ApiError };
