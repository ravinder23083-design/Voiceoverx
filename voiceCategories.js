// Heuristic grouping of the provider's real voices into the 15 browsing categories.
// Categories are assigned from the provider's own metadata (gender, age, description, use-case labels).
// A category with no matches simply shows 0 – voices are never invented to fill it.
export const CATEGORIES = [
  { id: 'male',            label: 'Male voices' },
  { id: 'female',          label: 'Female voices' },
  { id: 'deep-male',       label: 'Deep male voices' },
  { id: 'soft-female',     label: 'Soft female voices' },
  { id: 'young-adult',     label: 'Young adult voices' },
  { id: 'mature-narrator', label: 'Mature narrator voices' },
  { id: 'storytelling',    label: 'Storytelling voices' },
  { id: 'documentary',     label: 'Documentary voices' },
  { id: 'news',            label: 'News presenter voices' },
  { id: 'cartoon',         label: 'Cartoon-inspired voices' },
  { id: 'anime',           label: 'Anime-inspired voices' },
  { id: 'cinematic',       label: 'Cinematic voices' },
  { id: 'horror',          label: 'Horror narration styles' },
  { id: 'emotional',       label: 'Emotional narration styles' },
  { id: 'professional',    label: 'Professional voices' },
];

const PRIORITY = ['anime', 'horror', 'cinematic', 'news', 'documentary', 'storytelling', 'cartoon', 'emotional',
  'mature-narrator', 'deep-male', 'soft-female', 'young-adult', 'professional', 'male', 'female'];

export function classify({ gender = '', age = '', blob = '' }) {
  const g = gender.toLowerCase();
  const a = age.toLowerCase();
  const t = blob.toLowerCase();
  const has = (re) => re.test(t);
  const out = new Set();

  if (g === 'male') out.add('male');
  if (g === 'female') out.add('female');
  if (g === 'male' && has(/deep|low[- ]pitch|gravel|bass|baritone|husky|rumbl/)) out.add('deep-male');
  if (g === 'female' && has(/soft|gentle|calm|warm|sooth|whisper|sweet|mellow|smooth/)) out.add('soft-female');
  if (a === 'young' || has(/\byoung\b|teen|youth/)) out.add('young-adult');
  if (a === 'old' || ((a === 'middle_aged' || a === 'middle-aged') && has(/narrat|audiobook|story|documentary|mature|wise|seasoned|authorit/)) || has(/mature|wise|seasoned/)) out.add('mature-narrator');
  if (has(/narrative|story|audiobook|tale|fairy/)) out.add('storytelling');
  if (has(/documentary|educat|informative|authorit/)) out.add('documentary');
  if (has(/\bnews\b|broadcast|anchor|presenter|reporter/)) out.add('news');
  if (has(/cartoon|character|animation|quirky|playful|child|goofy|funny|whimsical/)) out.add('cartoon');
  if (has(/anime|manga/)) out.add('anime');
  if (has(/cinematic|trailer|movie|epic|dramatic|film/)) out.add('cinematic');
  if (has(/horror|creep|sinister|dark|eerie|spooky|villain|menac|scary/)) out.add('horror');
  if (has(/emotional|expressive|intense|soulful|heartfelt|passion/)) out.add('emotional');
  if (has(/professional|business|corporate|advert|conversational|confident|instruct|support|customer/)) out.add('professional');

  const categories = PRIORITY.filter((c) => out.has(c));
  const primary = categories[0] ?? null;
  return { categories, primary };
}
