import { useEffect, useState } from 'react'
import type { ClinicSettings } from '@/types/database'

/** The image source for the clinic's logo, or null when none is set. */
export function logoSrc(s: Pick<ClinicSettings, 'logo_url' | 'logo_svg'> | null | undefined): string | null {
  const svg = s?.logo_svg?.trim()
  // SVG code is shown through <img>, never inserted into the page, so any script inside it can't run.
  if (svg) return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return s?.logo_url?.trim() || null
}

/**
 * The logo added in Dashboard → Clinic settings. Renders nothing when there is
 * none (or it fails to load), so the clinic name stands on its own.
 */
export function ClinicLogo({
  settings,
  className = 'h-9 w-auto max-w-[160px]',
  alt = '',
}: {
  settings: Pick<ClinicSettings, 'logo_url' | 'logo_svg'> | null | undefined
  className?: string
  alt?: string
}) {
  const src = logoSrc(settings)
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    setBroken(false)
  }, [src])
  if (!src || broken) return null
  return <img src={src} alt={alt} className={`object-contain ${className}`} onError={() => setBroken(true)} />
}
