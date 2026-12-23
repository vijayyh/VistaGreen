import { useLayoutEffect, useRef } from 'react'
import { brand, intro } from '@/data/copy'
import { useStore, selectCanExplore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { goToSection } from '@/state/transitions'
import { gsap, ScrollTrigger } from '@/lib/scroll'

/** Scroll windows (0–1 of the intro) in which each act's text is on screen; tied to the camera keys. */
const ACT_WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [0, 0.26],
  [0.32, 0.7],
  [0.82, 1],
]

/**
 * The intro section. Its height is the scroll distance of the camera journey;
 * a sticky layer holds the synced headlines, the chapter rail and the explore CTA.
 */
export default function IntroTypography() {
  const section = useRef<HTMLElement>(null)
  const acts = useRef<Array<HTMLDivElement | null>>([])
  const rail = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const mode = useStore((s) => s.mode)
  const canExplore = useStore((s) => selectCanExplore(s))

  useLayoutEffect(() => {
    const el = section.current
    if (!el) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'none' } })
      tl.set({}, {}, 1) // timeline length = 1 → positions are scroll progress
      acts.current.forEach((act, i) => {
        if (!act) return
        const [a, b] = ACT_WINDOWS[i]!
        const lines = act.querySelectorAll('[data-reveal]')
        const isFirst = i === 0
        const isLast = i === ACT_WINDOWS.length - 1
        if (!isFirst) {
          tl.fromTo(act, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.04 }, a)
          tl.fromTo(lines, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.012, duration: 0.07 }, a)
        }
        if (!isLast) {
          tl.to(lines, { yPercent: -30, opacity: 0, stagger: 0.008, duration: 0.06 }, b - 0.06)
          tl.to(act, { autoAlpha: 0, duration: 0.02 }, b)
        }
      })
      if (rail.current) tl.fromTo(rail.current, { scaleY: 0 }, { scaleY: 1, duration: 1 }, 0)
      if (hint.current) tl.to(hint.current, { autoAlpha: 0, duration: 0.04 }, 0.01)

      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom bottom',
        animation: tl,
        scrub: true,
        onUpdate: (self) => {
          transient.introProgress = self.progress
        },
      })

      // Pause the WebGL loop once the page has scrolled past the journey.
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom top',
        onToggle: (self) => useStore.getState().setStageVisible(self.isActive),
      })
    }, el)
    return () => ctx.revert()
  }, [])

  const onExplore = () => {
    if (canExplore) useStore.getState().enterExplore()
    else void goToSection('projects')
  }

  const hidden = mode !== 'SCROLL_INTRO'

  return (
    <section id="home" ref={section} className="relative h-[460vh] md:h-[560vh]" aria-label="Introduction">
      <h1 className="sr-only">
        {brand.name} — {brand.tagline}
      </h1>
      <div
        className={`on-scene sticky top-0 h-svh overflow-hidden transition-opacity duration-700 ${hidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      >
        {/* Evening shade behind the words: keeps them readable over the moving scene. */}
        <div className="absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-[#0e1315]/80 via-[#0e1315]/40 to-transparent" aria-hidden="true" />
        {intro.acts.map((act, i) => {
          const isLast = i === intro.acts.length - 1
          return (
            <div
              key={act.index}
              ref={(n) => {
                acts.current[i] = n
              }}
              className="absolute inset-x-0 bottom-0 px-5 pb-24 md:px-10 md:pb-20"
              style={i === 0 ? undefined : { visibility: 'hidden', opacity: 0 }}
            >
              <div className="mx-auto max-w-[1440px]">
                <div className="max-w-[min(56rem,92vw)] overflow-hidden">
                  <p data-reveal className="eyebrow mb-6 flex items-center gap-3 text-paper/80">
                    <span>{act.index}</span>
                    <span className="h-px w-8 bg-paper/50" />
                    <span>{act.eyebrow}</span>
                  </p>
                  <h2
                    data-reveal
                    className="display text-[clamp(2.75rem,8.2vw,7.5rem)] text-paper [text-wrap:balance]"
                  >
                    {act.title}
                  </h2>
                  <p data-reveal className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-paper/85 md:text-base">
                    {act.body}
                  </p>
                  {isLast && (
                    <div data-reveal className="mt-9 flex flex-wrap items-center gap-3">
                      <button type="button" onClick={onExplore} className="btn btn-brass pointer-events-auto h-12">
                        {canExplore ? intro.explore : intro.exploreMobile}
                        <span aria-hidden="true">→</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void goToSection('contact')}
                        className="btn btn-line-light pointer-events-auto h-12"
                      >
                        {intro.enquire}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}

        {/* Chapter rail */}
        <div className="absolute top-1/2 right-5 hidden -translate-y-1/2 md:right-10 md:block" aria-hidden="true">
          <div className="relative h-56 w-px bg-paper/30">
            <div ref={rail} className="absolute inset-0 origin-top bg-paper" />
          </div>
          <ol className="eyebrow absolute top-0 right-4 flex h-56 flex-col justify-between text-right text-paper">
            {intro.acts.map((a) => (
              <li key={a.index}>{a.index}</li>
            ))}
          </ol>
        </div>

        <div ref={hint} className="eyebrow absolute bottom-8 left-5 flex items-center gap-3 text-paper/80 md:left-10">
          {intro.scrollHint}
          <span className="block h-8 w-px animate-pulse bg-paper/60" />
        </div>
      </div>
    </section>
  )
}
