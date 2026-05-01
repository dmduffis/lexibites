/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEEPL_API_KEY?: string;
  readonly VITE_OPENAI_API_KEY?: string;
  /** Developer build flag: `free` | `pro` translation endpoint when plan isn’t in storage */
  readonly VITE_DEEPL_PLAN?: string;
  /** Optional: Supabase project URL (anon key only in client; never service role) */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Optional: HTTPS URL for email confirmation links (must be in Supabase Redirect URLs) */
  readonly VITE_SUPABASE_AUTH_REDIRECT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
