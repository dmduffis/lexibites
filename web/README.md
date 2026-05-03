# Lexi web (Next.js)

Companion site for **LexiBites**: magic-link auth redirects, and a simple **saved words** dashboard. Uses the same Supabase project as the extension.

## Setup

1. Free disk space, then from this folder:

   ```bash
   rm -rf node_modules
   npm install
   ```

2. Copy env:

   ```bash
   cp .env.local.example .env.local
   ```

   Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (same values as `VITE_SUPABASE_*` in the extension root `.env`).

3. In **Supabase Dashboard → Authentication → URL configuration**, add:

   - `http://localhost:3000/auth/callback` (local)
   - Your production URL, e.g. `https://<your-app>.vercel.app/auth/callback` (and a custom domain if you use one)

4. Run:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Routes

| Path | Purpose |
|------|---------|
| `/` | Landing + links |
| `/login` | Email magic link |
| `/auth/callback` | OAuth / PKCE code exchange (Supabase redirects here) |
| `/dashboard` | Overview + **recently watched** rail (words grouped by video URL) |
| `/dashboard/watch` | Full **watch history**: each video/session with all saved words |
| `/dashboard/words` | Saved words — **card stack** or **list** (`?view=list`), search (`?q=`) |
| `/dashboard/decks` | Study decks; create deck |
| `/dashboard/decks/[id]` | Deck detail — add/remove saved words |
| `POST /auth/signout` | Ends session |

## Build for production

Production build uses **webpack** (`next build --webpack`) so Tailwind v4 PostCSS works reliably; run from this directory:

```bash
npm run build
npm run start
```

Deploy to Vercel, Netlify, etc.; set the same `NEXT_PUBLIC_*` env vars and add the production `/auth/callback` URL in Supabase.

### Information architecture (dashboard)

- **`saved_words`** rows carry `source_url` and `video_title` from the extension. The web app **groups** rows into “watch sessions” with `groupSavedWordsByVideo()` (YouTube video id, Netflix path, or title fallback). No extra migration required for basic history.
- **Future hardening:** optional `video_id uuid REFERENCES videos` on `saved_words` if you want a strict join to `public.videos` for thumbnails and analytics; the extension would pass `videos.id` when saving.
- **Design system:** see `DESIGN.md` and `app/globals.css` — warm canvas (`#fbfaf9`), **Inter** + **Fraunces** display, white cards with **inset stone** borders, **midnight** (`#121212`) primary actions, **ember** for inline links. The `.dashboard-play` class maps legacy token names to these values.

### Vercel (monorepo) + Supabase

1. **Settings → General → Root Directory:** set to **`web`** (required).  
   The root of the Git repo is the **extension**; Next.js only lives under `web/`. If Root Directory stays **`.`** or empty at repo root, Vercel reads the root `package.json` and errors: *“No Next.js version detected.”*

2. **Build & Development:** leave **Framework** as Next.js, default **install** / **build** (or empty so Vercel auto-detects from `web/package.json`). Remove any custom **Build Command** that runs the **repo root** `npm run build` (that is the Vite extension build).

3. **Connect Supabase (pick one):**
   - **Vercel integration (recommended):** [Vercel](https://vercel.com/marketplace/supabase) → your team → **Integrations** / **Storage** → add **Supabase** and link it to this Vercel project. Supabase will push env vars to the project (see [Supabase: Vercel Marketplace](https://supabase.com/docs/guides/integrations/vercel-marketplace)). This app reads **`NEXT_PUBLIC_SUPABASE_URL`** and either **`NEXT_PUBLIC_SUPABASE_ANON_KEY`** *or* **`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`** (the integration often sets the publishable name only).
   - **Manual:** In [Supabase](https://supabase.com/dashboard) → **Project Settings → API**, copy **Project URL** and the **anon** or **publishable** key. In Vercel → **Project → Settings → Environment Variables**, add for **Production** (and **Preview** if you use it):
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` *or* `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (at least one must be set; same project as the URL)
     - Optional: `NEXT_PUBLIC_SITE_URL` = your production origin (e.g. `https://lexibites.vercel.app`) for consistent magic-link redirects.

4. **Redeploy** after adding or changing env vars (Next inlines `NEXT_PUBLIC_*` at build time).

5. **Supabase → Authentication → URL configuration → Redirect URLs:** include  
   `https://<your-deployment>.vercel.app/auth/callback` and any custom domain callback, plus `http://localhost:3000/auth/callback` for local dev.
