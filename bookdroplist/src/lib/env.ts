/** Supabase project URL and anon key, or null when not configured */
export function supabaseEnv(): { url: string; anonKey: string } | null {
  // Trimmed: a value pasted into the host's settings can end in a newline
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '')
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  return url && anonKey ? { url, anonKey } : null
}
