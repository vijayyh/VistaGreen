import { useEffect, useState } from 'react'
import { brand, nav } from '@/data/copy'
import { useStore } from '@/state/useStore'
import { goToSection } from '@/state/transitions'

function Wordmark() {
  // Text wordmark until the VistaGreen logo arrives.
  return (
    <span className="flex items-baseline gap-2">
      <span className="display text-[1.375rem] leading-none">{brand.name}</span>
      <span className="eyebrow hidden text-ink-soft/70 lg:inline">{brand.tagline}</span>
    </span>
  )
}

export default function Navbar() {
  const mode = useStore((s) => s.mode)
  const [open, setOpen] = useState(false)
  // Solid once the 3D intro has scrolled away (read from layout, so it survives height changes).
  const [pastIntro, setPastIntro] = useState(false)
  useEffect(() => {
    const check = () => {
      const home = document.getElementById('home')
      const past = !!home && home.getBoundingClientRect().bottom <= 64
      setPastIntro((p) => (p === past ? p : past))
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  const solid = pastIntro && mode === 'SCROLL_INTRO'

  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : ''
  }, [open])

  const go = (id: string) => {
    setOpen(false)
    void goToSection(id)
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-500 ${
        solid ? 'hairline bg-paper/95 backdrop-blur-sm' : 'border-transparent bg-transparent'
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:h-20 md:px-10" aria-label="Main">
        <button type="button" onClick={() => go('home')} className="text-ink" aria-label={`${brand.name} — home`}>
          <Wordmark />
        </button>

        <ul className="hidden items-center gap-9 md:flex">
          {nav.links.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => go(l.id)}
                className="text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-ink"
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => go('contact')} className="btn btn-solid hidden h-10 md:inline-flex">
            {nav.cta}
          </button>
          <button
            type="button"
            className="eyebrow flex h-11 items-center px-2 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? nav.close : nav.menu}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 flex flex-col bg-paper px-5 pt-6 pb-10 md:hidden">
          <ul className="flex flex-col">
            {nav.links.map((l, i) => (
              <li key={l.id} className="border-b hairline">
                <button type="button" onClick={() => go(l.id)} className="flex w-full items-baseline gap-4 py-5 text-left">
                  <span className="eyebrow text-stone-deep">{String(i + 1).padStart(2, '0')}</span>
                  <span className="display text-4xl">{l.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => go('contact')} className="btn btn-solid mt-auto h-14 justify-center">
            {nav.cta}
          </button>
        </div>
      )}
    </header>
  )
}
