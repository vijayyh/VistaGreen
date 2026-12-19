import { partnersSection } from '@/data/copy'
import { partnerGroups } from '@/data/partners'
import Reveal from './Reveal'

/** Consultants and associates, grouped by discipline; name tiles wait for real logos. */
export default function Partners() {
  return (
    <section id="partners" className="relative z-10 bg-paper-deep px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <Reveal className="max-w-3xl">
          <p className="eyebrow flex items-center gap-3 text-sage-deep">
            <span className="h-px w-8 bg-brass" aria-hidden="true" />
            {partnersSection.eyebrow}
          </p>
          <h2 className="display mt-5 text-[clamp(2.25rem,4.5vw,4.25rem)] [text-wrap:balance]">{partnersSection.title}</h2>
          <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-ink-soft">{partnersSection.body}</p>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {partnerGroups.map((g, gi) => (
            <Reveal key={g.title} delay={gi * 110} className="flex flex-col bg-paper p-6 md:p-8">
              <h3 className="display text-2xl">{g.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{g.description}</p>
              <ul className="mt-6 grid gap-3">
                {g.names.map((n, i) => (
                  <li key={i} className="flex h-16 items-center gap-4 border hairline px-4 text-sm text-stone-deep">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-paper-deep text-[0.625rem] font-semibold text-stone-deep" aria-hidden="true">
                      Logo
                    </span>
                    {n}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
