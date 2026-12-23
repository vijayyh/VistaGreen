import { useEffect, useState, type FormEvent } from 'react'
import { brand, contact, footer, nav } from '@/data/copy'
import { projects } from '@/data/projects'
import { useStore } from '@/state/useStore'
import { goToSection } from '@/state/transitions'

type Status = 'idle' | 'invalid' | 'pending'

export default function Contact() {
  const enquiryInterest = useStore((s) => s.enquiryInterest)
  const enquiryNote = useStore((s) => s.enquiryNote)
  const [message, setMessage] = useState('')
  const [interest, setInterest] = useState('general')
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    if (enquiryInterest) setInterest(enquiryInterest)
  }, [enquiryInterest])

  useEffect(() => {
    if (enquiryNote) setMessage(enquiryNote)
  }, [enquiryNote])

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    const email = String(data.get('email') ?? '').trim()
    const phone = String(data.get('phone') ?? '').trim()
    if (!name || (!email && !phone)) return setStatus('invalid')
    // No backend yet (open decision) — be honest that nothing was sent.
    setStatus('pending')
  }

  const channels = [
    { label: contact.phoneLabel, value: contact.phone, href: contact.phoneHref },
    { label: contact.whatsappLabel, value: contact.phone, href: contact.whatsappHref },
    { label: contact.emailLabel, value: contact.email, href: `mailto:${contact.email}` },
  ]

  return (
    <>
      <section id="contact" className="relative z-10 bg-paper px-5 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-[1440px] gap-16 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="eyebrow flex items-center gap-3 text-sage-deep">
              <span className="h-px w-8 bg-brass" aria-hidden="true" />
              {contact.eyebrow}
            </p>
            <h2 className="display mt-4 text-[clamp(2.25rem,4.5vw,4rem)] [text-wrap:balance]">{contact.title}</h2>
            <ul className="mt-10 border-t hairline">
              {channels.map((c) => (
                <li key={c.label} className="border-b hairline">
                  <a
                    href={c.href}
                    target={c.href.startsWith('http') ? '_blank' : undefined}
                    rel="noreferrer"
                    className="group flex items-center justify-between py-5"
                  >
                    <span className="eyebrow text-stone-deep">{c.label}</span>
                    <span className="text-[0.9375rem] font-medium transition-colors group-hover:text-sage-deep">{c.value}</span>
                  </a>
                </li>
              ))}
              <li className="flex items-center justify-between border-b hairline py-5">
                <span className="eyebrow text-stone-deep">{contact.addressLabel}</span>
                <span className="text-[0.9375rem]">{contact.address}</span>
              </li>
            </ul>
            <div className="relative mt-8 flex aspect-[16/10] items-end overflow-hidden bg-paper-deep p-4">
              <svg className="absolute inset-0 h-full w-full text-ink/10" aria-hidden="true">
                <defs>
                  <pattern id="map-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M28 0H0V28" fill="none" stroke="currentColor" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#map-grid)" />
              </svg>
              <span className="eyebrow relative text-stone-deep">{contact.mapPending}</span>
            </div>
          </div>

          <form onSubmit={onSubmit} noValidate className="md:col-span-6 md:col-start-7">
            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <label className="block">
                <span className="eyebrow text-stone-deep">{contact.form.name}</span>
                <input name="name" autoComplete="name" className="field" />
              </label>
              <label className="block">
                <span className="eyebrow text-stone-deep">{contact.form.phone}</span>
                <input name="phone" type="tel" autoComplete="tel" className="field" />
              </label>
              <label className="block sm:col-span-2">
                <span className="eyebrow text-stone-deep">{contact.form.email}</span>
                <input name="email" type="email" autoComplete="email" className="field" />
              </label>
              <label className="block sm:col-span-2">
                <span className="eyebrow text-stone-deep">{contact.form.interest}</span>
                <select name="interest" value={interest} onChange={(e) => setInterest(e.target.value)} className="field">
                  <option value="general">{contact.form.interestGeneral}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="eyebrow text-stone-deep">{contact.form.message}</span>
                <textarea name="message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="field resize-none" />
              </label>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <button type="submit" className="btn btn-solid h-13 px-7">
                {contact.form.submit}
                <span aria-hidden="true">→</span>
              </button>
              <p role="status" aria-live="polite" className="max-w-sm text-sm text-ink-soft">
                {status === 'invalid' && contact.form.required}
                {status === 'pending' && contact.form.pending}
              </p>
            </div>
          </form>
        </div>
      </section>

      <footer className="surface-dark relative z-10 px-5 pt-20 pb-10 md:px-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-12 border-b hairline-dark pb-14 md:grid-cols-12">
            <div className="md:col-span-5">
              {/* The artwork is made for light backgrounds, so it sits on paper rather than being recoloured. */}
              <span className="inline-block bg-paper p-5">
                <img src={brand.logo} alt={brand.name} width={1475} height={1259} loading="lazy" className="h-28 w-auto" />
              </span>
              <p className="eyebrow mt-3 text-brass-light">{brand.tagline}</p>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-paper/65">{footer.blurb}</p>
            </div>
            <div className="md:col-span-3 md:col-start-7">
              <p className="eyebrow text-paper/45">{footer.explore}</p>
              <ul className="mt-5 grid gap-3">
                {nav.links.map((l) => (
                  <li key={l.id}>
                    <button type="button" onClick={() => void goToSection(l.id)} className="text-sm text-paper/80 transition-colors hover:text-brass-light">
                      {l.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-3">
              <p className="eyebrow text-paper/45">{footer.reach}</p>
              <ul className="mt-5 grid gap-3 text-sm text-paper/80">
                {channels.map((c) => (
                  <li key={c.label}>
                    <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="transition-colors hover:text-brass-light">
                      <span className="text-paper/45">{c.label} · </span>
                      {c.value}
                    </a>
                  </li>
                ))}
                <li className="text-paper/60">{contact.address}</li>
              </ul>
            </div>
          </div>
          <div className="flex flex-col gap-4 pt-8 text-xs text-paper/50 md:flex-row md:items-center md:justify-between">
            <p>
              © {new Date().getFullYear()} {brand.name}. {footer.rights} {footer.note}
            </p>
            <button type="button" onClick={() => void goToSection('home')} className="eyebrow self-start text-paper/70 transition-colors hover:text-brass-light md:self-auto">
              {footer.backToTop} ↑
            </button>
          </div>
        </div>
      </footer>
    </>
  )
}
