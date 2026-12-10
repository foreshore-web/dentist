import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useClinic, useClinicIdentity } from '@/hooks/useClinic'
import { mapsHref, telHref } from '@/lib/links'
import { formatDbTime, WEEK_ORDER, WEEKDAYS } from '@/lib/time'
import { SITE } from '@/config'
import { ClinicLogo, logoSrc } from './ClinicLogo'
import { supabase } from '@/lib/supabase'
import { SOCIAL_PLATFORMS } from '@/data/social'
import { activePaymentMethods, PaymentBadge, paymentSentence } from '@/data/payment'
import type { SocialLink } from '@/types/database'

/** Groups days with the same hours: "Monday – Thursday 9:00 AM – 5:00 PM". */
function hourGroups(hours: ReturnType<typeof useClinic>['hours']) {
  const rows = WEEK_ORDER.map((d) => {
    const h = hours.find((x) => x.weekday === d)
    const label = h?.is_open && h.start_time && h.end_time ? `${formatDbTime(h.start_time)} – ${formatDbTime(h.end_time)}` : null
    return { d, label }
  })
  const groups: { from: number; to: number; label: string | null }[] = []
  for (const r of rows) {
    const last = groups[groups.length - 1]
    if (last && last.label === r.label) last.to = r.d
    else groups.push({ from: r.d, to: r.d, label: r.label })
  }
  return groups.filter((g) => g.label)
}

/** Social icons from Dashboard → Social links. Only links that were added are shown. */
function SocialIcons() {
  const [links, setLinks] = useState<SocialLink[]>([])
  useEffect(() => {
    let active = true
    supabase
      .from('social_links')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        // No table yet (supabase/social-links.sql not run): show no icons.
        if (active && !error) setLinks(((data ?? []) as SocialLink[]).filter((l) => SOCIAL_PLATFORMS[l.platform] && l.url))
      })
    return () => {
      active = false
    }
  }, [])
  if (!links.length) return null
  return (
    <ul className="mt-6 flex flex-wrap gap-2" aria-label="Follow us">
      {links.map((l) => {
        const { label, Icon } = SOCIAL_PLATFORMS[l.platform]
        return (
          <li key={l.id}>
            <a
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-clinic-deep"
            >
              <Icon size={19} />
              <span className="sr-only">
                {label} (opens in a new tab)
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** Payment methods and insurance, with the link to the Payment & insurance page. */
function PaymentStrip({ methods }: { methods: ReturnType<typeof activePaymentMethods> }) {
  const accepted = paymentSentence(methods)
  return (
    <div className="border-t border-white/10">
      <div className="wrap flex flex-col gap-4 py-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <h2 className="font-display text-[14px] font-medium uppercase tracking-[0.12em] text-mint">Payment &amp; insurance</h2>
          <p className="mt-2 text-[15px] leading-relaxed">
            {accepted ? <>We accept {accepted}, and </> : <>We </>}
            bill most major insurance plans directly, so you only pay your share.{' '}
            <Link to="/payment" className="font-bold text-white underline underline-offset-4 hover:no-underline">
              Payment &amp; insurance details
            </Link>
          </p>
        </div>
        {methods.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Payment methods we accept">
            {methods.map((m) => (
              <li key={m}>
                <PaymentBadge method={m} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function Footer() {
  const { hours, settings } = useClinic()
  const { name, phone, email, address } = useClinicIdentity()
  const groups = hourGroups(hours)
  const year = new Date().getFullYear()

  return (
    <footer className="on-dark bg-clinic-deep text-[#D9E7F1]">
      <div className="wrap grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-3">
            {/* White chip: keeps a dark logo readable on the navy footer. */}
            {logoSrc(settings) && (
              <span className="inline-flex rounded-xl bg-white p-1.5">
                <ClinicLogo settings={settings} className="h-8 w-auto max-w-[140px]" />
              </span>
            )}
            <p className="font-display text-[19px] font-medium text-white">{name || SITE.fallbackName}</p>
          </div>
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed">
            Book online any time. The clinic confirms every request before it is final.
          </p>
          <a href="/#book" className="btn mt-6 bg-white text-clinic-deep hover:bg-mint-soft">
            Book your appointment
          </a>
        </div>

        <div className="lg:col-span-3">
          <h2 className="font-display text-[14px] font-medium uppercase tracking-[0.12em] text-mint">Visit</h2>
          {address ? (
            <p className="mt-3 text-[15px] leading-relaxed">
              {address}
              <br />
              <a href={mapsHref(address)} target="_blank" rel="noreferrer" className="font-bold text-white underline-offset-4 hover:underline">
                Get directions<span className="sr-only"> (opens Google Maps in a new tab)</span>
              </a>
            </p>
          ) : null}
          <ul className="mt-3 space-y-1 text-[15px]">
            {phone && (
              <li>
                <a href={telHref(phone)} className="tnum text-white hover:underline">
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li>
                <a href={`mailto:${email}`} className="break-words text-white hover:underline">
                  {email}
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="lg:col-span-5">
          <h2 className="font-display text-[14px] font-medium uppercase tracking-[0.12em] text-mint">Opening hours</h2>
          {groups.length ? (
            <ul className="mt-3 space-y-1.5 text-[15px]">
              {groups.map((g) => (
                <li key={g.from} className="flex flex-wrap justify-between gap-x-6">
                  <span>{g.from === g.to ? WEEKDAYS[g.from] : `${WEEKDAYS[g.from]} – ${WEEKDAYS[g.to]}`}</span>
                  <span className="tnum text-white">{g.label}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[15px]">See the opening hours above.</p>
          )}
          <SocialIcons />
        </div>
      </div>
      <PaymentStrip methods={activePaymentMethods(settings)} />
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-2 py-5 text-[14px] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {name || SITE.fallbackName}
          </p>
          <p>
            Made by{' '}
            {/* TODO: add the Foreshore Web URL to href */}
            <a href="" target="_blank" rel="noreferrer" className="font-bold text-white underline-offset-4 hover:underline">
              Foreshore Web
            </a>
          </p>
          <Link to="/admin" className="inline-flex min-h-[44px] items-center text-[#D9E7F1] underline-offset-4 hover:text-white hover:underline">
            Clinic team sign-in
          </Link>
        </div>
      </div>
    </footer>
  )
}
