import { useEffect, useRef } from 'react'
import { stats } from '@/data/copy'

const fmt = new Intl.NumberFormat('en-US')

/** Figures count up once when they scroll into view (text is final for screen readers and no-JS). */
function Count({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return
        io.disconnect()
        const start = performance.now()
        const dur = 1600
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / dur)
          const eased = 1 - Math.pow(1 - t, 3)
          el.textContent = fmt.format(Math.round(value * eased)) + suffix
          if (t < 1) raf = requestAnimationFrame(tick)
        }
        el.textContent = '0' + suffix
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, suffix])
  return (
    <span ref={ref} className="tabular-nums">
      {fmt.format(value) + suffix}
    </span>
  )
}

export default function Stats() {
  return (
    <div className="mt-16 md:mt-24">
      <dl className="grid grid-cols-2 border-t border-ink md:grid-cols-4">
        {stats.items.map((s, i) => (
          <div key={s.label} className={`flex flex-col-reverse border-b hairline py-8 pr-4 md:border-b-0 md:py-10 ${i > 0 ? 'md:border-l md:pl-8' : ''} ${i % 2 ? 'border-l pl-5 md:pl-8' : ''}`}>
            <dt className="eyebrow mt-3 text-stone-deep">{s.label}</dt>
            <dd className="display text-[clamp(2.75rem,5.5vw,5rem)] text-ink">
              <Count value={s.value} suffix={s.suffix} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-stone-deep">{stats.note}</p>
    </div>
  )
}
