# LexiBites

LexiBites turns subtitles into bite-sized language moments. Save words with context, replay the exact moment, and build your language one bite at a time.

## What it does

- **Bites**: Each saved item is a *bite* — a focus word, the subtitle line around it, translations (word + full line when available), and a timestamp tied to the video.
- **YouTube & Netflix**: Click words in subtitles to translate inline and save a bite without choosing “word vs sentence.”
- **Library**: Open the extension popup to browse bites, replay moments, fine-tune timestamps, or export CSV.

## Development

```bash
npm install
npm run build
```

Load the `dist` folder as an unpacked extension in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

**Publishing:** Translation is wired up when you build with `.env` — see `.env.example` (keep `.env` out of git). End users only adjust **languages** and **Netflix** options in the popup; they never configure the translation backend.

## Vercel (Next.js site in `web/`)

The marketing site and dashboard live in **`web/`** (Next.js). The repo includes a root **`vercel.json`** that runs:

- `npm install --prefix web`
- `npm run build --prefix web`

So Vercel can build from the **repository root** without setting **Root Directory** in the dashboard. If you previously set Root Directory to `web`, either leave it, or clear it and rely on `vercel.json`—avoid conflicting custom Build Commands that run the Chrome extension build (`vite`) instead.

Env vars on Vercel must match `web/.env.local` (`NEXT_PUBLIC_SUPABASE_*`).

## Tech

React + TypeScript (popup UI), vanilla JS content script on video pages, Manifest V3. Next.js app in **`web/`** for accounts and saved words.
