/**
 * Split long text into provider-sized chunks at sentence boundaries.
 * Handles the Hindi danda (।, ॥) as well as Latin punctuation.
 */
export function splitText(text, max = 4000) {
  const sentences = text.match(/[^.!?।॥\n]+[.!?।॥]*\n*|\n+/g) ?? [text];
  const chunks = [];
  let cur = '';
  const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ''; };

  for (const raw of sentences) {
    let s = raw;
    while (s.length > max) {                       // a single very long "sentence"
      let cut = s.lastIndexOf(' ', max);
      if (cut < max * 0.5) cut = max;
      if (cur) push();
      chunks.push(s.slice(0, cut).trim());
      s = s.slice(cut);
    }
    if (cur.length + s.length > max) push();
    cur += s;
  }
  push();
  return chunks.filter(Boolean);
}
