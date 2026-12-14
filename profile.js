import { h, icon, toast, fmtDate, promptDialog } from '../ui.js';
import { api, state, setSession } from '../api.js';
import { signInPrompt } from '../components.js';

export async function profilePage() {
  if (!state.user) return h('div', { class: 'page' }, signInPrompt('profile'));
  const u = state.user;
  const usage = await api('/usage').catch(() => null);
  const nameEl = h('h1', {}, u.name);
  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* still clear locally */ }
    state.user = null; state.csrf = null; state.favorites = new Set();
    window.dispatchEvent(new Event('vv:auth')); toast('Signed out', { type: 'ok' }); location.hash = '#/';
  };
  return h('div', { class: 'page stack' },
    h('section', { class: 'glass pad-lg row' }, h('div', { class: 'avatar', css: { width: '72px', height: '72px', fontSize: '1.8rem' } }, (u.name[0] || '?').toUpperCase()),
      h('div', {}, nameEl, h('p', { class: 'muted', style: null }, u.email), h('p', { class: 'small muted', style: null }, `Member since ${fmtDate(u.createdAt)}`))),
    usage && h('div', { class: 'grid' },
      h('div', { class: 'glass' }, h('div', { class: 'stat' }, usage.projects), h('div', { class: 'muted small' }, 'saved projects')),
      h('div', { class: 'glass' }, h('div', { class: 'stat' }, usage.today.chars.toLocaleString()), h('div', { class: 'muted small' }, 'characters today')),
      h('div', { class: 'glass' }, h('div', { class: 'stat' }, state.favorites.size), h('div', { class: 'muted small' }, 'favourite voices'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
        const name = await promptDialog({ title: 'Edit your name', label: 'Name', value: u.name, maxLength: 60 });
        if (!name?.trim()) return;
        try { const r = await api('/account', { method: 'PATCH', body: { name } }); state.user = { ...state.user, name: r.user.name }; nameEl.textContent = r.user.name; window.dispatchEvent(new Event('vv:auth')); toast('Name updated', { type: 'ok' }); }
        catch (e) { toast(e.message, { type: 'error' }); }
      } }, icon('edit', 16), 'Edit name'),
      h('a', { class: 'btn ghost', href: '#/settings' }, icon('sliders', 16), 'Settings'),
      h('button', { class: 'btn danger', type: 'button', onclick: logout }, icon('logout', 16), 'Sign out')));
}
export { setSession };
