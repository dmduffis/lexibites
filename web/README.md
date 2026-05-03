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
   - Your production URL, e.g. `https://lexibites.netlify.app/auth/callback`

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
| `/dashboard` | Lists `saved_words` for the signed-in user |
| `POST /auth/signout` | Ends session |

## Build for production

Production build uses **webpack** (`next build --webpack`) so Tailwind v4 PostCSS works reliably; run from this directory:

```bash
npm run build
npm run start
```

Deploy to Vercel, Netlify, etc.; set the same `NEXT_PUBLIC_*` env vars and add the production `/auth/callback` URL in Supabase.

### Vercel (monorepo)

1. **Settings → General → Root Directory:** set to **`web`** (required).  
   The root of the Git repo is the **extension**; Next.js only lives under `web/`. If Root Directory stays **`.`** or empty at repo root, Vercel reads the root `package.json` and errors: *“No Next.js version detected.”*

2. **Build & Development:** leave **Framework** as Next.js, default **install** / **build** (or empty so Vercel auto-detects from `web/package.json`). Remove any custom **Build Command** that runs the **repo root** `npm run build` (that is the Vite extension build).

3. **Environment Variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Production + Preview as needed).

4. **Supabase → Authentication → Redirect URLs:**  
   `https://<your-project>.vercel.app/auth/callback` (+ custom domains).

5. Redeploy.
