import { h, icon, fmtDate } from '../ui.js';
import { api, state, prefs, ensureVoices } from '../api.js';
import { createPlayer, signInPrompt } from '../components.js';

const greet = () => { const hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; };

export async function homePage({ onLeave }) {
  const cfg = state.config;
  const cards = [
    ['mic', 'Voice Over Generator', 'Type or paste your script and turn it into natural speech.', '#/studio'],
    ['grid', 'Voice Library', 'Browse real voices by category, language and gender.', '#/explore'],
    ['folder', 'My Projects', 'Replay, rename, download or delete your audio.', '#/projects'],
    ['heart', 'Favourite Voices', 'Quick access to the voices you love most.', '#/favourites'],
  ];

  const [usage, recent, voices] = await Promise.all([
    state.user ? api('/usage').catch(() => null) : null,
    state.user ? api('/projects').then((r) => r.projects.slice(0, 4)).catch(() => []) : [],
    ensureVoices().catch(() => null),
  ]);

  const search = h('input', { type: 'search', placeholder: 'Search voices…', 'aria-label': 'Search voices', maxlength: 60 });
  const searchForm = h('form', { class: 'search', role: 'search', onsubmit: (e) => { e.preventDefault(); location.hash = `#/explore?q=${encodeURIComponent(search.value.trim())}`; } }, icon('search', 18), search);

  const lang = h('select', { 'aria-label': 'Default language', onchange: () => prefs.set({ language: lang.value }) },
    cfg.languages.map((l) => h('option', { value: l.code, selected: l.code === prefs.get().language }, `${l.name} — ${l.native}`)));

  const used = usage?.today.chars ?? 0, limit = cfg.limits.dailyChars;
  const players = [];
  const recentList = recent.map((p) => {
    const pl = createPlayer(`/api/projects/${p.id}/audio`); players.push(pl);
    return h('div', { class: 'glass stack' }, h('div', {}, h('strong', {}, p.name), h('div', { class: 'small muted' }, `${fmtDate(p.createdAt)} · ${p.voiceName}`)), pl.el);
  });
  onLeave(() => players.forEach((p) => p.destroy()));

  return h('div', { class: 'page stack' },
    h('section', { class: 'hero' },
      h('p', { class: 'muted', style: null }, `${greet()}${state.user ? `, ${state.user.name}` : ''}`),
      h('h1', {}, 'Every Word Deserves ', h('span', { class: 'grad-text' }, 'a Voice.')),
      h('p', { class: 'muted' }, 'Turn any text into natural speech – Hindi, Hinglish, English and more.'),
      h('div', { class: 'row' }, h('a', { class: 'btn lg', href: '#/studio' }, icon('mic', 18), 'Create voice over'),
        !state.user && h('a', { class: 'btn ghost lg', href: '#/auth?mode=register' }, 'Create free account'))),
    searchForm,
    !cfg.providerConfigured && h('div', { class: 'alert warn' }, icon('info', 20), h('div', {}, h('strong', {}, 'AI voice service not connected'),
      h('p', {}, 'The site owner has not added a TTS API key yet, so only browser demo mode is available. '), h('a', { href: '#/help' }, 'How to set it up'))),
    h('div', { class: 'grid' }, cards.map(([ic, t, d, href]) =>
      h('a', { class: 'glass feature', href }, h('span', { class: 'ico' }, icon(ic, 22)), h('h3', {}, t), h('p', {}, d)))),
    h('div', { class: 'grid two' },
      h('section', { class: 'glass stack' }, h('h3', {}, 'Language'), h('p', { class: 'muted small', style: null }, 'Default language for the Voice Studio.'), lang),
      h('section', { class: 'glass stack' }, h('h3', {}, 'Usage today'),
        state.user && usage ? [h('div', { class: 'stat' }, used.toLocaleString(), h('span', { class: 'muted small' }, ` / ${limit.toLocaleString()} characters`)),
          h('div', { class: 'meter', role: 'progressbar', 'aria-valuenow': used, 'aria-valuemax': limit }, h('i', { css: { width: `${Math.min(100, (used / limit) * 100)}%` } })),
          h('p', { class: 'small muted' }, `${usage.projects} saved project${usage.projects === 1 ? '' : 's'} · limit ${cfg.limits.maxProjects}`)]
          : h('p', { class: 'muted' }, 'Sign in to see your daily usage.')),
      voices?.configured && h('section', { class: 'glass stack' }, h('h3', {}, 'Voice library'),
        h('div', { class: 'stat' }, voices.count), h('p', { class: 'muted small' }, `real voices available from ${voices.provider}`))),
    h('section', { class: 'stack' }, h('div', { class: 'row between' }, h('h2', {}, 'Recent generations'), state.user && h('a', { href: '#/projects' }, 'See all')),
      !state.user ? signInPrompt('your generations')
        : recentList.length ? h('div', { class: 'grid two' }, recentList)
        : h('div', { class: 'glass empty' }, icon('wave', 32), h('p', {}, 'No audio yet. Create your first voice over!'), h('a', { class: 'btn sm', href: '#/studio' }, 'Open Voice Studio'))));
}
