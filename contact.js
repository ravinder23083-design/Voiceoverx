import { h, icon, toast, withLoading } from '../ui.js';
import { api, state } from '../api.js';
import { errorBox } from '../components.js';

export function contactPage() {
  const name = h('input', { type: 'text', maxlength: 80, required: true, autocomplete: 'name', value: state.user?.name || '' });
  const mail = h('input', { type: 'email', maxlength: 254, required: true, autocomplete: 'email', value: state.user?.email || '' });
  const msg = h('textarea', { maxlength: 2000, required: true, minlength: 10, 'aria-label': 'Message', placeholder: 'How can we help?' });
  msg.style.minHeight = '140px';
  const out = h('div', {});
  const btn = h('button', { class: 'btn', type: 'submit' }, icon('mail', 16), 'Send message');
  const form = h('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault(); out.replaceChildren();
    try {
      await withLoading(btn, 'Sending…', () => api('/contact', { method: 'POST', body: { name: name.value, email: mail.value, message: msg.value } }));
      msg.value = ''; out.replaceChildren(h('div', { class: 'alert ok' }, icon('check', 20), h('p', {}, 'Thanks! Your message was received.'))); toast('Message sent', { type: 'ok' });
    } catch (ex) { out.replaceChildren(errorBox(ex.message, 'Message not sent')); }
  } }, h('label', { class: 'field' }, 'Your name', name), h('label', { class: 'field' }, 'Email', mail), h('label', { class: 'field' }, 'Message', msg), btn, out);
  const email = state.config.contactEmail;
  return h('div', { class: 'page stack' }, h('h1', {}, 'Contact ', h('span', { class: 'grad-text' }, 'Us')),
    h('p', { class: 'muted' }, 'Questions, feedback, bug reports or privacy requests – we read every message.',
      email && h('span', {}, ' You can also email ', h('a', { href: `mailto:${email}` }, email), '.')),
    h('section', { class: 'glass pad-lg' }, form));
}
