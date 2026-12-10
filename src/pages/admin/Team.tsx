import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, UserRound } from 'lucide-react'
import { PageHeader } from '@/components/admin/AdminLayout'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { supabase } from '@/lib/supabase'
import { isMissingTable, readableError } from '@/lib/dbErrors'
import { groupBySection, TEAM_SECTIONS } from '@/data/teamSections'
import type { TeamMember } from '@/types/database'

/** Storage bucket created by supabase/team.sql. */
const BUCKET = 'team-photos'
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

interface Draft {
  id: string | null
  name: string
  title: string
  bio: string
  image_url: string
  image_alt: string
  section: string
  is_visible: boolean
}

const NEW: Draft = { id: null, name: '', title: '', bio: '', image_url: '', image_alt: '', section: '', is_visible: true }

/** The storage path of a photo uploaded to our bucket, or null for any other URL. */
function storagePath(url: string | null | undefined) {
  if (!url) return null
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const i = url.indexOf(marker)
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length))
}

/** Removes a photo we uploaded. Failure only leaves an unused file, so it is logged, not shown. */
async function removePhoto(url: string | null | undefined) {
  const path = storagePath(url)
  if (!path) return
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) console.warn('[team] could not remove old photo', error)
}

export default function Team() {
  const notify = useToast()
  const [rows, setRows] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [toDelete, setToDelete] = useState<TeamMember | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('team_members')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
    if (error) {
      setError(
        isMissingTable(error)
          ? 'The team table doesn’t exist yet. Run supabase/team.sql in Supabase → SQL Editor, then try again.'
          : readableError(error, 'We couldn’t load the team.')
      )
    } else {
      setError(null)
      setRows((data ?? []) as TeamMember[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Swaps a member with its neighbour in the same section and saves the new order. */
  const move = async (group: TeamMember[], m: TeamMember, dir: -1 | 1) => {
    const neighbour = group[group.indexOf(m) + dir]
    if (!neighbour) return
    const index = rows.findIndex((r) => r.id === m.id)
    const other = rows.findIndex((r) => r.id === neighbour.id)
    const next = [...rows]
    ;[next[index], next[other]] = [next[other], next[index]]
    const renumbered = next.map((r, i) => ({ ...r, sort_order: i }))
    const changed = renumbered.filter((r, i) => r.id !== rows[i].id || r.sort_order !== rows[i].sort_order)
    setBusy(true)
    const results = await Promise.all(
      changed.map((r) => supabase.from('team_members').update({ sort_order: r.sort_order }).eq('id', r.id))
    )
    setBusy(false)
    const failed = results.find((r) => r.error)
    if (failed?.error) {
      notify('error', readableError(failed.error))
      return void load()
    }
    setRows(renumbered)
  }

  const setVisible = async (m: TeamMember, visible: boolean) => {
    setBusy(true)
    const { error } = await supabase.from('team_members').update({ is_visible: visible }).eq('id', m.id)
    setBusy(false)
    if (error) return notify('error', readableError(error))
    setRows((list) => list.map((r) => (r.id === m.id ? { ...r, is_visible: visible } : r)))
    notify('success', visible ? `${m.name} is shown on the Team page.` : `${m.name} is hidden from the Team page.`)
  }

  const remove = async (m: TeamMember) => {
    setBusy(true)
    const { error } = await supabase.from('team_members').delete().eq('id', m.id)
    setBusy(false)
    if (error) return notify('error', readableError(error))
    await removePhoto(m.image_url)
    setRows((list) => list.filter((r) => r.id !== m.id))
    setToDelete(null)
    notify('success', `${m.name} was removed.`)
  }

  const openEditor = (m?: TeamMember) =>
    setDraft(
      m
        ? {
            id: m.id,
            name: m.name,
            title: m.title ?? '',
            bio: m.bio ?? '',
            image_url: m.image_url ?? '',
            image_alt: m.image_alt ?? '',
            section: m.section ?? '',
            is_visible: m.is_visible,
          }
        : { ...NEW }
    )

  const addButton = (
    <button type="button" className="btn-primary" onClick={() => openEditor()}>
      <Plus size={17} aria-hidden="true" /> Add team member
    </button>
  )

  return (
    <>
      <PageHeader
        title="Team"
        description="Everyone shown on your website’s Team page. Edit names, titles, bios and photos, change the order, or hide someone without deleting them."
        actions={addButton}
      />

      {loading ? (
        <LoadingRows label="Loading team…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No team members yet." body="Add your first team member to fill the Team page." action={addButton} />
      ) : (
        <div className="space-y-8">
          {groupBySection(rows).map((g) => (
            <section key={g.key} aria-labelledby={`tm-group-${g.key}`}>
              <h2 id={`tm-group-${g.key}`} className="mb-3 text-[19px]">
                {g.label} <span className="tnum text-[15px] font-normal text-ink-muted">({g.members.length})</span>
              </h2>
        <ul className="panel divide-y divide-line">
          {g.members.map((m, i) => (
            <li key={m.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                {m.image_url ? (
                  <img src={m.image_url} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-band text-ink-soft" aria-hidden="true">
                    <UserRound size={26} />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`font-display text-[17px] font-medium ${m.is_visible ? 'text-ink' : 'text-ink-muted'}`}>{m.name}</p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                        m.is_visible ? 'bg-mint-soft text-mint-ink' : 'bg-[#EEF1F4] text-ink-muted'
                      }`}
                    >
                      {m.is_visible ? 'Shown' : 'Hidden'}
                    </span>
                  </div>
                  {m.title && <p className="mt-0.5 text-[15px] text-ink">{m.title}</p>}
                  {m.bio && <p className="mt-1 line-clamp-2 text-[14px] text-ink-muted">{m.bio}</p>}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-quiet h-10 w-10 px-0"
                  disabled={busy || i === 0}
                  onClick={() => void move(g.members, m, -1)}
                  aria-label={`Move ${m.name} up`}
                >
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn-quiet h-10 w-10 px-0"
                  disabled={busy || i === g.members.length - 1}
                  onClick={() => void move(g.members, m, 1)}
                  aria-label={`Move ${m.name} down`}
                >
                  <ArrowDown size={17} aria-hidden="true" />
                </button>
                <button type="button" className="btn-secondary min-h-[40px] px-4 text-[14px]" onClick={() => openEditor(m)}>
                  <Pencil size={15} aria-hidden="true" /> Edit<span className="sr-only"> {m.name}</span>
                </button>
                <button type="button" className="btn-quiet min-h-[40px] text-[14px]" disabled={busy} onClick={() => void setVisible(m, !m.is_visible)}>
                  {m.is_visible ? 'Hide' : 'Show'}
                  <span className="sr-only"> {m.name}</span>
                </button>
                <button
                  type="button"
                  className="btn-quiet min-h-[40px] text-[14px] text-danger hover:bg-danger-soft"
                  onClick={() => setToDelete(m)}
                >
                  <Trash2 size={15} aria-hidden="true" /> Delete<span className="sr-only"> {m.name}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Delete ${toDelete?.name ?? 'this team member'}?`}
        description="They are removed from the Team page, and their uploaded photo is deleted. This can’t be undone. To take someone off the page for now, use Hide instead."
        confirmLabel="Delete"
        busy={busy}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void remove(toDelete)}
      />

      <MemberEditor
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

function MemberEditor({
  draft,
  nextSortOrder,
  onClose,
  onSaved,
}: {
  draft: Draft | null
  nextSortOrder: number
  onClose: () => void
  onSaved: (row: TeamMember, isNew: boolean) => void
}) {
  const notify = useToast()
  const [d, setD] = useState<Draft>(NEW)
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({})
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  /** Photos uploaded while this editor is open; unused ones are deleted on cancel or replace. */
  const uploaded = useRef<string[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (draft) {
      setD(draft)
      setErrors({})
      setFormError(null)
      uploaded.current = []
    }
  }, [draft])

  const discardUnused = async (keep: string | null) => {
    const stale = uploaded.current.filter((u) => u !== keep)
    uploaded.current = []
    await Promise.all(stale.map((u) => removePhoto(u)))
  }

  const close = () => {
    void discardUnused(null)
    onClose()
  }

  const onPickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      setErrors((x) => ({ ...x, image_url: 'Choose a JPG, PNG, WebP or AVIF image.' }))
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setErrors((x) => ({ ...x, image_url: 'That photo is over 5 MB. Choose a smaller one.' }))
      return
    }
    setUploading(true)
    setErrors((x) => ({ ...x, image_url: undefined }))
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' })
    setUploading(false)
    if (error) {
      setErrors((x) => ({
        ...x,
        image_url: /bucket not found/i.test(error.message)
          ? 'The photo storage isn’t set up. Run supabase/team.sql in Supabase, then try again.'
          : readableError(error),
      }))
      return
    }
    const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    uploaded.current.push(url)
    setD((x) => ({ ...x, image_url: url }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!d.name.trim()) errs.name = 'Enter a name.'
    const url = d.image_url.trim()
    if (url && !/^https?:\/\//i.test(url) && !url.startsWith('/')) errs.image_url = 'Upload a photo, or paste a link that starts with https://'
    setErrors(errs)
    const first = (['name', 'image_url'] as const).find((k) => errs[k])
    if (first) {
      document.getElementById(`tm-${first}`)?.focus()
      return
    }
    setSaving(true)
    setFormError(null)
    const payload = {
      name: d.name.trim(),
      title: d.title.trim() || null,
      bio: d.bio.trim() || null,
      image_url: url || null,
      image_alt: d.image_alt.trim() || null,
      section: d.section || null,
      is_visible: d.is_visible,
    }
    const res = d.id
      ? await supabase.from('team_members').update(payload).eq('id', d.id).select().single()
      : await supabase.from('team_members').insert({ ...payload, sort_order: nextSortOrder }).select().single()
    setSaving(false)
    if (res.error || !res.data) {
      setFormError(
        isMissingTable(res.error)
          ? 'The team table doesn’t exist yet. Run supabase/team.sql in Supabase, then try again.'
          : res.error?.code === 'PGRST204' || res.error?.code === '42703'
            ? 'Sections aren’t set up yet. Run supabase/team-sections.sql in Supabase → SQL Editor, then try again.'
            : readableError(res.error)
      )
      return
    }
    // The old photo is gone from this member: delete it if we uploaded it.
    if (draft?.image_url && draft.image_url !== payload.image_url) await removePhoto(draft.image_url)
    await discardUnused(payload.image_url)
    notify('success', d.id ? 'Team member saved.' : 'Team member added.')
    onSaved(res.data as TeamMember, !d.id)
  }

  const field = (k: keyof Draft) => ({
    id: `tm-${k}`,
    'aria-invalid': Boolean(errors[k]),
    'aria-describedby': errors[k] ? `tm-${k}-error` : undefined,
  })
  const err = (k: keyof Draft) =>
    errors[k] ? (
      <p id={`tm-${k}-error`} className="field-error">
        {errors[k]}
      </p>
    ) : null

  return (
    <Dialog
      open={Boolean(draft)}
      onClose={close}
      variant="drawer"
      title={d.id ? 'Edit team member' : 'Add a team member'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={close}>
            Cancel
          </button>
          <button type="submit" form="team-form" className="btn-primary" disabled={saving || uploading}>
            {saving ? 'Saving…' : d.id ? 'Save' : 'Add team member'}
          </button>
        </>
      }
    >
      <form id="team-form" onSubmit={submit} noValidate className="space-y-5">
        {formError && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-[15px] font-bold text-danger">
            {formError}
          </p>
        )}

        <div>
          <span className="field-label">Photo</span>
          <div className="flex items-center gap-4">
            {d.image_url.trim() ? (
              <img src={d.image_url.trim()} alt="" className="h-24 w-20 shrink-0 rounded-2xl bg-band object-cover" />
            ) : (
              <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl bg-band text-ink-soft" aria-hidden="true">
                <UserRound size={30} />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary min-h-[40px] px-4 text-[14px]" disabled={uploading} onClick={() => fileInput.current?.click()}>
                <ImagePlus size={16} aria-hidden="true" /> {uploading ? 'Uploading…' : d.image_url ? 'Replace photo' : 'Upload photo'}
              </button>
              {d.image_url && (
                <button type="button" className="btn-quiet min-h-[40px] text-[14px] text-danger hover:bg-danger-soft" onClick={() => setD({ ...d, image_url: '' })}>
                  Remove photo
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept={PHOTO_TYPES.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPickFile} />
          </div>
          <p className="field-hint">JPG, PNG, WebP or AVIF, up to 5 MB. A portrait (taller than wide) looks best.</p>
          <label htmlFor="tm-image_url" className="mt-3 block text-[14px] font-bold text-ink">
            Or paste a photo link
          </label>
          <input
            {...field('image_url')}
            className="input mt-1.5"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={d.image_url}
            maxLength={1000}
            onChange={(e) => setD({ ...d, image_url: e.target.value })}
          />
          {err('image_url')}
        </div>

        <div>
          <label htmlFor="tm-image_alt" className="field-label">
            Photo description
          </label>
          <input
            {...field('image_alt')}
            className="input"
            value={d.image_alt}
            maxLength={300}
            placeholder="Dr. Jane Smith smiling in the treatment room"
            onChange={(e) => setD({ ...d, image_alt: e.target.value })}
          />
          <p className="field-hint">Read aloud by screen readers. Leave empty to use “Portrait of” and the name.</p>
        </div>

        <div>
          <label htmlFor="tm-name" className="field-label">
            Name
          </label>
          <input {...field('name')} className="input" value={d.name} maxLength={120} onChange={(e) => setD({ ...d, name: e.target.value })} />
          {err('name')}
        </div>

        <div>
          <label htmlFor="tm-section" className="field-label">
            Section
          </label>
          <select {...field('section')} className="input" value={d.section} onChange={(e) => setD({ ...d, section: e.target.value })}>
            <option value="">No section</option>
            {TEAM_SECTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <p className="field-hint">The Team page groups people under this heading.</p>
        </div>

        <div>
          <label htmlFor="tm-title" className="field-label">
            Title
          </label>
          <input
            {...field('title')}
            className="input"
            value={d.title}
            maxLength={120}
            placeholder="Dentist, Dental Hygienist, Office Manager…"
            onChange={(e) => setD({ ...d, title: e.target.value })}
          />
        </div>

        <div>
          <label htmlFor="tm-bio" className="field-label">
            Bio
          </label>
          <textarea
            {...field('bio')}
            rows={6}
            className="input resize-y"
            value={d.bio}
            maxLength={2000}
            onChange={(e) => setD({ ...d, bio: e.target.value })}
          />
          <p className="field-hint">A few friendly sentences. Line breaks are kept. {d.bio.length}/2000</p>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-[#B9CCDA] accent-[#1B5E8C]"
            checked={d.is_visible}
            onChange={(e) => setD({ ...d, is_visible: e.target.checked })}
          />
          <span className="text-[15px] font-bold">Shown on the Team page</span>
        </label>
      </form>
    </Dialog>
  )
}
