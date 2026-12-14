import { h, icon } from '../ui.js';

const SLIDES = [
  { title: ['Your Voice,', 'Your Creativity'], body: 'Create professional voice overs for videos, stories, learning and social media – in minutes.' },
  { title: ['Turn Any Text Into', 'Natural Speech'], body: 'Paste your script, pick a voice and get studio-quality audio you can play and download.' },
  { title: ['100+ Voice Styles.', 'Hindi & More.'], body: 'Hindi, Hinglish, English and 10 more languages. The library shows exactly which voices your provider offers.' },
];

function rings() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 600 400'); svg.setAttribute('class', 'rings'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  const defs = document.createElementNS(NS, 'defs');
  const lg = document.createElementNS(NS, 'linearGradient'); lg.setAttribute('id', 'rg'); lg.setAttribute('x1', '0'); lg.setAttribute('y1', '0'); lg.setAttribute('x2', '1'); lg.setAttribute('y2', '1');
  [['0', '#E9D5FF'], ['1', '#9B4DFF']].forEach(([o, c]) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); s.setAttribute('stop-color', c); lg.append(s); });
  defs.append(lg); svg.append(defs);
  for (let i = 0; i < 16; i++) {
    const e = document.createElementNS(NS, 'ellipse');
    e.setAttribute('cx', 300 + i * 4); e.setAttribute('cy', 190); e.setAttribute('rx', 60 + i * 17); e.setAttribute('ry', 150 + i * 6);
    e.setAttribute('fill', 'none'); e.setAttribute('stroke', 'url(#rg)'); e.setAttribute('stroke-width', '0.8'); e.setAttribute('opacity', String(0.12 + i * 0.05));
    e.setAttribute('transform', `rotate(${-18 + i * 2.2} 300 190)`);
    svg.append(e);
  }
  return svg;
}

export function onboardingPage() {
  let i = 0;
  const finish = () => { try { localStorage.setItem('vv_onboarded', '1'); } catch { /* ignore */ } location.hash = '#/'; };
  const slideBox = h('div', { class: 'slide' });
  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' });
  const next = h('button', { class: 'btn lg', type: 'button' });
  const paint = () => {
    const s = SLIDES[i];
    slideBox.replaceWith(slideBox); // keep reference
    slideBox.className = 'slide'; void slideBox.offsetWidth;
    slideBox.replaceChildren(h('h1', {}, s.title[0], h('br'), h('span', { class: 'grad-text' }, s.title[1])), h('p', { class: 'muted' }, s.body));
    dots.replaceChildren(...SLIDES.map((_, n) => h('i', { class: n === i ? 'on' : '' })));
    next.replaceChildren(i === SLIDES.length - 1 ? 'Get Started' : 'Next', icon('arrow', 18));
  };
  next.onclick = () => (i < SLIDES.length - 1 ? (i++, paint()) : finish());
  paint();
  return h('section', { class: 'onboard', 'aria-label': 'Welcome to VOICEVERSE AI' },
    h('div', { class: 'glow' }), rings(),
    h('div', { class: 'onboard-inner' },
      h('div', { class: 'row', style: null }, h('span', { class: 'badge' }, 'VOICEVERSE AI')),
      slideBox,
      h('div', { class: 'row between', 'aria-live': 'polite' }, dots, h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: finish }, 'Skip'), next)),
      h('p', { class: 'small muted center' }, 'Every Word Deserves a Voice.')));
}
