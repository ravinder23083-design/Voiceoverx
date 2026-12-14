import { h, icon } from '../ui.js';
import { state, ensureVoices } from '../api.js';
import { voiceCard, stopPreview, signInPrompt } from '../components.js';

export async function favouritesPage({ onLeave, refresh }) {
  onLeave(stopPreview);
  if (!state.user) return h('div', { class: 'page' }, signInPrompt('favourite voices'));
  const data = await ensureVoices();
  const list = data.voices.filter((v) => state.favorites.has(v.id));
  const missing = state.favorites.size - list.length;
  return h('div', { class: 'page stack' },
    h('h1', {}, 'Favourite ', h('span', { class: 'grad-text' }, 'Voices')),
    list.length
      ? h('div', { class: 'grid' }, list.map((v) => voiceCard(v, { onFavChange: () => refresh(), onSelect: () => refresh() })))
      : h('div', { class: 'glass empty' }, icon('heart', 34), h('h2', {}, 'No favourites yet'),
        h('p', {}, 'Tap the heart on any voice to keep it here.'), h('a', { class: 'btn', href: '#/explore' }, 'Browse voices')),
    missing > 0 && data.configured && h('p', { class: 'small muted' }, `${missing} saved favourite${missing === 1 ? ' is' : 's are'} no longer available from your provider.`));
}
