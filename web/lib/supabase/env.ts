/**
 * Resolve Supabase URL and browser-safe anon/publishable key.
 * Vercel Marketplace sync uses NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; many docs use NEXT_PUBLIC_SUPABASE_ANON_KEY — both work.
 */
export function getSupabaseUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    "";
  return url;
}

export function getSupabaseAnonKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";
  return key;
}
