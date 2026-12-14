import { h, icon } from '../ui.js';
import { state } from '../api.js';

export function pricingPage() {
  const c = state.config, L = c.limits;
  const plan = (title, badge, lines, cta) => h('section', { class: 'glass stack' }, h('div', { class: 'row between' }, h('h2', { style: null }, title), badge && h('span', { class: 'badge' }, badge)),
    h('ul', { class: 'steps', style: null }, lines.map((l) => h('li', {}, l))), cta);
  return h('div', { class: 'page stack' },
    h('div', {}, h('h1', {}, 'Simple, ', h('span', { class: 'grad-text' }, 'honest pricing')),
      h('p', { class: 'muted' }, 'VOICEVERSE AI has no built-in payment system, so there is nothing to buy here. What you get is set by the limits of this server.')),
    h('div', { class: 'grid two' },
      plan('Demo', 'No account', ['Your browser\'s built-in voices', 'Speed, pitch and volume control', 'No saving or downloads', 'Quality depends on your device'], h('a', { class: 'btn ghost', href: '#/studio' }, 'Try demo mode')),
      plan('Account', 'This server', [`Up to ${L.dailyChars.toLocaleString()} characters per day`, `${L.maxChars.toLocaleString()} characters per generation`, `Up to ${L.maxProjects} saved projects`, `AI voices from ${c.providerName}`, c.wavAvailable ? 'MP3 and WAV downloads' : 'MP3 downloads'],
        state.user ? h('a', { class: 'btn', href: '#/studio' }, 'Open Voice Studio') : h('a', { class: 'btn', href: '#/auth?mode=register' }, 'Create account')),
      plan('Run your own', 'Open source', ['Deploy it with your own provider key', 'You control limits via environment settings', 'Provider usage is billed to your own account'], h('a', { class: 'btn ghost', href: '#/help' }, 'Setup guide'))),
    h('div', { class: 'alert' }, icon('info', 20), h('div', {}, h('strong', {}, 'About costs'),
      h('p', {}, `Real AI voices are billed by the voice provider (${c.providerName}) per character. The daily limit above protects the site owner's credits. If you want paid tiers, a payment provider needs to be added – we don't show fake checkout buttons.`))));
}
