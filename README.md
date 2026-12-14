# VOICEVERSE AI — *Every Word Deserves a Voice.*

A Hindi-first AI voice over generator: premium purple glass UI (mobile-first), real voice library, secure Node/Express backend, private audio storage.

> **Honest by design.** Voices come from your connected provider account (count shown exactly, nothing duplicated). If the API key is missing you get a configuration screen, and only a clearly labelled **demo mode** (browser speech) is offered. Failed generations show the real error and are never saved.

## Features
- Onboarding (3 screens), dashboard, Explore Voices (15 categories + search + language filter), Voice Studio, My Projects, Favourites, Pricing, Profile, Settings, Help Center, Privacy Policy, Terms, Contact. Mobile bottom nav + drawer, desktop sidebar.
- 13 languages: Hindi (Devanagari), English US/UK, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Spanish, French, German, Japanese. Script/word-based language *suggestion* while typing.
- Studio: up to 10,000 chars (configurable, long text auto-split at sentence boundaries incl. Hindi `।`), 10 styles, speed, volume, real waveform, play/pause/stop/replay/seek, MP3 download, **real WAV conversion via ffmpeg**, rename, delete.
- Only controls the provider supports are shown (no pitch for ElevenLabs; speed hidden on the v3 model). Pitch exists in demo mode only.
- Accounts: bcrypt, server-side sessions (hashed token in DB, HttpOnly/SameSite cookie), CSRF (origin check + header + per-session token), rate limits, strict CSP, input cleaning, per-user data isolation, private audio files, data export, delete audio, delete account.
- Daily character limits, per-user concurrency lock, project cap, consent to send text to the provider.

## Stack
Node ≥ 22.13 · Express 5 · built-in `node:sqlite` (no native build) · vanilla ES-module frontend (no build step) · ElevenLabs TTS · ffmpeg (optional, for WAV).

## Run locally
```bash
cp .env.example .env        # add ELEVENLABS_API_KEY
npm install
npm start                   # http://localhost:3000
npm run check && npm test
```
Without a key the app still runs (demo mode). Install `ffmpeg` to enable WAV downloads.

## Voices & Hindi
- The library lists every voice on your ElevenLabs account (`/v2/voices`). Add more from ElevenLabs' Voice Library to grow it; they appear automatically (10-min cache).
- The 15 categories are **heuristics over the provider's labels** (gender, age, description, use-case). A category with no match shows 0.
- "Style presets" (Happy, Calm, Dramatic…) tune stability/expressiveness; they are **not** extra voices.
- Hindi/English/Spanish/French/German/Japanese/Tamil use `ELEVEN_MODEL_DEFAULT` (multilingual v2). Bengali/Telugu/Marathi/Gujarati use `ELEVEN_MODEL_INDIC` (v3). **Verify language support on your plan** and listen to samples; change the models in `.env` if needed (`src/lib/languages.js` maps each language).
- No celebrity or copyrighted-character voices are provided; no voice cloning is built in.

## Deploy
**GitHub holds the code; GitHub Pages cannot run this app** (it needs a Node server + persistent disk). Pick a host:

1. Push to GitHub:
   ```bash
   git init && git add . && git commit -m "VOICEVERSE AI"
   git branch -M main && git remote add origin https://github.com/<you>/voiceverse-ai.git && git push -u origin main
   ```
   (Run `npm install` first and commit `package-lock.json`.)
2. **Render** (included `render.yaml`): New → Blueprint → select repo → set `ELEVENLABS_API_KEY`, `APP_URL`, `CONTACT_EMAIL`. Needs a paid instance for the persistent disk (`/data`), otherwise accounts/audio vanish on redeploy.
3. **Railway / Fly.io / any Docker host**: use the `Dockerfile`; mount a volume at `/data`; set `NODE_ENV=production FORCE_HTTPS=true TRUST_PROXY=true` + the variables from `.env.example`. HTTPS is provided by the platform.
4. Add the key as a **secret** on the host – never commit `.env`.

GitHub Actions (`.github/workflows/ci.yml`) runs syntax checks and tests on every push.

## Environment variables
See `.env.example` (all documented). Key ones: `ELEVENLABS_API_KEY`, `MAX_CHARS_PER_REQUEST`, `DAILY_CHAR_LIMIT`, `MAX_PROJECTS_PER_USER`, `ALLOW_REGISTRATION`, `FORCE_HTTPS`, `TRUST_PROXY`, `DATA_DIR`, `CONTACT_EMAIL`.

## Data & operations
- `DATA_DIR/voiceverse.db` (SQLite) + `DATA_DIR/audio/<userId>/<uuid>.mp3` (private, never served statically). Back up the whole folder.
- Read contact messages: `sqlite3 data/voiceverse.db "select * from contact_messages"`.

## Known limitations (be aware)
- No email verification or password reset (no mail service is bundled). Registration can be closed with `ALLOW_REGISTRATION=false`.
- No payments: the Pricing page documents this instance's limits instead of fake checkout.
- SQLite + local disk = single instance.
- The legal pages are templates describing the software's behaviour — the operator must review them. No security certifications are claimed.
- The project was verified with syntax checks, unit tests and import checks in a sandbox without internet; run `npm install && npm test` and the manual checklist below on your machine before launching.

## Manual QA checklist
Navigation on every page · Hindi sample (🡒 "Try sample text") · English generation · playback/seek · MP3 + WAV download · invalid API key (expect clear error, nothing saved) · missing key (config screen + demo mode) · mobile widths 360/768/1280 · delete project, delete all audio, delete account · browser console clean · log in as a second user and confirm you can't open the first user's `/api/projects/<id>/audio`.
