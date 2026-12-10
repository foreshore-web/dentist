import { createClient, SupabaseClient } from '@supabase/supabase-js'

// The two public values from Supabase → Connect (the Project URL and the publishable key).
// Never put a secret or service_role key here: everything in a Vite build is public.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

function isValidUrl(value: string) {
  if (!value) return false
  try {
    new URL(value)
    return !value.includes('PASTE_YOUR_')
  } catch {
    return false
  }
}

export const isSupabaseConfigured =
  isValidUrl(supabaseUrl) && Boolean(supabaseAnonKey) && !supabaseAnonKey.includes('PASTE_YOUR_')

let client: SupabaseClient
if (isSupabaseConfigured) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
} else {
  console.warn(
    '[Dental Clinic] Supabase is not connected. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart the dev server.'
  )
  // Inert client: every call fails gracefully, so the page can show its setup message.
  client = createClient('https://placeholder.supabase.co', 'placeholder', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export const supabase = client
