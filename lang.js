// Lightweight client-side language *suggestion* (script ranges + a few common words).
// It only suggests – the user always stays in control of the language selector.
const SCRIPTS = [
  ['bn', /[\u0980-\u09FF]/g], ['gu', /[\u0A80-\u0AFF]/g], ['ta', /[\u0B80-\u0BFF]/g], ['te', /[\u0C00-\u0C7F]/g],
  ['ja', /[\u3040-\u30FF\u4E00-\u9FFF]/g], ['hi', /[\u0900-\u097F]/g],
];
const WORDS = {
  hinglish: ['hai', 'hain', 'nahi', 'nahin', 'kya', 'aap', 'main', 'mein', 'tum', 'ko', 'ka', 'ki', 'ke', 'se', 'bahut', 'acha', 'accha', 'kaise', 'kyun', 'hum', 'yeh', 'woh', 'toh', 'aur', 'abhi', 'mera', 'meri', 'tera'],
  es: ['el', 'la', 'los', 'las', 'de', 'que', 'y', 'es', 'un', 'una', 'por', 'con', 'para', 'hola', 'gracias', 'está'],
  fr: ['le', 'la', 'les', 'des', 'et', 'est', 'une', 'un', 'pour', 'avec', 'bonjour', 'merci', 'dans', 'vous', 'nous'],
  de: ['der', 'die', 'das', 'und', 'ist', 'nicht', 'ein', 'eine', 'mit', 'für', 'ich', 'sie', 'wir', 'danke', 'hallo'],
  'en-US': ['the', 'and', 'is', 'are', 'you', 'your', 'to', 'of', 'with', 'for', 'this', 'that', 'hello', 'thank'],
};

export function detectLanguage(text) {
  const t = text.slice(0, 1500);
  if (t.trim().length < 8) return null;
  let best = null, bestN = 0;
  for (const [code, re] of SCRIPTS) { const n = (t.match(re) || []).length; if (n > bestN) { best = code; bestN = n; } }
  if (best && bestN >= 4) return best;               // Devanagari → Hindi (Marathi shares the script; user can switch)
  const words = t.toLowerCase().match(/[a-zà-ÿäöüß']+/g) || [];
  if (words.length < 3) return null;
  let top = null, topScore = 0;
  for (const [code, list] of Object.entries(WORDS)) {
    const set = new Set(list);
    const score = words.filter((w) => set.has(w)).length / words.length;
    if (score > topScore) { top = code; topScore = score; }
  }
  return topScore >= 0.12 ? top : null;
}

export const SAMPLES = {
  hi: 'नमस्ते! VOICEVERSE AI में आपका स्वागत है। यहाँ आप किसी भी लिखे हुए टेक्स्ट को प्राकृतिक आवाज़ में बदल सकते हैं। हर शब्द को एक आवाज़ मिलनी चाहिए।',
  hinglish: 'Namaste dosto! Aaj hum dekhenge ki kaise ek simple text ko natural awaaz mein badla ja sakta hai. Har shabd ko ek awaaz milni chahiye.',
  'en-US': 'Welcome to VOICEVERSE AI. Turn any text into natural speech in seconds. Every word deserves a voice.',
  'en-GB': 'Welcome to VOICEVERSE AI. Turn any text into natural speech in seconds. Every word deserves a voice.',
  bn: 'ভয়েসভার্স এআই-তে আপনাকে স্বাগতম। যেকোনো লেখাকে স্বাভাবিক কণ্ঠে রূপান্তর করুন।',
  ta: 'வாய்ஸ்வெர்ஸ் ஏஐ-க்கு வரவேற்கிறோம். எந்த எழுத்தையும் இயல்பான குரலாக மாற்றுங்கள்.',
  te: 'వాయిస్‌వర్స్ ఏఐ కి స్వాగతం. ఏ వచనాన్నైనా సహజమైన స్వరంగా మార్చండి.',
  mr: 'व्हॉइसव्हर्स एआय मध्ये आपले स्वागत आहे. कोणत्याही मजकुराला नैसर्गिक आवाजात बदला.',
  gu: 'વોઇસવર્સ એઆઈ માં આપનું સ્વાગત છે. કોઈપણ લખાણને કુદરતી અવાજમાં બદલો.',
  es: 'Bienvenido a VOICEVERSE AI. Convierte cualquier texto en voz natural en segundos.',
  fr: 'Bienvenue sur VOICEVERSE AI. Transformez n\'importe quel texte en voix naturelle en quelques secondes.',
  de: 'Willkommen bei VOICEVERSE AI. Verwandeln Sie jeden Text in wenigen Sekunden in natürliche Sprache.',
  ja: 'VOICEVERSE AIへようこそ。どんな文章も自然な音声に変えられます。',
};

/** Split text for the browser demo voice (sentence-sized pieces, Hindi danda aware). */
export function sentences(text, max = 220) {
  const parts = text.match(/[^.!?।॥\n]+[.!?।॥]*/g) || [text];
  const out = [];
  for (const p of parts) {
    let s = p.trim();
    while (s.length > max) { const cut = s.lastIndexOf(' ', max); const i = cut > 40 ? cut : max; out.push(s.slice(0, i).trim()); s = s.slice(i).trim(); }
    if (s) out.push(s);
  }
  return out;
}
