import { useEffect } from 'react'
import { ClipboardCheck, CreditCard, FileText, Phone, ShieldCheck } from 'lucide-react'
import { ClinicProvider, useClinic, useClinicIdentity } from '@/hooks/useClinic'
import { SiteHeader } from '@/components/public/SiteHeader'
import { Footer } from '@/components/public/Footer'
import { activePaymentMethods, PAYMENT_METHODS, PaymentBadge, paymentSentence } from '@/data/payment'
import { telHref } from '@/lib/links'
import { SITE } from '@/config'

function DocumentTitle() {
  const { name } = useClinicIdentity()
  useEffect(() => {
    document.title = `Payment & insurance — ${name || SITE.fallbackName}`
  }, [name])
  return null
}

function Block({ icon: Icon, title, children }: { icon: typeof CreditCard; title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 border-t border-line py-10 sm:grid-cols-[56px_minmax(0,1fr)] sm:gap-6 lg:py-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-clinic-tint text-clinic" aria-hidden="true">
        <Icon size={22} />
      </div>
      <div className="max-w-3xl">
        <h2 className="text-[24px] sm:text-[28px]">{title}</h2>
        <div className="mt-4 space-y-4 text-[17px] leading-relaxed text-ink-muted">{children}</div>
      </div>
    </section>
  )
}

function PaymentContent() {
  const { settings } = useClinic()
  const { phone, email } = useClinicIdentity()
  const methods = activePaymentMethods(settings)
  const accepted = paymentSentence(methods)
  const labels = methods.map((m) => PAYMENT_METHODS.find((x) => x.value === m)?.label ?? m)

  return (
    <>
      <section aria-labelledby="pay-title" className="border-t border-line bg-white">
        <div className="wrap py-16 sm:py-20">
          <p className="eyebrow">Payment &amp; insurance</p>
          <h1 id="pay-title" className="mt-3 max-w-3xl text-[36px] leading-[1.08] sm:text-[48px]">
            Clear costs, simple payment
          </h1>
          <p className="mt-5 max-w-2xl text-[18px] leading-relaxed text-ink-muted">
            We bill major insurance plans directly and explain every cost before treatment begins, so there are no
            surprises when you check out.
          </p>

          <div className="mt-6">
            <Block icon={CreditCard} title="Ways to pay">
              <p>
                Payment is due at the end of each visit. {accepted ? <>We accept {accepted}.</> : null}
              </p>
              {methods.length > 0 && (
                <>
                  <ul className="flex flex-wrap gap-2.5 pt-1" aria-label="Payment methods we accept">
                    {methods.map((m) => (
                      <li key={m}>
                        <PaymentBadge method={m} className="h-10 w-[65px]" />
                      </li>
                    ))}
                  </ul>
                  <p className="sr-only">Accepted: {labels.join(', ')}.</p>
                </>
              )}
            </Block>

            <Block icon={ShieldCheck} title="We work directly with major insurance">
              <p>
                We bill most major insurance providers directly. On the day of your visit we send your claim
                electronically, and you pay only the part your plan doesn’t cover. If your plan doesn’t allow direct
                billing, we give you a detailed receipt to send to your insurer yourself.
              </p>
              <p>Please bring the following to your first visit, or when your coverage changes:</p>
              <ul className="list-disc space-y-1.5 pl-6 marker:text-clinic">
                <li>Your insurance card, or your plan’s policy and member ID numbers</li>
                <li>The plan member’s name and date of birth, if you’re covered under someone else’s plan</li>
                <li>Details of any second plan, so we can coordinate benefits between them</li>
              </ul>
            </Block>

            <Block icon={FileText} title="Know the cost before you start">
              <p>
                Before any treatment, we explain what we recommend, your options and what each one costs. For larger
                treatment, we can send a pre-treatment estimate to your insurer, so you know what your plan will cover
                before you decide.
              </p>
            </Block>

            <Block icon={ClipboardCheck} title="Good to know">
              <ul className="list-disc space-y-1.5 pl-6 marker:text-clinic">
                <li>
                  Coverage depends on your plan. Your insurer decides what it pays, and any amount it doesn’t cover is
                  payable at your visit.
                </li>
                <li>Not insured? You’re always welcome. Ask us for the cost of any visit before you book.</li>
                <li>Let us know at check-in if your insurance or contact details have changed.</li>
              </ul>
            </Block>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-band">
        <div className="wrap flex flex-col items-start gap-5 py-14 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[26px] sm:text-[30px]">Questions about your coverage?</h2>
            <p className="mt-2 text-[17px] text-ink-muted">
              Call us with your plan details and we’ll help you understand what’s covered
              {email ? (
                <>
                  , or email{' '}
                  <a href={`mailto:${email}`} className="font-bold text-clinic underline-offset-4 hover:underline">
                    {email}
                  </a>
                </>
              ) : null}
              .
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            {phone && (
              <a href={telHref(phone)} className="btn-secondary">
                <Phone size={17} aria-hidden="true" /> Call {phone}
              </a>
            )}
            <a href="/#book" className="btn-primary">
              Book your appointment
            </a>
          </div>
        </div>
      </section>
    </>
  )
}

export default function Payment() {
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
        <PaymentContent />
      </main>
      <Footer />
    </ClinicProvider>
  )
}
