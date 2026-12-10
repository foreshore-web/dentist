import { FormEvent, useCallback, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/admin/AdminLayout'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { supabase } from '@/lib/supabase'
import { isMissingTable, readableError } from '@/lib/dbErrors'
import { PLATFORM_ORDER, SOCIAL_PLATFORMS } from '@/data/social'
import type { SocialLink, SocialPlatform } from '@/types/database'

interface Draft {
  id: string | null
  platform: SocialPlatform
  url: string
}

const MISSING = 'The social links table doesn’t exist yet. Run supabase/social-links.sql in Supabase → SQL Editor, then try again.'

export default function SocialLinks() {
  const notify = useToast()
  const [rows, setRows] = useState<SocialLink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [toDelete, setToDelete] = useState<SocialLink | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('social_links')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    if (error) setError(isMissingTable(error) ? MISSING : readableError(error, 'We couldn’t load your social links.'))
    else {
      setError(null)
      setRows((data ?? []) as SocialLink[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const move = async (index: number, dir: -1 | 1) => {
    const other = index + dir
    if (other < 0 || other >= rows.length) return
    const next = [...rows]
    ;[next[index], next[other]] = [next[other], next[index]]
    const renumbered = next.map((r, i) => ({ ...r, sort_order: i }))
    const changed = renumbered.filter((r, i) => r.id !== rows[i].id || r.sort_order !== rows[i].sort_order)
    setBusy(true)
    const results = await Promise.all(changed.map((r) => supabase.from('social_links').update({ sort_order: r.sort_order }).eq('id', r.id)))
    setBusy(false)
    const failed = results.find((r) => r.error)
    if (failed?.error) {
      notify('error', readableError(failed.error))
      return void load()
    }
    setRows(renumbered)
  }

  const remove = async (l: SocialLink) => {
    setBusy(true)
    const { error } = await supabase.from('social_links').delete().eq('id', l.id)
    setBusy(false)
    if (error) return notify('error', readableError(error))
    setRows((list) => list.filter((r) => r.id !== l.id))
    setToDelete(null)
    notify('success', `${SOCIAL_PLATFORMS[l.platform].label} link removed.`)
  }

  // Offer the first platform not used yet.
  const unused = PLATFORM_ORDER.find((p) => !rows.some((r) => r.platform === p)) ?? 'website'
  const addButton = (
    <button type="button" className="btn-primary" onClick={() => setDraft({ id: null, platform: unused, url: '' })}>
      <Plus size={17} aria-hidden="true" /> Add link
    </button>
  )

  return (
    <>
      <PageHeader
        title="Social links"
        description="Icons shown in your website’s footer, under Opening hours. Only the links you add here appear."
        actions={addButton}
      />

      {loading ? (
        <LoadingRows rows={3} label="Loading social links…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No social links yet." body="Add a link and its icon appears in the footer." action={addButton} />
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map((l, i) => {
            const meta = SOCIAL_PLATFORMS[l.platform]
            const Icon = meta?.Icon
            return (
              <li key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-clinic-tint text-clinic">
                    {Icon && <Icon size={19} />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-[17px] font-medium text-ink">{meta?.label ?? l.platform}</p>
                    <a href={l.url} target="_blank" rel="noreferrer" className="block truncate text-[14px] text-ink-muted hover:text-clinic hover:underline">
                      {l.url}
                    </a>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button type="button" className="btn-quiet h-10 w-10 px-0" disabled={busy || i === 0} onClick={() => void move(i, -1)} aria-label={`Move ${meta?.label} up`}>
                    <ArrowUp size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-quiet h-10 w-10 px-0"
                    disabled={busy || i === rows.length - 1}
                    onClick={() => void move(i, 1)}
                    aria-label={`Move ${meta?.label} down`}
                  >
                    <ArrowDown size={17} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn-secondary min-h-[40px] px-4 text-[14px]" onClick={() => setDraft({ id: l.id, platform: l.platform, url: l.url })}>
                    <Pencil size={15} aria-hidden="true" /> Edit<span className="sr-only"> {meta?.label}</span>
                  </button>
                  <button type="button" className="btn-quiet min-h-[40px] text-[14px] text-danger hover:bg-danger-soft" onClick={() => setToDelete(l)}>
                    <Trash2 size={15} aria-hidden="true" /> Remove<span className="sr-only"> {meta?.label}</span>
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Remove the ${toDelete ? SOCIAL_PLATFORMS[toDelete.platform]?.label : ''} link?`}
        description="Its icon disappears from your website’s footer. You can add it again at any time."
        confirmLabel="Remove"
        busy={busy}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void remove(toDelete)}
      />

      <LinkEditor
        draft={draft}
        nextSortOrder={rows.reduce((max, r) => Math.max(max, r.sort_order), -1) + 1}
        onClose={() => setDraft(null)}
        onSaved={(row, isNew) => {
          setRows((list) => (isNew ? [...list, row] : list.map((r) => (r.id === row.id ? row : r))))
          setDraft(null)
        }}
      />
    </>
  )
}

function LinkEditor({
  draft,
  nextSortOrder,
  onClose,
  onSaved,
}: {
  draft: Draft | null
  nextSortOrder: number
  onClose: () => void
  onSaved: (row: SocialLink, isNew: boolean) => void
}) {
  const notify = useToast()
  const [d, setD] = useState<Draft>({ id: null, platform: 'facebook', url: '' })
  const [urlError, setUrlError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (draft) {
      setD(draft)
      setUrlError(null)
      setFormError(null)
    }
  }, [draft])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let url = d.url.trim()
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`
    let valid = false
    try {
      valid = Boolean(url) && Boolean(new URL(url).hostname.includes('.'))
    } catch {
      valid = false
    }
    if (!valid) {
      setUrlError('Enter the full link to your page, for example https://instagram.com/yourclinic')
      document.getElementById('sl-url')?.focus()
      return
    }
    setSaving(true)
    setFormError(null)
    const payload = { platform: d.platform, url }
    const res = d.id
      ? await supabase.from('social_links').update(payload).eq('id', d.id).select().single()
      : await supabase.from('social_links').insert({ ...payload, sort_order: nextSortOrder }).select().single()
    setSaving(false)
    if (res.error || !res.data) {
      setFormError(isMissingTable(res.error) ? MISSING : readableError(res.error))
      return
    }
    notify('success', d.id ? 'Link saved.' : 'Link added. Its icon is now in the footer.')
    onSaved(res.data as SocialLink, !d.id)
  }

  return (
    <Dialog
      open={Boolean(draft)}
      onClose={onClose}
      variant="drawer"
      title={d.id ? 'Edit social link' : 'Add a social link'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="social-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : d.id ? 'Save link' : 'Add link'}
          </button>
        </>
      }
    >
      <form id="social-form" onSubmit={submit} noValidate className="space-y-5">
        {formError && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-[15px] font-bold text-danger">
            {formError}
          </p>
        )}
        <div>
          <label htmlFor="sl-platform" className="field-label">
            Platform
          </label>
          <select id="sl-platform" className="input" value={d.platform} onChange={(e) => setD({ ...d, platform: e.target.value as SocialPlatform })}>
            {PLATFORM_ORDER.map((p) => (
              <option key={p} value={p}>
                {SOCIAL_PLATFORMS[p].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sl-url" className="field-label">
            Link
          </label>
          <input
            id="sl-url"
            type="url"
            inputMode="url"
            className="input"
            value={d.url}
            maxLength={500}
            placeholder={SOCIAL_PLATFORMS[d.platform].placeholder}
            aria-invalid={Boolean(urlError)}
            aria-describedby={urlError ? 'sl-url-error' : undefined}
            onChange={(e) => {
              setD({ ...d, url: e.target.value })
              setUrlError(null)
            }}
          />
          {urlError && (
            <p id="sl-url-error" className="field-error">
              {urlError}
            </p>
          )}
        </div>
      </form>
    </Dialog>
  )
}
