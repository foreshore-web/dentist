import type { ClinicSettings } from '@/types/database'

/**
 * Payment methods the footer and the Payment & insurance page can show.
 * The badges are simple drawn marks, sized like the stickers at a till.
 */
export const PAYMENT_METHODS = [
  { value: 'visa', label: 'Visa' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'amex', label: 'American Express' },
  { value: 'debit', label: 'Debit' },
  { value: 'cash', label: 'Cash' },
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value']

const ALL = PAYMENT_METHODS.map((m) => m.value) as PaymentMethod[]

/** The methods the clinic has switched on, in display order. Missing setting: all of them. */
export function activePaymentMethods(s: Pick<ClinicSettings, 'payment_methods'> | null | undefined): PaymentMethod[] {
  const list = s?.payment_methods
  if (!Array.isArray(list)) return ALL
  return ALL.filter((m) => list.includes(m))
}

/** "Visa, Mastercard and cash" style sentence part. */
export function paymentSentence(methods: PaymentMethod[]) {
  const cards = methods.filter((m) => m !== 'cash' && m !== 'debit')
  const parts: string[] = []
  if (cards.length) parts.push('credit card')
  if (methods.includes('debit')) parts.push('debit')
  if (methods.includes('cash')) parts.push('cash')
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export function PaymentBadge({ method, className = 'h-8 w-[52px]' }: { method: PaymentMethod; className?: string }) {
  const label = PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method
  const box = (children: JSX.Element) => (
    <svg viewBox="0 0 52 32" className={className} role="img" aria-label={label}>
      <rect x="0.5" y="0.5" width="51" height="31" rx="5" fill="#fff" stroke="#D6E3EC" />
      {children}
    </svg>
  )
  switch (method) {
    case 'visa':
      return box(
        <text x="26" y="21.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="14" fontWeight="900" fontStyle="italic" fill="#1A1F71" letterSpacing="0.5">
          VISA
        </text>
      )
    case 'mastercard':
      return box(
        <g>
          <circle cx="21" cy="16" r="8.5" fill="#EB001B" />
          <circle cx="31" cy="16" r="8.5" fill="#F79E1B" />
          <path d="M26 9.13a8.5 8.5 0 0 1 0 13.74 8.5 8.5 0 0 1 0-13.74z" fill="#FF5F00" />
        </g>
      )
    case 'amex':
      return box(
        <g>
          <rect x="4" y="5" width="44" height="22" rx="3" fill="#2E77BC" />
          <text x="26" y="20.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="11" fontWeight="900" fill="#fff" letterSpacing="0.6">
            AMEX
          </text>
        </g>
      )
    case 'debit':
      return box(
        <g>
          <rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6" fill="none" stroke="#12263A" strokeWidth="1.4" />
          <rect x="5.5" y="12.8" width="13" height="1.8" fill="#12263A" />
          <text x="34" y="19.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="8" fontWeight="700" fill="#12263A">
            DEBIT
          </text>
        </g>
      )
    case 'cash':
      return box(
        <g>
          <rect x="5" y="10.5" width="14" height="10" rx="1.4" fill="#1E6B55" />
          <circle cx="12" cy="15.5" r="2.4" fill="none" stroke="#fff" strokeWidth="1.2" />
          <text x="34.5" y="19.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="8" fontWeight="700" fill="#12263A">
            CASH
          </text>
        </g>
      )
  }
}
