import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase'

// Plain form POST from Mijn lijsten: sign out and go home
export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient()
    await supabase?.auth.signOut()
  } catch (error) {
    console.error('Error logging out:', error)
  }
  return NextResponse.redirect(new URL('/', request.url), 303)
}
