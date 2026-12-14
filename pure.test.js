import test from 'node:test';
import assert from 'node:assert/strict';
import { splitText } from '../src/lib/chunk.js';
import { classify } from '../src/lib/voiceCategories.js';
import { looksLikeMp3, stripId3, concatMp3 } from '../src/lib/audio.js';
import { cleanText, cleanLine, email, password } from '../src/validate.js';
import { capabilities, getLanguage, LANGUAGES } from '../src/lib/languages.js';
import { buildSettings } from '../src/providers/elevenlabs.js';

test('splitText keeps Hindi sentences intact and respects the limit', () => {
  const sentence = 'यह एक परीक्षण वाक्य है। ';
  const text = sentence.repeat(500);
  const chunks = splitText(text, 400);
  assert.ok(chunks.length > 1);
  for (const c of chunks) { assert.ok(c.length <= 400); assert.ok(c.endsWith('।')); }
  assert.equal(chunks.join(' ').replace(/\s+/g, ''), text.replace(/\s+/g, ''));
});

test('splitText handles one huge unbroken sentence', () => {
  const chunks = splitText('word '.repeat(2000), 500);
  assert.ok(chunks.every((c) => c.length <= 500));
});

test('classify uses provider metadata only', () => {
  const r = classify({ gender: 'male', age: 'old', blob: 'deep gravelly documentary narrator' });
  assert.ok(r.categories.includes('male') && r.categories.includes('deep-male') && r.categories.includes('documentary'));
  assert.equal(classify({ gender: '', age: '', blob: 'hello' }).primary, null);
});

test('mp3 detection and ID3 stripping', () => {
  const frame = Buffer.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3]);
  assert.ok(looksLikeMp3(frame));
  assert.ok(!looksLikeMp3(Buffer.from('RIFF....WAVE')));
  const id3 = Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 4]), Buffer.from([9, 9, 9, 9]), frame]);
  assert.deepEqual(stripId3(id3), frame);
  assert.equal(concatMp3([frame, id3]).length, frame.length * 2);
});

test('text cleaning removes control and bidi-override characters', () => {
  assert.equal(cleanText('a\u0000b\u202Ec\r\n\n\n\n\nd'), 'abc\n\n\nd');
  assert.equal(cleanLine('  hi\n\tthere\u202E '), 'hi there');
});

test('validation rules', () => {
  assert.equal(email(' Test@Example.COM '), 'test@example.com');
  assert.throws(() => email('nope'));
  assert.throws(() => password('short1'));
  assert.throws(() => password('onlyletterspassword'));
  assert.equal(password('goodpassword123'), 'goodpassword123');
});

test('all requested languages exist and Hindi is first', () => {
  const names = LANGUAGES.map((l) => l.name);
  for (const n of ['Hindi', 'English (US)', 'English (UK)', 'Hinglish', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Spanish', 'French', 'German', 'Japanese']) assert.ok(names.includes(n), n);
  assert.equal(LANGUAGES[0].code, 'hi');
  assert.equal(getLanguage('hi').bcp47, 'hi-IN');
});

test('capabilities only advertise what the provider supports', () => {
  assert.equal(capabilities('eleven_multilingual_v2').speed, true);
  assert.equal(capabilities('eleven_v3').speed, false);
  assert.equal(capabilities('eleven_multilingual_v2').pitch, false);
});

test('voice settings per model family', () => {
  const v2 = buildSettings('eleven_multilingual_v2', 'excited', 5);
  assert.equal(v2.speed, 1.2);
  assert.ok(v2.style > 0.5);
  assert.deepEqual(Object.keys(buildSettings('eleven_v3', 'calm', 1.1)), ['stability']);
});
