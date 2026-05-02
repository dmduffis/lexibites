# Lexi MVP — usage

End-to-end flow for the Chrome extension + Supabase + Edge Function stack added for authenticated learners.

## 1. Database

Apply migrations (includes `20250501120000_lexi_mvp_lexi_chat.sql`):

```bash
supabase db push
# or
supabase migration up
```

New tables: `profiles`, `saved_words`, `chat_sessions`, `chat_messages` with RLS so users only see their own rows.

## 2. Edge Function (`lexi-chat`)

Deploy and set secrets (**never** put the OpenAI key in the extension):

```bash
supabase secrets set OPENAI_API_KEY=sk-...
supabase functions deploy lexi-chat --no-verify-jwt
```

`--no-verify-jwt` lets the function read the `Authorization` header and validate the user with the anon client; the function uses the **service role** only after verifying the JWT.

Required automatic env vars on hosted functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## 3. Extension build

Set in `.env`:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Then:

```bash
npm run build
```

Load **`dist/`** as the unpacked extension in `chrome://extensions`. The build runs two Vite passes: the popup/background bundle and a **single-file** `lexi-content.js` for subtitle pages (YouTube/Netflix).

## 4. User flow (runtime)

1. Open a video with subtitles (supported sites).
2. Click a word in the subtitle → popup shows word, translations, context (existing `content.js` UI).
3. **Save Word** — still saves a local “bite”; also dispatches `lexi:save-word` so the React layer can insert into `saved_words` when the user is signed in.
4. **Ask Lexi** — after translations finish, opens the right-hand drawer (`lexi:open-chat`), creates a `chat_sessions` row, calls `POST /functions/v1/lexi-chat` with `{ session_id, message: "" }` for Lexi’s first explanation, then supports follow-ups with non-empty `message`.

Signing in happens in the extension popup (`index.html`); the Supabase session is stored in `chrome.storage.local` and is shared with content scripts.

## 5. Example program snippets

### Click word → open Lexi (same payload `content.js` sends)

```javascript
document.dispatchEvent(
  new CustomEvent("lexi:open-chat", {
    bubbles: true,
    composed: true,
    detail: {
      word: "bonjour",
      translation: "hello",
      contextSentence: "Bonjour, comment ça va?",
      sourceUrl: location.href,
      videoTitle: document.title,
      language: "fr",
    },
  }),
);
```

### Save word to Supabase (same as Save Word button)

```javascript
document.dispatchEvent(
  new CustomEvent("lexi:save-word", {
    bubbles: true,
    composed: true,
    detail: {
      word: "bonjour",
      translation: "hello",
      contextSentence: "Bonjour!",
      sourceUrl: location.href,
      videoTitle: document.title,
      language: "fr",
    },
  }),
);
```

### Call the Edge Function from the popup (already wrapped in `sendLexiChatMessage`)

Use `createChatSession` then `sendLexiChatMessage({ sessionId, message: "" })` for the first reply, then `sendLexiChatMessage({ sessionId, message: "…" })` for follow-ups — see `src/lib/lexiApi.ts`.

## 6. Permissions

`manifest.json` includes `https://*.supabase.co/*` so content scripts can reach REST and Functions with the user’s JWT.
