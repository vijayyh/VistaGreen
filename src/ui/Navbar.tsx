import { useEffect, useState } from 'react'
import { brand, nav } from '@/data/copy'
import { useStore } from '@/state/useStore'
import { enquireHere, goToSection } from '@/state/transitions'
import TimeToggle from './TimeToggle'

function Wordmark() {
  return <img src={brand.logo} alt="" width={1475} height={1259} className="logo h-12 w-auto md:h-16" />
}

export default function Navbar() {
  const mode = useStore((s) => s.mode)
  const [open, setOpen] = useState(false)
  // Solid once the story starts moving (read from layout, so it survives height changes).
  const [pastIntro, setPastIntro] = useState(false)
  const [section, setSection] = useState('home')
  useEffect(() => {
    const check = () => {
      const home = document.getElementById('home')
      // Clear over the opening sky only; once the camera moves, the menu needs its own ground.
      const past = !!home && home.getBoundingClientRect().top < -window.innerHeight * 0.35
      setPastIntro((p) => (p === past ? p : past))
      // The section crossing the upper part of the window is the current one.
      const line = window.innerHeight * 0.4
      setSection([...nav.links].reverse().find((l) => (document.getElementById(l.id)?.getBoundingClientRect().top ?? Infinity) <= line)?.id ?? 'home')
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  const isCurrent = (id: string) => mode === 'SCROLL_INTRO' && id === section

  // Also solid over the city, tower and interiors, where the busy picture would swallow the menu.
  const solid = mode !== 'SCROLL_INTRO' || pastIntro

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

        <ul className="hidden items-center gap-6 lg:flex xl:gap-9">
          {nav.links.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => go(l.id)}
                aria-current={isCurrent(l.id) ? 'true' : undefined}
                className={`relative py-2 text-[0.8125rem] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:bg-current after:transition-transform after:duration-500 hover:text-ink hover:after:scale-x-100 ${isCurrent(l.id) ? 'text-ink after:scale-x-100' : 'text-ink-soft after:scale-x-0'}`}
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <TimeToggle />
          <button type="button" onClick={enquireHere} className="btn btn-solid hidden h-10 md:inline-flex">
            {nav.cta}
          </button>
          <button
            type="button"
            className="eyebrow flex h-11 items-center px-2 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? nav.close : nav.menu}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 flex flex-col overflow-y-auto bg-paper px-5 pt-4 pb-8 md:top-20 lg:hidden">
          <ul className="flex flex-col">
            {nav.links.map((l, i) => (
              <li key={l.id} className="border-b hairline">
                <button type="button" onClick={() => go(l.id)} className="flex w-full items-baseline gap-4 py-4 text-left">
                  <span className="eyebrow text-stone-deep">{String(i + 1).padStart(2, '0')}</span>
                  <span className="display text-3xl">{l.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => go('contact')} className="btn btn-solid mt-8 h-14 shrink-0 justify-center">
            {nav.cta}
          </button>
        </div>
      )}
    </header>
  )
}
