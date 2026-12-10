import { useEffect, useState } from 'react'
import { ClinicProvider, useClinicIdentity } from '@/hooks/useClinic'
import { SiteHeader } from '@/components/public/SiteHeader'
import { Footer } from '@/components/public/Footer'
import { supabase } from '@/lib/supabase'
import { isMissingTable } from '@/lib/dbErrors'
import { SITE } from '@/config'
import { groupBySection } from '@/data/teamSections'
import type { TeamMember } from '@/types/database'

type LoadState = 'loading' | 'ready' | 'error'

function DocumentTitle() {
  const { name } = useClinicIdentity()
  useEffect(() => {
    document.title = `Our team — ${name || SITE.fallbackName}`
  }, [name])
  return null
}

/** "Dr. Jane Smith" → "JS": shown when a team member has no photo yet. */
function initials(name: string) {
  const words = name.replace(/^(dr|mr|mrs|ms|mx)\.?\s+/i, '').trim().split(/\s+/)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

function MemberCard({ m }: { m: TeamMember }) {
  const [broken, setBroken] = useState(false)
  const showPhoto = m.image_url && !broken
  return (
    <li className="flex flex-col">
      <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-band">
        {showPhoto ? (
          <img
            src={m.image_url!}
            alt={m.image_alt?.trim() || `Portrait of ${m.name}`}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
            <span className="font-display text-[56px] font-medium tracking-tight text-clinic/40">{initials(m.name)}</span>
          </div>
        )}
      </div>
      <h3 className="mt-5 text-[21px] sm:text-[22px]">{m.name}</h3>
      {m.title && <p className="mt-1 font-display text-[15px] font-medium text-mint-ink">{m.title}</p>}
      {m.bio && <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed text-ink-muted">{m.bio}</p>}
    </li>
  )
}

/** One heading per section (Dentists, Hygienists…). With no sections set, just the grid. */
function TeamGroups({ members }: { members: TeamMember[] }) {
  const groups = groupBySection(members)
  const showHeadings = !(groups.length === 1 && groups[0].key === 'other')
  return (
    <div className="mt-12 space-y-16 sm:space-y-20">
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={showHeadings ? `team-${g.key}` : undefined}>
          {showHeadings && (
            <div className="mb-8 flex items-center gap-5">
              <h2 id={`team-${g.key}`} className="shrink-0 text-[26px] sm:text-[30px]">
                {g.label}
              </h2>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
          )}
          <ul className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {g.members.map((m) => (
              <MemberCard key={m.id} m={m} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function TeamSection() {
  const [state, setState] = useState<LoadState>('loading')
  const [members, setMembers] = useState<TeamMember[]>([])

  useEffect(() => {
    let active = true
    supabase
      .from('team_members')
      .select('*')
      .eq('is_visible', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return
        if (error && !isMissingTable(error)) {
          console.error('[team] load failed', error)
          return setState('error')
        }
        // No table yet (supabase/team.sql not run) reads the same as an empty team.
        setMembers((data ?? []) as TeamMember[])
        setState('ready')
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <section aria-labelledby="team-title" className="border-t border-line bg-white">
      <div className="wrap py-16 sm:py-20 lg:py-24">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="eyebrow">Our team</p>
            <h1 id="team-title" className="mt-3 text-[36px] leading-[1.08] sm:text-[48px]">
              The people who care for your smile
            </h1>
          </div>
          <p className="text-[17px] text-ink-muted lg:col-span-5">
            Meet the dentists, hygienists and front-desk staff you’ll see at your visit.
          </p>
        </div>

        {state === 'loading' ? (
          <ul className="mt-12 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading team">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i}>
                <div className="skeleton aspect-[4/5] w-full rounded-3xl" />
                <div className="skeleton mt-5 h-6 w-1/2" />
                <div className="skeleton mt-2 h-4 w-1/3" />
                <div className="skeleton mt-4 h-4 w-full" />
                <div className="skeleton mt-2 h-4 w-5/6" />
              </li>
            ))}
          </ul>
        ) : state === 'error' ? (
          <p className="mt-12 rounded-2xl bg-band px-6 py-5 text-ink-muted">
            We couldn’t load our team right now. Please refresh the page or try again later.
          </p>
        ) : members.length === 0 ? (
          <p className="mt-12 rounded-2xl bg-band px-6 py-5 text-ink-muted">
            Our team will be introduced here soon.
          </p>
        ) : (
          <TeamGroups members={members} />
        )}
      </div>
    </section>
  )
}

export default function Team() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <ClinicProvider>
      <DocumentTitle />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <TeamSection />
        <section className="border-t border-line bg-band">
          <div className="wrap flex flex-col items-start gap-5 py-14 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[26px] sm:text-[30px]">Ready to meet us in person?</h2>
            <a href="/#book" className="btn-primary">
              Book your appointment
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </ClinicProvider>
  )
}
