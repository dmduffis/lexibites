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

   **Redirect / `next` cookie:** Google and magic-link `redirectTo` use **the current tab’s origin** (`window.location.origin`) so the post-login return URL (cookie + session storage) always matches the host that handles `/auth/callback`. Do not rely on `NEXT_PUBLIC_SITE_URL` for that — a mismatch (e.g. `www` vs apex) was sending people back to `/` with no `next`.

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
| `/dashboard` | Overview — stats, recently watched rail, recent words |
| `/dashboard/words` | Saved words — cards or list (`?view=list`), search (`?q=`) |
| `/dashboard/watch` | Watch history — words grouped by video URL |
| `/dashboard/decks` | Study decks — create deck |
| `/dashboard/decks/[id]` | Deck detail — add/remove words |
| `POST /auth/signout` | Ends session |

## Build for production

Production build uses **webpack** (`next build --webpack`) so Tailwind v4 PostCSS works reliably; run from this directory:

```bash
npm run build
npm run start
```

Deploy to **Vercel**, Netlify, etc.; set the same `NEXT_PUBLIC_*` env vars and add the production `/auth/callback` URL in Supabase.

### Vercel (monorepo) + Supabase

1. **Settings → General → Root Directory:** **`web`** (required).  
   The Git repo root is the **extension**; Next.js only lives under `web/`. If Root Directory is **`.`**, Vercel reads the root `package.json` and errors: *“No Next.js version detected.”*

2. **Build:** leave **Framework** as Next.js with default install/build from **`web/package.json`**. Do **not** set a custom build command to the repo root `npm run build` (that is the Vite extension build).

3. **Env vars:** In Vercel → **Project → Settings → Environment variables**, add for **Production** (and **Preview** if needed):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` *or* `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Optional: `NEXT_PUBLIC_SITE_URL` — only if other code or SEO needs a canonical site URL; **not** used to build OAuth `redirectTo` (the login page uses the current origin).

   Or use the [Supabase Vercel integration](https://supabase.com/docs/guides/integrations/vercel-marketplace) to sync keys.

4. **Redeploy** after adding or changing env vars (Next inlines `NEXT_PUBLIC_*` at build time).

5. **Supabase → Authentication → URL configuration → Redirect URLs:** include  
   `https://<your-deployment>.vercel.app/auth/callback`, any **custom domain** callback (e.g. `https://yourdomain.com/auth/callback`), plus `http://localhost:3000/auth/callback` for local dev.

### Netlify (alternative)

Same idea: **Base directory** = **`web`**. Env vars and Supabase redirect URLs match the Vercel steps; use your `*.netlify.app` (or custom domain) in Supabase redirect allow list.
