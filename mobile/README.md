# Lexicat mobile

The Lexicat app for iOS and Android, built with Expo and Expo Router. It uses the **same Supabase project** as the Chrome extension and the web app, so a learner's bites, decks and Lexi chats follow them everywhere.

## Run it

```bash
cd mobile
cp .env.example .env        # add the Supabase URL and anon key (same values as web/.env.local)
npm install
npx expo start              # press i for iOS, a for Android, or scan the QR code with Expo Go
```

## Sign-in

The app signs in with a **6-digit email code** (`signInWithOtp` + `verifyOtp`), so no deep-link setup is needed.
Supabase's default email template sends a link only. In **Supabase → Authentication → Email Templates → Magic Link**, add `{{ .Token }}` to the template so the email also contains the code. The web app's magic links keep working.

Google sign-in can be added later with `expo-auth-session` and a redirect URL for the `lexicat://` scheme.

## What uses the existing database

| Screen | Tables / functions |
| --- | --- |
| Home | `profiles`, `saved_words` (count, streak, this week, recent shows), `study_decks` |
| Bites | `saved_words` (search, filter by show) |
| Bite detail | `saved_words`, `study_decks` + `deck_words` (add to deck), delete |
| Lexi chat | `chat_sessions`, `chat_messages`, Edge Function `lexi-chat` |
| Add word / Paste line | inserts into `saved_words` |
| Me | `profiles` (name), `study_decks` (list, create) |

No migrations were added. Row level security already limits every query to the signed-in user.

## Not built yet (needs new tables or functions)

- **Paths, comprehension score, rated prompts, buddies, challenges.** Prompts are a local starter list with a copy button for now.
- **Run prompts with Lexi.** The `lexi-chat` function is tuned to explain subtitle words and avoids practice drills, so roleplay prompts need a second mode in that function.
- **Record and Scan** in the + menu show "coming soon". Upload, recording and camera capture need the transcription pipeline described in the product doc.

## Design

Cobalt `#3B5BFF`, lime `#C6F432` and ink `#12131A` on `#F4F5FA`, Bricolage Grotesque headings with Inter body text, and raised "press-me" buttons (`src/components/Chunky.tsx`). The Lexicat logo blinks on the home screen (`src/components/Lexicat.tsx`) and stays still when the device has reduce motion turned on.
