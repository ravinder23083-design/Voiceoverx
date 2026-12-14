import { h, icon, clear, toast } from './ui.js';
import { api, state, setSession, setAuthLostHandler, loadFavorites } from './api.js';
import { errorBox } from './components.js';
import { onboardingPage } from './pages/onboarding.js';
import { authPage } from './pages/auth.js';
import { homePage } from './pages/home.js';
import { explorePage } from './pages/explore.js';
import { studioPage } from './pages/studio.js';
import { projectsPage } from './pages/projects.js';
import { favouritesPage } from './pages/favourites.js';
import { pricingPage } from './pages/pricing.js';
import { profilePage } from './pages/profile.js';
import { settingsPage } from './pages/settings.js';
import { helpPage } from './pages/help.js';
import { privacyPage, termsPage } from './pages/legal.js';
import { contactPage } from './pages/contact.js';

const ROUTES = {
  '/':          { title: 'Home',               icon: 'home',    page: homePage,       bottom: 'Home' },
  '/explore':   { title: 'Explore Voices',     icon: 'grid',    page: explorePage,    bottom: 'Explore' },
  '/studio':    { title: 'Voice Studio',       icon: 'mic',     page: studioPage,     bottom: 'Studio' },
  '/projects':  { title: 'My Projects',        icon: 'folder',  page: projectsPage,   bottom: 'Projects' },
  '/favourites':{ title: 'Favourites',         icon: 'heart',   page: favouritesPage },
  '/pricing':   { title: 'Pricing',            icon: 'tag',     page: pricingPage },
  '/profile':   { title: 'Profile',            icon: 'user',    page: profilePage,    bottom: 'Profile' },
  '/settings':  { title: 'Settings',           icon: 'sliders', page: settingsPage },
  '/help':      { title: 'Help Center',        icon: 'help',    page: helpPage },
  '/privacy':   { title: 'Privacy Policy',     icon: 'shield',  page: privacyPage },
  '/terms':     { title: 'Terms & Conditions', icon: 'file',    page: termsPage },
  '/contact':   { title: 'Contact Us',         icon: 'mail',    page: contactPage },
  '/auth':      { title: 'Sign in',            icon: 'user',    page: authPage,       hidden: true },
  '/welcome':   { title: 'Welcome',            page: onboardingPage, bare: true },
};
const SIDEBAR_ORDER = ['/', '/explore', '/studio', '/projects', '/favourites', '/pricing', '/profile', '/settings', '|', '/help', '/privacy', '/terms', '/contact'];
const BOTTOM = ['/', '/explore', '/studio', '/projects', '/profile'];

const root = document.getElementById('app');
let leaveFns = [];
let navToken = 0;

function parseHash() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)) };
}

function buildShell() {
  const nav = h('nav', { class: 'nav', 'aria-label': 'Main' },
    SIDEBAR_ORDER.map((p) => p === '|' ? h('div', { class: 'sep' }) :
      h('a', { href: `#${p}`, 'data-path': p }, icon(ROUTES[p].icon, 20), ROUTES[p].title)));
  const sidebar = h('aside', { class: 'sidebar', id: 'sidebar' },
    h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-mark' }, icon('wave', 22)), 'VOICEVERSE AI'), nav,
    h('p', { class: 'small muted', style: null }, 'Every Word Deserves a Voice.'));
  const scrim = h('div', { class: 'scrim', onclick: closeMenu });
  const account = h('div', { id: 'account-slot' });
  const topbar = h('header', { class: 'topbar' },
    h('button', { class: 'icon-btn', id: 'menu-btn', type: 'button', 'aria-label': 'Open menu', onclick: () => { sidebar.classList.add('open'); scrim.classList.add('show'); } }, icon('menu')),
    h('div', { class: 'title', id: 'page-title' }), account);
  const main = h('main', { class: 'main', id: 'main', tabindex: '-1' }, topbar, h('div', { id: 'view' }));
  const bottom = h('nav', { class: 'bottom-nav', 'aria-label': 'Quick navigation' },
    BOTTOM.map((p) => h('a', { href: `#${p}`, 'data-path': p, 'aria-label': ROUTES[p].bottom }, icon(ROUTES[p].icon, 20), h('span', { class: 'lbl' }, ROUTES[p].bottom))));
  function closeMenu() { sidebar.classList.remove('open'); scrim.classList.remove('show'); }
  sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  return h('div', { class: 'shell' }, sidebar, scrim, main, bottom);
}

function renderAccount() {
  const slot = document.getElementById('account-slot');
  if (!slot) return;
  clear(slot);
  slot.append(state.user
    ? h('a', { class: 'avatar', href: '#/profile', 'aria-label': `Profile: ${state.user.name}`, style: null }, (state.user.name[0] || '?').toUpperCase())
    : h('a', { class: 'btn sm', href: '#/auth' }, 'Sign in'));
}

async function render() {
  const token = ++navToken;
  leaveFns.forEach((f) => { try { f(); } catch { /* ignore */ } });
  leaveFns = [];
  const { path, query } = parseHash();
  const route = ROUTES[path] || ROUTES['/'];

  if (route.bare) {
    root.replaceChildren(await route.page({ query, onLeave: (f) => leaveFns.push(f) }));
    window.scrollTo(0, 0);
    return;
  }
  if (!document.getElementById('view')) root.replaceChildren(buildShell());
  renderAccount();
  document.title = `${route.title} · VOICEVERSE AI`;
  document.getElementById('page-title').textContent = route.title;
  document.querySelectorAll('[data-path]').forEach((a) => (a.getAttribute('data-path') === path ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));

  const view = document.getElementById('view');
  view.replaceChildren(h('div', { class: 'page stack' }, h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' })));
  try {
    const el = await route.page({ query, onLeave: (f) => leaveFns.push(f), refresh: render });
    if (token !== navToken) return;          // user navigated away while loading
    view.replaceChildren(el);
  } catch (e) {
    if (token !== navToken) return;
    view.replaceChildren(h('div', { class: 'page' }, errorBox(e.message || 'Unexpected error.', 'This page could not be loaded')));
  }
  window.scrollTo(0, 0);
  document.getElementById('main')?.focus({ preventScroll: true });
}

async function boot() {
  try {
    const [config, me] = await Promise.all([api('/config'), api('/auth/me')]);
    state.config = config;
    setSession(me);
  } catch (e) {
    root.replaceChildren(h('div', { class: 'page', style: null }, errorBox(e.message, 'VOICEVERSE AI could not start')));
    return;
  }
  await loadFavorites();
  setAuthLostHandler(() => { toast('Your session expired. Please sign in again.', { type: 'error' }); location.hash = '#/auth'; });
  if (!localStorage.getItem('vv_onboarded') && !location.hash) location.hash = '#/welcome';
  window.addEventListener('hashchange', render);
  window.addEventListener('vv:auth', () => { renderAccount(); });
  render();
}
boot();
