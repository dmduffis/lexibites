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

Configure your DeepL API key under **Settings** in the popup.

## Tech

React + TypeScript (popup UI), vanilla JS content script on video pages, Manifest V3.
