import { ChangeEvent, useEffect, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useAdminClinic } from '@/hooks/useAdminClinic'
import { useToast } from '@/components/ui/Toast'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { logoSrc } from '@/components/public/ClinicLogo'
import { supabase } from '@/lib/supabase'
import { readableError } from '@/lib/dbErrors'
import type { ClinicSettings } from '@/types/database'

/** Storage bucket created by supabase/logo.sql. */
const BUCKET = 'clinic-logo'
const MAX_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif']
const MAX_SVG = 100_000
const NOT_SET_UP = 'Logo storage isn’t set up yet. Run supabase/logo.sql in Supabase → SQL Editor, then try again.'

type Mode = 'upload' | 'link' | 'svg'

function storagePath(url: string | null | undefined) {
  if (!url) return null
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const i = url.indexOf(marker)
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length))
}

async function removeUploaded(url: string | null | undefined) {
  const path = storagePath(url)
  if (!path) return
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) console.warn('[logo] could not remove old file', error)
}

const looksLikeSvg = (code: string) => /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(code) && /<\/svg>\s*$/i.test(code)

/** Dashboard → Clinic settings → Logo: upload a file, paste a link, or paste SVG code. */
export function LogoSettings() {
  const notify = useToast()
  const { settings, setSettings } = useAdminClinic()
  const savedUrl = settings?.logo_url ?? ''
  const savedSvg = settings?.logo_svg ?? ''

  const [mode, setMode] = useState<Mode>('upload')
  const [url, setUrl] = useState('')
  const [svg, setSvg] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setUrl(savedUrl)
    setSvg(savedSvg)
    setMode(savedSvg ? 'svg' : savedUrl && !storagePath(savedUrl) ? 'link' : 'upload')
  }, [savedUrl, savedSvg])

  const hasLogo = Boolean(logoSrc(settings))

  const save = async (patch: Pick<ClinicSettings, 'logo_url' | 'logo_svg'>, message: string) => {
    if (!settings) {
      setError('Save your clinic details below first, then add a logo.')
      return false
    }
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.from('clinic_settings').update(patch).eq('id', settings.id).select().single()
    setBusy(false)
    if (error || !data) {
      setError(error?.code === 'PGRST204' || error?.code === '42703' ? NOT_SET_UP : readableError(error))
      return false
    }
    // The previous uploaded file is no longer used.
    if (savedUrl && savedUrl !== patch.logo_url) await removeUploaded(savedUrl)
    setSettings(data as ClinicSettings)
    notify('success', message)
    return true
  }

  const onPickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    // An SVG file is stored as code, so it's shown safely through <img> like pasted SVG.
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
      const code = (await file.text()).trim()
      if (code.length > MAX_SVG || !looksLikeSvg(code)) {
        setError('That SVG file couldn’t be read, or is over 100 KB.')
        return
      }
      await save({ logo_svg: code, logo_url: null }, 'Logo saved.')
      return
    }
    if (!IMAGE_TYPES.includes(file.type)) return setError('Choose a PNG, JPG, WebP, AVIF or SVG file.')
    if (file.size > MAX_BYTES) return setError('That file is over 2 MB. Choose a smaller one.')
    setBusy(true)
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
    const path = `logo-${crypto.randomUUID()}.${ext}`
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' })
    setBusy(false)
    if (up.error) {
      setError(/bucket not found/i.test(up.error.message) ? NOT_SET_UP : readableError(up.error))
      return
    }
    const publicUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    const ok = await save({ logo_url: publicUrl, logo_svg: null }, 'Logo saved.')
    if (!ok) await removeUploaded(publicUrl)
  }

  const saveLink = async () => {
    const value = url.trim()
    if (!/^https?:\/\/\S+\.\S+/i.test(value)) return setError('Paste the full image link, starting with https://')
    await save({ logo_url: value, logo_svg: null }, 'Logo saved.')
  }

  const saveSvg = async () => {
    const code = svg.trim()
    if (!looksLikeSvg(code)) return setError('Paste the whole SVG code, from <svg to </svg>.')
    if (code.length > MAX_SVG) return setError('That SVG code is over 100 KB. Use a simpler file, or upload a PNG instead.')
    await save({ logo_svg: code, logo_url: null }, 'Logo saved.')
  }

  const remove = async () => {
    const ok = await save({ logo_url: null, logo_svg: null }, 'Logo removed. The website shows the clinic name only.')
    if (ok) setConfirmRemove(false)
  }

  const preview = mode === 'svg' && svg.trim() && looksLikeSvg(svg.trim()) ? logoSrc({ logo_svg: svg, logo_url: null }) : mode === 'link' && url.trim() ? url.trim() : logoSrc(settings)

  return (
    <section aria-labelledby="st-logo" className="panel mb-6 p-5 sm:p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="st-logo" className="text-[19px]">
          Logo
        </h2>
        <p className="text-[14px] text-ink-muted">Optional. Without one, your website shows the clinic name only.</p>
      </div>

      <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-2xl border border-dashed border-line bg-page p-3 sm:w-48">
          {preview ? (
            <img src={preview} alt="Logo preview" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-[14px] text-ink-muted">No logo</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex gap-1 rounded-full bg-band p-1" role="group" aria-label="How to add the logo">
            {(
              [
                ['upload', 'Upload file'],
                ['link', 'Paste link'],
                ['svg', 'SVG code'],
              ] as [Mode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m)
                  setError(null)
                }}
                className={`min-h-[40px] flex-1 rounded-full px-3 text-[14px] transition-colors ${
                  mode === m ? 'bg-white font-bold text-ink shadow-soft' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {mode === 'upload' && (
              <>
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={17} aria-hidden="true" /> {busy ? 'Saving…' : hasLogo ? 'Upload a new logo' : 'Upload logo'}
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept={[...IMAGE_TYPES, 'image/svg+xml', '.svg'].join(',')}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={onPickFile}
                />
                <p className="field-hint">PNG, JPG, WebP, AVIF or SVG, up to 2 MB. A wide logo with a transparent background works best.</p>
              </>
            )}

            {mode === 'link' && (
              <>
                <label htmlFor="st-logo-url" className="field-label">
                  Image link
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="st-logo-url"
                    type="url"
                    inputMode="url"
                    className="input"
                    placeholder="https://example.com/logo.png"
                    value={url}
                    maxLength={1000}
                    onChange={(e) => {
                      setUrl(e.target.value)
                      setError(null)
                    }}
                  />
                  <button type="button" className="btn-primary shrink-0" disabled={busy} onClick={() => void saveLink()}>
                    {busy ? 'Saving…' : 'Save logo'}
                  </button>
                </div>
              </>
            )}

            {mode === 'svg' && (
              <>
                <label htmlFor="st-logo-svg" className="field-label">
                  SVG code
                </label>
                <textarea
                  id="st-logo-svg"
                  rows={6}
                  className="input resize-y font-mono text-[13px]"
                  placeholder={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50">…</svg>'}
                  value={svg}
                  spellCheck={false}
                  onChange={(e) => {
                    setSvg(e.target.value)
                    setError(null)
                  }}
                />
                <p className="field-hint">Paste everything from &lt;svg to &lt;/svg&gt;. Make sure it has a viewBox so it scales.</p>
                <button type="button" className="btn-primary mt-3" disabled={busy} onClick={() => void saveSvg()}>
                  {busy ? 'Saving…' : 'Save logo'}
                </button>
              </>
            )}
          </div>

          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}

          {hasLogo && (
            <button type="button" className="btn-quiet mt-3 text-[14px] text-danger hover:bg-danger-soft" disabled={busy} onClick={() => setConfirmRemove(true)}>
              Remove logo
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove the logo?"
        description="Your website will show the clinic name only. You can add a logo again at any time."
        confirmLabel="Remove"
        busy={busy}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
      />
    </section>
  )
}
