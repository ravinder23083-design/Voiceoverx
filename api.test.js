// End-to-end API smoke test (needs `npm install`). Uses a temporary data directory and NO provider key.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vv-'));
process.env.DATA_DIR = dir;
process.env.ELEVENLABS_API_KEY = '';
process.env.NODE_ENV = 'test';

let server, base, cookie = '', csrf = '';
const call = async (p, { method = 'GET', body, headers = {}, auth = true } = {}) => {
  const res = await fetch(base + p, {
    method,
    headers: { 'X-Requested-With': 'voiceverse', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(auth && cookie ? { cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  let json = null; try { json = await res.json(); } catch { /* none */ }
  return { status: res.status, json, res };
};

before(async () => {
  const { createApp } = await import('../src/server.js');
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('config reports provider not configured and lists all languages', async () => {
  const { json } = await call('/api/config');
  assert.equal(json.providerConfigured, false);
  assert.ok(json.languages.length >= 13);
  assert.equal(json.languages[0].code, 'hi');
});

test('voices are empty (never fabricated) without a provider key', async () => {
  const { json } = await call('/api/voices');
  assert.equal(json.configured, false);
  assert.equal(json.count, 0);
});

test('requests without the anti-CSRF header are rejected', async () => {
  const { status } = await call('/api/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'x' }, headers: { 'X-Requested-With': '' } });
  assert.equal(status, 403);
});

test('register → me → csrf enforced → generate fails honestly', async () => {
  const r = await call('/api/auth/register', { method: 'POST', body: { name: 'Test', email: 'test@example.com', password: 'correct-horse-9', consent: true } });
  assert.equal(r.status, 201);
  csrf = r.json.csrf;
  assert.ok(cookie.includes('vv_sid='));

  const me = await call('/api/auth/me');
  assert.equal(me.json.user.email, 'test@example.com');

  const noToken = await call('/api/generate', { method: 'POST', body: { text: 'hi', language: 'hi', voiceId: 'abcdefghij' } });
  assert.equal(noToken.status, 403);

  const gen = await call('/api/generate', { method: 'POST', headers: { 'X-CSRF-Token': csrf }, body: { text: 'नमस्ते', language: 'hi', voiceId: 'abcdefghij' } });
  assert.equal(gen.status, 503);
  assert.equal(gen.json.error.code, 'not_configured');
});

test('weak passwords and duplicate emails are rejected', async () => {
  assert.equal((await call('/api/auth/register', { method: 'POST', auth: false, body: { name: 'X', email: 'x@example.com', password: 'short', consent: true } })).status, 400);
  assert.equal((await call('/api/auth/register', { method: 'POST', auth: false, body: { name: 'T', email: 'test@example.com', password: 'correct-horse-9', consent: true } })).status, 409);
});

test('projects are private to signed-in users', async () => {
  assert.equal((await call('/api/projects', { auth: false })).status, 401);
  const mine = await call('/api/projects');
  assert.deepEqual(mine.json.projects, []);
  assert.equal((await call('/api/projects/00000000-0000-4000-8000-000000000000/audio')).status, 404);
});

test('contact form stores a message', async () => {
  const r = await call('/api/contact', { method: 'POST', body: { name: 'A', email: 'a@example.com', message: 'Hello, this is a test message.' } });
  assert.equal(r.status, 201);
});

test('account deletion removes the account', async () => {
  const bad = await call('/api/account', { method: 'DELETE', headers: { 'X-CSRF-Token': csrf }, body: { password: 'wrong-password-1' } });
  assert.equal(bad.status, 403);
  const ok = await call('/api/account', { method: 'DELETE', headers: { 'X-CSRF-Token': csrf }, body: { password: 'correct-horse-9' } });
  assert.equal(ok.status, 200);
  assert.equal((await call('/api/auth/me')).json.user, null);
});
