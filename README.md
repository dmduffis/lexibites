# Lexicat

Lexicat (formerly LexiBites) turns subtitles into bite-sized language moments. Save words with context, replay the exact moment, and build your language one bite at a time.

## What it does

- **Bites**: Each saved item is a _bite_ — a focus word, the subtitle line around it, translations (word + full line when available), and a timestamp tied to the video.
- **YouTube & Netflix**: Click words in subtitles to translate inline and save a bite without choosing “word vs sentence.”
- **Library**: Open the extension popup to browse bites, replay moments, fine-tune timestamps, or export CSV.

## Apps in this repo

| Folder | What it is |
| --- | --- |
| `/` (root) | Chrome extension: click subtitle words on YouTube and Netflix, save bites, ask Lexi |
| `web/` | Next.js site and dashboard |
| `mobile/` | Expo (React Native) app: home, bites, Lexi chat, decks, prompts. See `mobile/README.md` |

All three share the same Supabase project in `supabase/`.

## Development

```bash
npm install
npm run build
```

Load the `dist` folder as an unpacked extension in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

**Publishing:** Translation is wired up when you build with `.env` — see `.env.example` (keep `.env` out of git). End users only adjust **languages** and **Netflix** options in the popup; they never configure the translation backend.

## Vercel (Next.js site in `web/`)

The marketing site and dashboard live in **`web/`** (Next.js). On Vercel you **must** set **Project → Settings → General → Root Directory** to **`web`** (not the repo root).

Vercel detects Next.js from **`web/package.json`**. If Root Directory is `.` / `./`, the root `package.json` has no `next` dependency and the build fails with “No Next.js version detected.”

Use default **Install** / **Build** (`npm install`, `npm run build`) inside `web/`, and do **not** set a custom build command to the root `npm run build` (that runs the Chrome extension with Vite).

Env vars on the Vercel project must match `web/.env.local`: `NEXT_PUBLIC_SUPABASE_URL` plus `NEXT_PUBLIC_SUPABASE_ANON_KEY` **or** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Vercel’s Supabase integration often supplies the latter). See `web/README.md`.

## Tech

React + TypeScript (popup UI), vanilla JS content script on video pages, Manifest V3. Next.js app in **`web/`** for accounts and saved words.
