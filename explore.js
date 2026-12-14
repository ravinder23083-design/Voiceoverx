import { h, icon, toast, debounce, clear } from '../ui.js';
import { state, ensureVoices } from '../api.js';
import { voiceCard, stopPreview, errorBox } from '../components.js';

const PAGE = 24;

export async function explorePage({ query, onLeave }) {
  onLeave(stopPreview);
  const cfg = state.config;
  const data = await ensureVoices();
  let cat = 'all', q = query.q || '', lang = 'all', shown = PAGE;

  const root = h('div', { class: 'page stack' });
  const input = h('input', { type: 'search', value: q, placeholder: 'Search by name, accent or description…', 'aria-label': 'Search voices', maxlength: 60 });
  const langSel = h('select', { 'aria-label': 'Filter by language' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Voice categories' });
  const grid = h('div', { class: 'grid' });
  const more = h('button', { class: 'btn ghost block', type: 'button' }, 'Load more voices');
  const count = h('p', { class: 'muted small', 'aria-live': 'polite' });

  const langs = [...new Set(data.voices.flatMap((v) => v.languages))].sort();
  langSel.append(h('option', { value: 'all' }, 'All languages'), ...langs.map((l) => h('option', { value: l }, l)));

  const filtered = () => data.voices.filter((v) =>
    (cat === 'all' || v.categories.includes(cat)) &&
    (lang === 'all' || v.languages.includes(lang)) &&
    (!q || `${v.name} ${v.description} ${v.accent ?? ''} ${v.languages.join(' ')}`.toLowerCase().includes(q.toLowerCase())));

  function paintChips() {
    clear(chips);
    const mk = (id, label, n) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(cat === id), onclick: () => { cat = id; shown = PAGE; paintChips(); paintGrid(); } }, `${label} (${n})`);
    chips.append(mk('all', 'All', data.count), ...data.categories.map((c) => mk(c.id, c.label, c.count)));
  }
  function paintGrid() {
    const list = filtered();
    clear(grid);
    list.slice(0, shown).forEach((v) => grid.append(voiceCard(v, { onSelect: () => { toast(`${v.name} selected`, { type: 'ok', action: 'Open Studio', onAction: () => { location.hash = '#/studio'; } }); paintGrid(); } })));
    count.textContent = `${list.length} voice${list.length === 1 ? '' : 's'} shown`;
    more.classList.toggle('hidden', list.length <= shown);
    if (!list.length) grid.append(h('div', { class: 'glass empty', style: null }, icon('search', 30), h('p', {}, cat !== 'all' && !q && lang === 'all' ? 'No voices from your provider matched this category. Categories are assigned from the provider\'s own voice labels – nothing is invented.' : 'No voices match your filters.')));
  }
  more.onclick = () => { shown += PAGE; paintGrid(); };
  input.oninput = debounce(() => { q = input.value.trim(); shown = PAGE; paintGrid(); }, 200);
  langSel.onchange = () => { lang = langSel.value; shown = PAGE; paintGrid(); };

  root.append(h('div', {}, h('h1', {}, 'Explore ', h('span', { class: 'grad-text' }, 'Voices')),
    data.configured
      ? h('p', { class: 'muted' }, `${data.count} real voice${data.count === 1 ? '' : 's'} available from ${data.provider} on this server.`)
      : null));

  if (!data.configured) {
    root.append(h('div', { class: 'alert warn' }, icon('info', 20), h('div', {}, h('strong', {}, 'The AI voice library is not connected'),
      h('p', {}, 'No TTS API key has been configured, so there are no AI voices to list – we never show made-up voices. Browser demo voices are available in the Voice Studio.'),
      h('a', { class: 'btn sm', href: '#/studio' }, 'Open demo mode'))));
  } else {
    root.append(
      h('div', { class: 'grid two' }, h('div', { class: 'search' }, icon('search', 18), input), langSel),
      chips, count, grid, more,
      h('section', { class: 'glass stack' }, h('h2', {}, 'Original style presets'),
        h('p', { class: 'muted' }, 'These are not separate voices. They are our own delivery presets that tune any voice\'s expressiveness:'),
        h('div', { class: 'meta' }, cfg.styles.map((s) => h('span', { class: 'badge' }, s.label))),
        h('p', { class: 'small muted' }, 'Pick a style in the Voice Studio. Voice counts above only include voices that really exist on your provider account. To get more voices, add voices from the provider\'s voice library to your account – they appear here automatically.')));
    paintChips(); paintGrid();
  }
  return root;
}
export { errorBox };
