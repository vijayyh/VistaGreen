import { closingCta, contact } from '@/data/copy'
import { goToSection } from '@/state/transitions'
import Reveal from './Reveal'

export default function ClosingCta() {
  return (
    <section className="on-scene relative z-10 bg-brass-light px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <Reveal className="max-w-3xl">
          <p className="eyebrow text-ink/70">{closingCta.eyebrow}</p>
          <h2 className="display mt-5 text-[clamp(2.25rem,5vw,4.5rem)] text-ink [text-wrap:balance]">{closingCta.title}</h2>
        </Reveal>
        <Reveal delay={120} className="flex shrink-0 flex-wrap gap-3">
          <a href={contact.phoneHref} className="btn btn-line h-13 px-6">
            {closingCta.call}
          </a>
          <button type="button" onClick={() => void goToSection('contact')} className="btn btn-solid h-13 px-7">
            {closingCta.cta}
            <span aria-hidden="true">→</span>
          </button>
        </Reveal>
      </div>
    </section>
  )
}
