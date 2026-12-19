import { about } from '@/data/copy'
import Reveal from './Reveal'
import Stats from './Stats'

export default function About() {
  return (
    <section id="about" className="relative z-10 bg-paper px-5 py-24 md:px-10 md:py-36">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-12 md:grid-cols-12">
          <Reveal className="md:col-span-3">
            <p className="eyebrow flex items-center gap-3 text-sage-deep">
              <span className="h-px w-8 bg-brass" aria-hidden="true" />
              {about.eyebrow}
            </p>
          </Reveal>
          <div className="md:col-span-9">
            <Reveal as="h2" className="display text-[clamp(2.25rem,5vw,4.75rem)] [text-wrap:balance]">
              {about.title}
            </Reveal>
            <Reveal delay={120} className="mt-10 grid gap-6 text-[0.9375rem] leading-relaxed text-ink-soft md:grid-cols-2 md:text-base">
              {about.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </Reveal>
          </div>
        </div>

        <Stats />

        <ol className="mt-20 grid gap-4 md:grid-cols-3 md:gap-6">
          {about.principles.map((pr, i) => (
            <Reveal as="li" key={pr.title} delay={i * 110} className="group bg-paper-deep p-7 transition-colors duration-500 hover:bg-forest hover:text-paper md:p-9">
              <span className="eyebrow text-brass transition-colors duration-500 group-hover:text-brass-light">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="display mt-10 text-4xl">{pr.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft transition-colors duration-500 group-hover:text-paper/75">{pr.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
