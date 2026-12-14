import { h, icon } from '../ui.js';
import { state } from '../api.js';

export function helpPage() {
  const c = state.config;
  const faq = (q, ...a) => h('details', { class: 'faq' }, h('summary', {}, q), h('div', { class: 'stack' }, ...a.map((x) => (typeof x === 'string' ? h('p', {}, x) : x))));
  return h('div', { class: 'page stack' },
    h('div', {}, h('h1', {}, 'Help ', h('span', { class: 'grad-text' }, 'Center')), h('p', { class: 'muted' }, 'Everything you need to create your first voice over.')),
    h('section', { class: 'glass stack' }, h('h2', {}, 'Quick start'),
      h('ol', { class: 'steps' }, h('li', {}, h('strong', {}, 'Choose Voice'), ' – pick a language and a voice in the Voice Studio.'),
        h('li', {}, h('strong', {}, 'Enter Your Text'), ' – type or paste your script (Hindi/Devanagari works).'),
        h('li', {}, h('strong', {}, 'Preview Voice'), ' – tap Preview to hear a sample of the voice.'),
        h('li', {}, h('strong', {}, 'Generate Audio'), ' – wait a few seconds, then play it.'),
        h('li', {}, h('strong', {}, 'Download Audio'), ' – save the MP3', c.wavAvailable ? ' or WAV' : '', ' from the result or from My Projects.')),
      h('a', { class: 'btn', href: '#/studio' }, icon('mic', 16), 'Open Voice Studio')),
    h('section', {}, h('h2', {}, 'Frequently asked questions'),
      faq('Does Hindi really work?', `Yes. Hindi uses a multilingual model from ${c.providerName}. Write Hindi in Devanagari (नमस्ते) for the most natural result, or choose Hinglish for Hindi written in English letters. Pronunciation is up to the provider's model – always listen to a short sample first.`),
      faq('How many voices are there?', 'Exactly as many as your voice provider account offers – the Explore page shows the real number. We never duplicate or invent voices to look bigger. Style presets (Happy, Calm, Dramatic…) are separate from voices and work on any voice.'),
      faq('What is demo mode?', 'Demo mode uses your browser\'s built-in text-to-speech. It works without an account or API key, but it is not the AI service: quality varies by device, audio cannot be downloaded, and you may need to install a Hindi voice on your phone.'),
      faq('Why can\'t I see Pitch or Speed controls?', 'We only show controls the connected provider supports for the chosen language. Pitch is available in demo mode only. Speed is unavailable on some models.'),
      faq('Why did my generation fail?', 'We show the real reason and never pretend audio was created. Common causes: the daily character limit was reached, your text is longer than the per-generation limit, your connection dropped, or the provider is out of credits or briefly busy.'),
      faq('Who can hear or see my audio?', 'Only you. Projects are stored privately and every request is checked against your account. Your text is sent to the voice provider to produce the audio – read the Privacy Policy for details.'),
      faq('How do I delete my data?', h('p', {}, 'Open ', h('a', { href: '#/settings' }, 'Settings'), ' to delete all audio and projects, download your data, or delete your account completely.')),
      faq('Phone says "Playback was blocked"', 'Some mobile browsers need a tap to start audio. Tap the Play button again.')),
    h('section', { class: 'glass stack' }, h('h2', {}, 'For the site owner: connecting the AI service'),
      h('ol', { class: 'steps' }, h('li', {}, 'Create an account and API key with ', c.providerName, '.'),
        h('li', {}, 'Put it in ', h('code', {}, 'ELEVENLABS_API_KEY'), ' (see ', h('code', {}, '.env.example'), ').'),
        h('li', {}, 'Restart the server. The Voice Studio switches from "not configured" to AI mode automatically.')),
      h('p', { class: 'small muted' }, `Status right now: ${c.providerConfigured ? 'AI service connected.' : 'AI service NOT connected.'}`)),
    h('p', { class: 'center muted' }, 'Still stuck? ', h('a', { href: '#/contact' }, 'Contact us'), '.'));
}
