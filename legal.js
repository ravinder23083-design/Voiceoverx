import { h } from '../ui.js';
import { state } from '../api.js';

const section = (title, ...body) => [h('h2', {}, title), ...body];
const ul = (...items) => h('ul', {}, items.map((i) => h('li', {}, i)));

function shell(title, updated, children) {
  return h('div', { class: 'page legal stack' },
    h('div', {}, h('h1', {}, title), h('p', { class: 'muted small' }, `Last updated: ${updated}`)),
    h('article', { class: 'glass pad-lg' }, children),
    h('p', { class: 'small muted' }, 'This text describes how the VOICEVERSE AI software behaves by default. The person who runs this site is responsible for reviewing it, adding their legal name and address, and complying with the laws that apply to them. It is not legal advice.'));
}

export function privacyPage() {
  const c = state.config;
  const P = c.providerName;
  const contact = c.contactEmail ? h('a', { href: `mailto:${c.contactEmail}` }, c.contactEmail) : h('a', { href: '#/contact' }, 'the Contact page');
  return shell('Privacy Policy', 'December 2026', [
    h('p', {}, `${c.appName} turns text you provide into spoken audio. We try to collect as little as possible. This page explains what happens to your information in plain language.`),
    h('div', { class: 'alert warn' }, h('p', {}, h('strong', {}, 'Important: '), `to create AI audio, your text is sent to a third-party voice provider (${P}). How that provider handles your text is governed by the provider's own terms and privacy policy, so your privacy partly depends on them. If you don't want that, use demo mode, which runs entirely in your browser.`)),
    ...section('1. Information we collect', ul(
      'Account details: your name, email address and a salted, hashed password (we never store your password in plain text).',
      'Your content: the text you submit, the settings you chose (language, voice, style, speed), and the audio files generated for you. These are saved as your "projects".',
      'Voice favourites and a daily usage counter (number of characters and requests) to enforce fair-use limits.',
      'Session information: a random session identifier stored in a secure cookie so you stay signed in.',
      'Messages you send through the Contact form (name, email, message).',
      'Preferences such as default language are stored in your own browser (local storage), not on our server.')),
    ...section('2. What we do not do', ul(
      'We do not use advertising or analytics trackers, and we do not send your text to analytics services.',
      'We do not sell your data.',
      'We do not clone voices of real people, and we do not offer copyrighted character voices.')),
    ...section('3. How voice generation works', h('p', {}, `When you press Generate Audio, our server validates your request and sends the text, chosen voice and style settings to ${P}. ${P} returns an audio file, which we store privately for you. Long texts are split into parts and sent as several requests. The API key is kept on our server and is never exposed to your browser. Voice preview clips are loaded directly from the provider's servers, which means your browser contacts them (no text of yours is included).`)),
    ...section('4. Demo mode', h('p', {}, 'In demo mode, speech is produced by your own browser or device. Your text is not sent to our server or to the voice provider.')),
    ...section('5. Do external providers receive my text?', h('p', {}, `Yes, in AI mode: ${P} receives the text you submit for conversion. We ask for your consent when you create an account and you can withdraw it any time in Settings, which pauses AI generation. Please do not submit confidential, secret or personal data of other people unless you are allowed to and are comfortable with the provider processing it.`)),
    ...section('6. How audio files are stored', h('p', {}, 'Audio is stored in a private storage area on the server. It is not publicly accessible: every download or playback request is checked against your signed-in account, and you can only reach your own files.')),
    ...section('7. Data retention', ul(
      'Projects, text and audio are kept until you delete them or delete your account.',
      'Sessions expire automatically after a fixed period (default 14 days) or when you sign out.',
      'Contact messages are kept until the site operator deletes them.',
      `Data held by ${P} is retained according to the provider's own policy and account settings.`)),
    ...section('8. Account deletion and your rights', h('p', {}, 'In Settings you can download a copy of your data, delete all of your audio and projects, or delete your account. Deleting your account removes your profile, projects, generated audio, favourites, usage history and sessions from our server. Depending on where you live you may have additional rights (access, correction, deletion, objection, portability). To exercise them, use Settings or contact us.')),
    ...section('9. Security', ul(
      'HTTPS is required for deployed sites; cookies are HttpOnly, SameSite and Secure.',
      'Passwords are hashed with bcrypt; sign-in attempts are rate limited.',
      'Requests are protected against cross-site request forgery; a strict content security policy limits what the pages can load.',
      'Each user\'s data is isolated: every database and file lookup is scoped to the signed-in account.',
      'No system is perfectly secure. We cannot guarantee absolute security and we do not claim any security certification.')),
    ...section('10. Third-party services', ul(`${P} – text-to-speech processing and voice preview clips.`, 'The hosting provider chosen by the site operator, which may keep standard server logs (such as IP addresses). We do not log your text.')),
    ...section('11. Children', h('p', {}, 'This service is not intended for children under 13 (or the minimum age in your country).')),
    ...section('12. Changes', h('p', {}, 'If this policy changes materially, the date above will be updated.')),
    ...section('13. Contact', h('p', {}, 'Questions or requests about your privacy: ', contact, '.')),
  ]);
}

export function termsPage() {
  const c = state.config;
  return shell('Terms & Conditions', 'December 2026', [
    h('p', {}, `By using ${c.appName} you agree to these terms. If you do not agree, please do not use the service.`),
    ...section('1. The service', h('p', {}, `${c.appName} converts text into speech using a third-party voice provider and, in demo mode, your browser's built-in voices. Features, voices and availability depend on the provider and may change.`)),
    ...section('2. Your account', ul('You are responsible for keeping your password secure and for activity under your account.', 'Provide accurate information and do not share your account.')),
    ...section('3. Acceptable use', h('p', {}, 'You agree not to use the service to:'), ul(
      'impersonate a real person or deceive others about who is speaking, or create audio intended to defraud, harass, threaten or defame;',
      'create unlawful content, hate speech, sexual content involving minors, or content that infringes the rights of others;',
      'attempt to copy, clone or imitate a specific real person\'s voice without their permission;',
      'probe, overload or bypass the security, rate limits or usage limits of the service.')),
    ...section('4. Your content and generated audio', h('p', {}, 'You keep the rights you have in your text. You are responsible for having the right to convert it to speech. Rights and licence terms for generated audio also depend on the voice provider\'s terms and the voices you choose; please check them before commercial use. Please consider disclosing when audio is AI-generated.')),
    ...section('5. Usage limits', h('p', {}, `Fair-use limits apply (currently ${c.limits.dailyChars.toLocaleString()} characters per day, ${c.limits.maxChars.toLocaleString()} per generation and ${c.limits.maxProjects} saved projects per account). The operator may change limits to protect the service.`)),
    ...section('6. Availability and no warranty', h('p', {}, 'The service is provided "as is" without warranties. We do not promise uninterrupted or error-free operation, or that the pronunciation of every word will be perfect. Always review audio before publishing it.')),
    ...section('7. Limitation of liability', h('p', {}, 'To the extent permitted by law, the operator is not liable for indirect or consequential losses, or for loss of data. You should keep your own copies of important audio.')),
    ...section('8. Termination', h('p', {}, 'You can delete your account at any time in Settings. The operator may suspend accounts that break these terms.')),
    ...section('9. Changes and contact', h('p', {}, 'We may update these terms; continued use means you accept the updated version. Questions? See the ', h('a', { href: '#/contact' }, 'Contact page'), '.')),
  ]);
}
