import { h, icon, toast, withLoading, promptDialog, confirmDialog } from '../ui.js';
import { api, state, prefs } from '../api.js';
import { signInPrompt } from '../components.js';

export function settingsPage() {
  const p = prefs.get();
  const lang = h('select', { 'aria-label': 'Default language', onchange: () => { prefs.set({ language: lang.value }); toast('Default language saved', { type: 'ok', ms: 1800 }); } },
    state.config.languages.map((l) => h('option', { value: l.code, selected: l.code === p.language }, `${l.name} — ${l.native}`)));
  const mode = h('select', { 'aria-label': 'Default studio mode', onchange: () => { prefs.set({ mode: mode.value }); toast('Saved', { type: 'ok', ms: 1800 }); } },
    h('option', { value: 'ai', selected: p.mode !== 'demo' }, 'AI voices (when available)'), h('option', { value: 'demo', selected: p.mode === 'demo' }, 'Demo mode (browser voices)'));

  const preferences = h('section', { class: 'glass stack' }, h('h2', {}, 'Preferences'),
    h('p', { class: 'small muted', style: null }, 'Stored only in this browser.'),
    h('label', { class: 'field' }, 'Default language', lang), h('label', { class: 'field' }, 'Studio opens in', mode));
  if (!state.user) return h('div', { class: 'page stack' }, h('h1', {}, 'Settings'), preferences, signInPrompt('account settings'));

  const consent = h('input', { type: 'checkbox', id: 'consent', checked: state.user.consent });
  consent.onchange = async () => {
    try { await api('/account/consent', { method: 'POST', body: { consent: consent.checked } }); state.user.consent = consent.checked; toast(consent.checked ? 'Provider processing allowed' : 'Provider processing turned off – generation is paused', { type: 'ok' }); }
    catch (e) { consent.checked = !consent.checked; toast(e.message, { type: 'error' }); }
  };

  const cur = h('input', { type: 'password', autocomplete: 'current-password', maxlength: 128, required: true });
  const nw = h('input', { type: 'password', autocomplete: 'new-password', maxlength: 128, minlength: 10, required: true });
  const pwBtn = h('button', { class: 'btn', type: 'submit' }, 'Change password');
  const pwForm = h('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault();
    try { await withLoading(pwBtn, 'Saving…', () => api('/account/password', { method: 'POST', body: { currentPassword: cur.value, newPassword: nw.value } })); cur.value = nw.value = ''; toast('Password changed. Other devices were signed out.', { type: 'ok' }); }
    catch (ex) { toast(ex.message, { type: 'error' }); }
  } }, h('label', { class: 'field' }, 'Current password', cur), h('label', { class: 'field' }, 'New password (10+ characters, letters and numbers)', nw), pwBtn);

  const exportData = async () => {
    try {
      const res = await fetch('/api/account/export', { credentials: 'same-origin', headers: { 'X-Requested-With': 'voiceverse' } });
      if (!res.ok) throw new Error('Export failed.');
      const url = URL.createObjectURL(await res.blob());
      const a = h('a', { href: url, download: 'voiceverse-my-data.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { toast(e.message, { type: 'error' }); }
  };

  const deleteAudio = async () => {
    if (!(await confirmDialog({ title: 'Delete all projects and audio?', message: 'Every saved project and audio file will be permanently deleted. Your account stays.', confirmLabel: 'Delete everything', danger: true }))) return;
    try { const r = await api('/projects', { method: 'DELETE' }); toast(`${r.deleted} project${r.deleted === 1 ? '' : 's'} deleted`, { type: 'ok' }); } catch (e) { toast(e.message, { type: 'error' }); }
  };
  const deleteAccount = async () => {
    const pw = await promptDialog({ title: 'Delete your account', label: 'Enter your password to confirm', type: 'password', maxLength: 128, confirmLabel: 'Delete account',
      hint: 'This permanently deletes your account, projects, generated audio, favourites and usage history.' });
    if (!pw) return;
    try {
      await api('/account', { method: 'DELETE', body: { password: pw } });
      state.user = null; state.csrf = null; state.favorites = new Set();
      window.dispatchEvent(new Event('vv:auth')); toast('Your account and data were deleted.', { type: 'ok' }); location.hash = '#/';
    } catch (e) { toast(e.message, { type: 'error' }); }
  };

  return h('div', { class: 'page stack' }, h('h1', {}, 'Settings'), preferences,
    h('section', { class: 'glass stack' }, h('h2', {}, 'Privacy'),
      h('label', { class: 'check', for: 'consent' }, consent, h('span', {}, `Allow my text to be sent to ${state.config.providerName} to generate audio. Turn this off to pause AI generation.`)),
      h('p', { class: 'small muted' }, 'See the ', h('a', { href: '#/privacy' }, 'Privacy Policy'), ' for details.'),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', onclick: exportData }, icon('download', 16), 'Download my data'))),
    h('section', { class: 'glass stack' }, h('h2', {}, 'Password'), pwForm),
    h('section', { class: 'glass stack' }, h('h2', {}, 'Delete data'),
      h('p', { class: 'muted' }, 'You are in control of your data.'),
      h('div', { class: 'row' }, h('button', { class: 'btn danger', type: 'button', onclick: deleteAudio }, icon('trash', 16), 'Delete all my audio & projects'),
        h('button', { class: 'btn danger', type: 'button', onclick: deleteAccount }, icon('trash', 16), 'Delete my account'))));
}
