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

**DeepL API key:** copy `.env.example` to `.env`, set `VITE_DEEPL_API_KEY`, then run `npm run build` again. The key is embedded at build time (keep `.env` out of git). You can still paste a different key in **Settings** to override what was built in.

## Tech

React + TypeScript (popup UI), vanilla JS content script on video pages, Manifest V3.
