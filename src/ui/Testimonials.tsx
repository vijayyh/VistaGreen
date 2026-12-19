import { useEffect, useState } from 'react'
import { testimonials } from '@/data/copy'
import Reveal from './Reveal'

/** Dark band with one quote at a time; auto-advances, pauses on hover/focus. */
export default function Testimonials() {
  const items = testimonials.items
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const go = (d: number) => setI((v) => (v + d + items.length) % items.length)

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setTimeout(() => go(1), 7000)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, paused])

  const t = items[i]!
  return (
    <section
      aria-roledescription="carousel"
      aria-label={testimonials.eyebrow}
      className="surface-dark relative z-10 overflow-hidden px-5 py-24 md:px-10 md:py-32"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span aria-hidden="true" className="display pointer-events-none absolute -top-10 left-4 text-[18rem] leading-none text-paper/[0.04] md:left-10 md:text-[26rem]">
        “
      </span>
      <div className="relative mx-auto grid max-w-[1440px] gap-12 md:grid-cols-12">
        <Reveal className="md:col-span-4">
          <p className="eyebrow flex items-center gap-3 text-brass-light">
            <span className="h-px w-8 bg-brass-light" aria-hidden="true" />
            {testimonials.eyebrow}
          </p>
          <p className="mt-5 max-w-xs text-[0.9375rem] leading-relaxed text-paper/70">{testimonials.title}</p>
        </Reveal>
        <div className="md:col-span-8">
          <figure key={i} className="animate-[fade-in_0.8s_var(--ease-arch)]" aria-live="polite">
            <blockquote className="display text-[clamp(1.75rem,3.6vw,3.25rem)] leading-[1.12] [text-wrap:balance]">“{t.quote}”</blockquote>
            <figcaption className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="font-semibold">{t.name}</span>
              <span className="text-paper/60">{t.role}</span>
              <span className="eyebrow border border-paper/25 px-2 py-1 text-[0.625rem] text-paper/55">{testimonials.sample}</span>
            </figcaption>
          </figure>
          <div className="mt-12 flex items-center gap-6 border-t hairline-dark pt-6">
            <button type="button" onClick={() => go(-1)} aria-label={testimonials.prev} className="flex h-11 w-11 items-center justify-center border border-paper/30 transition-colors hover:bg-paper hover:text-ink">
              ←
            </button>
            <button type="button" onClick={() => go(1)} aria-label={testimonials.next} className="flex h-11 w-11 items-center justify-center border border-paper/30 transition-colors hover:bg-paper hover:text-ink">
              →
            </button>
            <span className="eyebrow tabular-nums text-paper/60">
              {i + 1} / {items.length}
            </span>
            <div className="ml-auto hidden h-px flex-1 max-w-48 bg-paper/15 sm:block" aria-hidden="true">
              <div className="h-px bg-brass-light transition-[width] duration-700" style={{ width: `${((i + 1) / items.length) * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
