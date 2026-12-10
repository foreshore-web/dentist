import { useEffect, useState } from 'react'
import { useAdminClinic } from '@/hooks/useAdminClinic'
import { useToast } from '@/components/ui/Toast'
import { supabase } from '@/lib/supabase'
import { readableError } from '@/lib/dbErrors'
import { activePaymentMethods, PAYMENT_METHODS, PaymentBadge, type PaymentMethod } from '@/data/payment'
import type { ClinicSettings } from '@/types/database'

/** Dashboard → Clinic settings → Payment methods: which badges the footer and Payment page show. */
export function PaymentSettings() {
  const notify = useToast()
  const { settings, setSettings } = useAdminClinic()
  const [selected, setSelected] = useState<PaymentMethod[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setSelected(activePaymentMethods(settings))
  }, [settings])

  const toggle = (m: PaymentMethod) => {
    setError(null)
    setSelected((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]))
  }

  const save = async () => {
    if (!settings) return setError('Save your clinic details below first, then choose payment methods.')
    setSaving(true)
    setError(null)
    const ordered = PAYMENT_METHODS.map((m) => m.value).filter((m) => selected.includes(m))
    const { data, error } = await supabase.from('clinic_settings').update({ payment_methods: ordered }).eq('id', settings.id).select().single()
    setSaving(false)
    if (error || !data) {
      setError(
        error?.code === 'PGRST204' || error?.code === '42703'
          ? 'Payment methods aren’t set up yet. Run supabase/payment-methods.sql in Supabase → SQL Editor, then try again.'
          : readableError(error)
      )
      return
    }
    setSettings(data as ClinicSettings)
    notify('success', 'Payment methods saved.')
  }

  return (
    <section aria-labelledby="st-payment" className="panel mb-6 p-5 sm:p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="st-payment" className="text-[19px]">
          Payment methods
        </h2>
        <p className="text-[14px] text-ink-muted">Shown in the footer and on the Payment &amp; insurance page.</p>
      </div>
      <fieldset className="mt-4">
        <legend className="sr-only">Payment methods you accept</legend>
        <div className="flex flex-wrap gap-3">
          {PAYMENT_METHODS.map(({ value, label }) => (
            <label
              key={value}
              className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 transition-colors ${
                selected.includes(value) ? 'border-clinic bg-clinic-tint' : 'border-line bg-white'
              }`}
            >
              <input type="checkbox" className="h-5 w-5 accent-[#1B5E8C]" checked={selected.includes(value)} onChange={() => toggle(value)} />
              <PaymentBadge method={value} className="h-7 w-[46px]" />
              <span className="text-[15px] font-bold">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <button type="button" className="btn-primary mt-4" disabled={saving} onClick={() => void save()}>
        {saving ? 'Saving…' : 'Save payment methods'}
      </button>
    </section>
  )
}
