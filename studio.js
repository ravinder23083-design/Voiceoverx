import { h, icon, toast, withLoading, clear, fmtTime } from '../ui.js';
import { api, state, prefs, ensureVoices, selectVoice, ApiError } from '../api.js';
import { createPlayer, togglePreview, stopPreview, toggleFavorite, downloadLinks, renameProject, deleteProject, errorBox } from '../components.js';
import { detectLanguage, SAMPLES, sentences } from '../lang.js';

export async function studioPage({ onLeave }) {
  const cfg = state.config;
  const root = h('div', { class: 'page stack' });
  let player = null, demoSpeaking = false;
  onLeave(() => { player?.destroy(); stopPreview(); speechSynthesis?.cancel?.(); });

  const aiReady = cfg.providerConfigured;
  let mode = aiReady && prefs.get().mode !== 'demo' ? 'ai' : 'demo';
  const body = h('div', { class: 'stack' });

  const modeTabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Voice mode' });
  const paintTabs = () => modeTabs.replaceChildren(
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'ai'), onclick: () => { mode = 'ai'; prefs.set({ mode }); speechSynthesis?.cancel?.(); paint(); } }, `AI voices (${cfg.providerName})`),
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'demo'), onclick: () => { mode = 'demo'; prefs.set({ mode }); player?.destroy(); player = null; paint(); } }, 'Demo mode (browser)'));

  root.append(h('div', {}, h('h1', {}, 'Voice ', h('span', { class: 'grad-text' }, 'Studio')), h('p', { class: 'muted' }, 'Choose a voice, enter your text, and generate audio.')), modeTabs, body);

  function paint() { paintTabs(); clear(body); body.append(mode === 'ai' ? aiPanel() : demoPanel()); }

  /* ─────────────── shared text step ─────────────── */
  function textStep({ langSel, max, onChange }) {
    const ta = h('textarea', { placeholder: 'Type or paste your script here… देवनागरी text works too.', 'aria-label': 'Text to convert to speech', dir: 'auto', spellcheck: 'false' });
    const counter = h('span', { class: 'counter small muted' });
    const hint = h('div', { class: 'hidden' });
    const update = () => {
      const n = ta.value.length;
      counter.textContent = `${n.toLocaleString()} / ${max.toLocaleString()} characters`;
      counter.classList.toggle('over', n > max);
      const d = detectLanguage(ta.value);
      const l = cfg.languages.find((x) => x.code === d);
      if (l && l.code !== langSel.value) {
        hint.className = 'row small';
        hint.replaceChildren(icon('globe', 16), `Looks like ${l.name}.`, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { langSel.value = l.code; langSel.dispatchEvent(new Event('change')); update(); } }, `Switch to ${l.name}`));
      } else hint.className = 'hidden';
      onChange?.(ta.value);
    };
    ta.addEventListener('input', update);
    const setLang = () => { const l = cfg.languages.find((x) => x.code === langSel.value); ta.lang = l?.bcp47 ?? 'en'; };
    langSel.addEventListener('change', () => { setLang(); update(); });
    setLang(); update();
    const el = h('div', { class: 'stack' }, ta,
      h('div', { class: 'row between' }, counter,
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { ta.value = SAMPLES[langSel.value] || SAMPLES['en-US']; update(); ta.focus(); } }, 'Try sample text'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { ta.value = ''; update(); ta.focus(); } }, 'Clear'))), hint);
    return { el, ta, update };
  }

  const langSelect = (value) => h('select', { 'aria-label': 'Language' }, cfg.languages.map((l) => h('option', { value: l.code, selected: l.code === value }, `${l.name} — ${l.native}`)));
  const slider = (label, { min, max, step, value, fmt }) => {
    const out = h('output', { class: 'small muted' }, fmt(value));
    const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
    input.addEventListener('input', () => { out.textContent = fmt(Number(input.value)); });
    return { input, el: h('label', { class: 'field' }, h('span', { class: 'row between' }, label, out), input) };
  };

  /* ─────────────── AI mode ─────────────── */
  function aiPanel() {
    if (!aiReady) return configScreen();
    const p = prefs.get();
    const lang = langSelect(p.language);
    const wrap = h('div', { class: 'stack' });
    const resultBox = h('div', {});
    let voices = [];
    const voicesPromise = ensureVoices().then((d) => { voices = d.voices; return d; });

    const voiceSel = h('select', { 'aria-label': 'Voice' });
    const favBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Add to favourites', onclick: (e) => toggleFavorite(voiceSel.value, e.currentTarget) }, icon('heart', 18));
    const prevBtn = h('button', { class: 'btn ghost', type: 'button', onclick: (e) => togglePreview(voices.find((v) => v.id === voiceSel.value)?.previewUrl, e.currentTarget) }, icon('play', 14), ' Preview');
    const voiceInfo = h('p', { class: 'small muted' });
    const syncVoice = () => {
      const v = voices.find((x) => x.id === voiceSel.value);
      if (v) { selectVoice(v.id); voiceInfo.textContent = v.description || ''; }
      const on = state.favorites.has(voiceSel.value);
      favBtn.classList.toggle('on', on); favBtn.setAttribute('aria-pressed', String(on));
      stopPreview();
    };
    voiceSel.onchange = syncVoice;
    voicesPromise.then((d) => {
      voiceSel.replaceChildren();
      const groups = new Map();
      for (const v of d.voices) { const key = v.primaryCategory ? d.categories.find((c) => c.id === v.primaryCategory).label : 'Other voices'; (groups.get(key) ?? groups.set(key, []).get(key)).push(v); }
      for (const [label, list] of groups) voiceSel.append(h('optgroup', { label }, list.map((v) => h('option', { value: v.id }, `${v.name}${v.languages.length ? ` — ${v.languages[0]}` : ''}`))));
      if (!d.voices.length) { voiceSel.append(h('option', { value: '' }, 'No voices available')); return; }
      voiceSel.value = d.voices.some((v) => v.id === state.selectedVoiceId) ? state.selectedVoiceId : d.voices[0].id;
      syncVoice();
    }).catch((e) => { wrap.prepend(errorBox(e.message, 'Could not load voices')); });

    const caps = () => cfg.languages.find((l) => l.code === lang.value).capabilities;
    const max = cfg.limits.maxChars;
    const speedCtl = slider('Speed', { min: 0.7, max: 1.2, step: 0.05, value: Math.min(1.2, Math.max(0.7, p.speed || 1)), fmt: (v) => `${v.toFixed(2)}×` });
    const volCtl = slider('Volume (playback)', { min: 0, max: 1, step: 0.05, value: 1, fmt: (v) => `${Math.round(v * 100)}%` });
    volCtl.input.addEventListener('input', () => player?.setVolume(Number(volCtl.input.value)));
    let style = 'normal';
    const styleBox = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Voice style' });
    const paintStyles = () => { clear(styleBox); cfg.styles.forEach((s) => styleBox.append(h('button', { class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(style === s.id), onclick: () => { style = s.id; paintStyles(); } }, s.label))); };
    paintStyles();
    const speedNote = h('p', { class: 'small muted' });
    const tuneBox = h('div', { class: 'stack' });
    const paintTune = () => {
      const c = caps();
      prefs.set({ language: lang.value });
      tuneBox.replaceChildren(
        c.style ? h('div', {}, h('p', { class: 'small muted' }, 'Style – tunes how expressive the delivery is.'), styleBox) : null,
        c.speed ? speedCtl.el : h('p', { class: 'small muted' }, 'Speed control is not supported by the model used for this language.'),
        volCtl.el,
        h('p', { class: 'small muted' }, 'Pitch control isn\'t offered by this provider (available in demo mode). English accent follows the voice you choose.'));
    };
    lang.addEventListener('change', paintTune); paintTune();

    const text = textStep({ langSel: lang, max });
    const errBox = h('div', {});
    const genBtn = h('button', { class: 'btn lg block', type: 'button' }, icon('sparkle', 18), 'Generate Audio');
    genBtn.onclick = async () => {
      errBox.replaceChildren();
      if (!state.user) { toast('Please sign in to generate AI audio.', { action: 'Sign in', onAction: () => { location.hash = '#/auth'; } }); return; }
      const t = text.ta.value.trim();
      if (!t) return void errBox.replaceChildren(errorBox('Enter some text first.', 'Nothing to convert'));
      if (t.length > max) return void errBox.replaceChildren(errorBox(`The limit is ${max.toLocaleString()} characters. Please shorten your text.`, 'Text is too long'));
      if (!voiceSel.value) return void errBox.replaceChildren(errorBox('Pick a voice first.', 'No voice selected'));
      const started = Date.now();
      const tick = setInterval(() => { genBtn.lastChild.textContent = `Generating… ${Math.round((Date.now() - started) / 1000)}s`; }, 1000);
      try {
        const { project } = await withLoading(genBtn, 'Generating…', () => api('/generate', { method: 'POST', body: {
          text: t, language: lang.value, voiceId: voiceSel.value, style, speed: caps().speed ? Number(speedCtl.input.value) : undefined } }));
        prefs.set({ speed: Number(speedCtl.input.value) });
        toast('Audio ready and saved to My Projects', { type: 'ok' });
        showResult(project);
      } catch (e) {
        const extra = e.code === 'consent_required' ? h('a', { href: '#/settings' }, 'Open Settings') : null;
        errBox.replaceChildren(errorBox(e.message, e instanceof ApiError && e.status === 0 ? 'Connection problem' : 'Audio was not generated'));
        if (extra) errBox.firstChild.append(extra);
      } finally { clearInterval(tick); }
    };

    function showResult(project) {
      player?.destroy();
      player = createPlayer(`/api/projects/${project.id}/audio`, { volume: Number(volCtl.input.value) });
      const title = h('strong', {}, project.name);
      resultBox.replaceChildren(h('section', { class: 'glass stack' },
        h('div', { class: 'step-title' }, h('b', {}, icon('check', 14)), h('h2', { style: null }, 'Your audio is ready')),
        h('div', { class: 'row between' }, title, h('span', { class: 'badge ok' }, `${project.chars.toLocaleString()} characters`)),
        player.el,
        h('div', { class: 'row' }, downloadLinks(project, cfg.wavAvailable),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => renameProject(project, (np) => { project.name = np.name; title.textContent = np.name; }) }, icon('edit', 14), ' Rename'),
          h('button', { class: 'btn danger sm', type: 'button', onclick: () => deleteProject(project, () => { player?.destroy(); player = null; resultBox.replaceChildren(); }) }, icon('trash', 14), ' Delete')),
        h('p', { class: 'small muted' }, 'Saved privately to ', h('a', { href: '#/projects' }, 'My Projects'), '.')));
      resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    wrap.append(
      !state.user && h('div', { class: 'alert' }, icon('lock', 20), h('div', {}, h('strong', {}, 'Sign in to generate AI audio'), h('p', {}, 'You can look around, but generation needs an account so your audio stays private. '), h('a', { href: '#/auth' }, 'Sign in or create an account'))),
      h('section', { class: 'glass' }, h('div', { class: 'step-title' }, h('b', {}, '1'), h('h2', { style: null }, 'Choose Voice')),
        h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Language', lang),
          h('label', { class: 'field' }, 'Voice', h('div', { class: 'row', style: null }, voiceSel, favBtn)), voiceInfo,
          h('div', { class: 'row' }, prevBtn, h('a', { class: 'btn ghost', href: '#/explore' }, 'Browse the library')))),
      h('section', { class: 'glass' }, h('div', { class: 'step-title' }, h('b', {}, '2'), h('h2', { style: null }, 'Enter Your Text')), text.el),
      h('section', { class: 'glass' }, h('div', { class: 'step-title' }, h('b', {}, '3'), h('h2', { style: null }, 'Preview Voice & Tune')), tuneBox,
        h('p', { class: 'small muted' }, 'Tap "Preview" in step 1 to hear a sample clip of the voice before you generate.')),
      h('section', { class: 'glass stack' }, h('div', { class: 'step-title' }, h('b', {}, '4'), h('h2', { style: null }, 'Generate Audio')),
        genBtn, errBox, h('p', { class: 'small muted' }, `Your text is sent to ${cfg.providerName} to create the audio. Long scripts are processed in parts automatically.`)),
      resultBox);
    return wrap;
  }

  function configScreen() {
    return h('section', { class: 'glass pad-lg stack' }, h('div', { class: 'alert warn' }, icon('alert', 22), h('div', {}, h('strong', {}, 'AI voice service is not configured'),
      h('p', {}, 'This server has no TTS API key, so real AI voice generation is switched off. We will never pretend audio was generated.'))),
      h('h2', {}, 'Site owner: set it up in 3 steps'),
      h('ol', { class: 'steps' }, h('li', {}, 'Create an API key at ', h('strong', {}, cfg.providerName), '.'),
        h('li', {}, 'Add it as ', h('code', {}, 'ELEVENLABS_API_KEY'), ' in your ', h('code', {}, '.env'), ' file or your host\'s environment settings.'),
        h('li', {}, 'Restart the server and reload this page.')),
      h('div', { class: 'row' }, h('a', { class: 'btn ghost', href: '#/help' }, 'Read the setup guide'),
        h('button', { class: 'btn', type: 'button', onclick: () => { mode = 'demo'; prefs.set({ mode }); paint(); } }, 'Try demo mode instead')));
  }

  /* ─────────────── Demo mode (browser speech synthesis) ─────────────── */
  function demoPanel() {
    const wrap = h('div', { class: 'stack' });
    if (!('speechSynthesis' in window)) {
      return h('div', { class: 'alert error' }, icon('alert', 20), h('div', {}, h('strong', {}, 'Demo mode is not supported'), h('p', {}, 'Your browser has no built-in speech synthesis. Try Chrome, Edge, Safari or Firefox.')));
    }
    const lang = langSelect(prefs.get().language);
    const voiceSel = h('select', { 'aria-label': 'Browser voice' });
    const note = h('div', {});
    const loadVoices = () => {
      const all = speechSynthesis.getVoices();
      const l = cfg.languages.find((x) => x.code === lang.value);
      const base = l.bcp47.split('-')[0].toLowerCase();
      const match = all.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(base));
      voiceSel.replaceChildren(...(match.length ? match : all).map((v) => h('option', { value: v.voiceURI }, `${v.name} (${v.lang})`)));
      note.replaceChildren(!all.length ? h('p', { class: 'small muted' }, 'Loading your device\'s voices…')
        : !match.length ? h('div', { class: 'alert warn' }, icon('info', 18), h('p', {}, `Your device has no ${l.name} voice installed, so other voices are listed and will mispronounce it. On Android: Settings → System → Languages → Text-to-speech → install ${l.name} voice data.`))
        : h('p', { class: 'small muted' }, `${match.length} ${l.name} voice${match.length === 1 ? '' : 's'} found on this device.`));
    };
    lang.addEventListener('change', () => { prefs.set({ language: lang.value }); loadVoices(); });
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    onLeave(() => speechSynthesis.removeEventListener('voiceschanged', loadVoices));
    loadVoices();

    const text = textStep({ langSel: lang, max: 10000 });
    const speed = slider('Speed', { min: 0.5, max: 2, step: 0.1, value: 1, fmt: (v) => `${v.toFixed(1)}×` });
    const pitch = slider('Pitch', { min: 0, max: 2, step: 0.1, value: 1, fmt: (v) => v.toFixed(1) });
    const vol = slider('Volume', { min: 0, max: 1, step: 0.05, value: 1, fmt: (v) => `${Math.round(v * 100)}%` });
    const status = h('div', { class: 'row', 'aria-live': 'polite' });
    const speakBtn = h('button', { class: 'btn', type: 'button' }, icon('play', 16), 'Speak');
    const pauseBtn = h('button', { class: 'btn ghost', type: 'button', disabled: true }, icon('pause', 16), 'Pause');
    const stopBtn = h('button', { class: 'btn ghost', type: 'button', disabled: true }, icon('stop', 16), 'Stop');
    const setState = (s) => {
      speakBtn.disabled = s !== 'idle'; pauseBtn.disabled = s === 'idle'; stopBtn.disabled = s === 'idle';
      pauseBtn.replaceChildren(icon(s === 'paused' ? 'play' : 'pause', 16), s === 'paused' ? 'Resume' : 'Pause');
      status.replaceChildren(s === 'speaking' ? [h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')), h('span', { class: 'small muted' }, 'Speaking (demo)…')] : s === 'paused' ? h('span', { class: 'small muted' }, 'Paused') : null);
    };
    let session = 0;
    speakBtn.onclick = () => {
      const t = text.ta.value.trim();
      if (!t) return toast('Enter some text first.', { type: 'error' });
      speechSynthesis.cancel();
      const mine = ++session;
      const v = speechSynthesis.getVoices().find((x) => x.voiceURI === voiceSel.value);
      const parts = sentences(t);
      let i = 0;
      const next = () => {
        if (mine !== session || i >= parts.length) { if (mine === session) setState('idle'); return; }
        const u = new SpeechSynthesisUtterance(parts[i++]);
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = cfg.languages.find((x) => x.code === lang.value).bcp47;
        u.rate = Number(speed.input.value); u.pitch = Number(pitch.input.value); u.volume = Number(vol.input.value);
        u.onend = next;
        u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') { toast('The browser could not speak this text.', { type: 'error' }); } if (mine === session) setState('idle'); };
        speechSynthesis.speak(u);
      };
      setState('speaking'); next();
    };
    pauseBtn.onclick = () => { if (speechSynthesis.paused) { speechSynthesis.resume(); setState('speaking'); } else { speechSynthesis.pause(); setState('paused'); } };
    stopBtn.onclick = () => { session++; speechSynthesis.cancel(); setState('idle'); };

    wrap.append(
      h('div', { class: 'alert demo-banner' }, icon('info', 22), h('div', {}, h('span', { class: 'badge warn' }, 'DEMO MODE'),
        h('p', {}, 'This uses your browser\'s built-in voices, not the AI service. Quality differs by device, there is no voice library, and audio cannot be saved or downloaded.'),
        !aiReady ? h('p', { class: 'small' }, 'The AI service is not configured on this server.') : null)),
      h('section', { class: 'glass' }, h('div', { class: 'step-title' }, h('b', {}, '1'), h('h2', { style: null }, 'Choose Voice')),
        h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Language', lang), h('label', { class: 'field' }, 'Browser voice', voiceSel), note)),
      h('section', { class: 'glass' }, h('div', { class: 'step-title' }, h('b', {}, '2'), h('h2', { style: null }, 'Enter Your Text')), text.el),
      h('section', { class: 'glass stack' }, h('div', { class: 'step-title' }, h('b', {}, '3'), h('h2', { style: null }, 'Tune')), speed.el, pitch.el, vol.el),
      h('section', { class: 'glass stack' }, h('div', { class: 'step-title' }, h('b', {}, '4'), h('h2', { style: null }, 'Speak')),
        h('div', { class: 'row' }, speakBtn, pauseBtn, stopBtn), status));
    return wrap;
  }

  paint();
  return root;
}
export { fmtTime };
