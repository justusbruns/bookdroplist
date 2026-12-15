import { NextResponse } from 'next/server'
import { supabaseEnv } from '@/lib/env'
import { PINNED_SITE, SITE_URL } from '@/lib/brand'

// What the command line needs to log in and refresh its session: the public
// Supabase address and anon key (the same the browser gets), and this site
export function GET(request: Request) {
  const env = supabaseEnv()
  if (!env) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  return NextResponse.json(
    { supabaseUrl: env.url, anonKey: env.anonKey, site: PINNED_SITE ? SITE_URL : new URL(request.url).origin },
    { headers: { 'Cache-Control': 'public, max-age=3600' } },
  )
}
