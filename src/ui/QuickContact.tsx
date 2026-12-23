import { useEffect, useRef, useState } from 'react'
import { contact, quickContact } from '@/data/copy'
import { useStore } from '@/state/useStore'
import { goToSection } from '@/state/transitions'

const Chat = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M4 5.5h16v10H9l-4 3.5v-3.5H4z" strokeLinejoin="round" />
  </svg>
)

/** Floating contact button with WhatsApp / call / enquiry. Hidden while exploring in 3D. */
export default function QuickContact() {
  const mode = useStore((s) => s.mode)
  const sheetOpen = useStore((s) => s.sheetId !== null)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (mode !== 'SCROLL_INTRO' || sheetOpen) return null

  const items = [
    { label: quickContact.whatsapp, href: contact.whatsappHref, external: true },
    { label: `${quickContact.call} ${contact.phone}`, href: contact.phoneHref, external: false },
  ]

  return (
    <div ref={root} className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 md:right-8 md:bottom-8">
      {open && (
        <div id="quick-contact" role="dialog" aria-label={quickContact.title} className="w-[min(18rem,calc(100vw-2rem))] animate-[panel-in_0.35s_var(--ease-arch)] bg-paper shadow-[0_24px_60px_-20px_rgb(14_24_19/0.45)]">
          <div className="flex items-start justify-between p-5 pb-3">
            <div>
              <p className="display text-2xl">{quickContact.title}</p>
              <p className="mt-1 text-xs text-stone-deep">{quickContact.subtitle}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="eyebrow h-8 px-1 text-ink-soft hover:text-ink">
              {quickContact.close}
            </button>
          </div>
          <ul className="border-t hairline">
            {items.map((it) => (
              <li key={it.label} className="border-b hairline">
                <a
                  href={it.href}
                  target={it.external ? '_blank' : undefined}
                  rel="noreferrer"
                  className="flex items-center justify-between px-5 py-4 text-sm font-medium transition-colors hover:bg-paper-deep"
                >
                  {it.label}
                  <span aria-hidden="true" className="text-brass">↗</span>
                </a>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  void goToSection('contact')
                }}
                className="flex w-full items-center justify-between bg-ink px-5 py-4 text-left text-sm font-semibold text-paper transition-colors hover:bg-forest-soft"
              >
                {quickContact.enquire}
                <span aria-hidden="true">→</span>
              </button>
            </li>
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="quick-contact"
        aria-label={quickContact.open}
        className="on-scene flex h-14 items-center gap-3 rounded-full bg-forest px-3 text-paper md:pr-5 md:pl-4 shadow-[0_16px_40px_-12px_rgb(14_24_19/0.6)] transition-colors hover:bg-forest-soft"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brass-light text-ink">
          <Chat />
        </span>
        <span className="hidden text-[0.8125rem] font-semibold md:inline">{quickContact.title}</span>
      </button>
    </div>
  )
}
