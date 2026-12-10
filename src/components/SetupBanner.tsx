import { AlertTriangle } from 'lucide-react'
import { isSupabaseConfigured } from '@/lib/supabase'

/** Development only: a reminder to connect Supabase (production shows SetupScreen instead). */
export function SetupBanner() {
  if (isSupabaseConfigured || import.meta.env.PROD) return null
  return (
    <div role="note" className="fixed bottom-4 right-4 z-[80] max-w-sm rounded-2xl border border-warn/30 bg-white p-5 shadow-lift">
      <div className="flex items-start gap-3">
        <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
        <div className="text-[14px]">
          <p className="font-bold text-ink">Connect Supabase to enable bookings</p>
          <p className="mt-1.5 text-ink-muted">
            Create <code className="rounded bg-band px-1 text-ink">.env.local</code> with your two values, then restart the dev server:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-band p-2 text-[12px] text-ink">
            {'VITE_SUPABASE_URL=...\nVITE_SUPABASE_ANON_KEY=...'}
          </pre>
        </div>
      </div>
    </div>
  )
}
