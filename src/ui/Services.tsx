import { services } from '@/data/copy'
import { projects } from '@/data/projects'
import { openHotspot } from '@/state/transitions'
import ProjectGlyph from './ProjectGlyph'
import Reveal from './Reveal'

/** Dark band: the two service lines, each with the projects that show it. */
export default function Services() {
  return (
    <section id="services" className="surface-dark relative z-10 px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <Reveal className="md:col-span-7">
            <p className="eyebrow flex items-center gap-3 text-brass-light">
              <span className="h-px w-8 bg-brass-light" aria-hidden="true" />
              {services.eyebrow}
            </p>
            <h2 className="display mt-5 text-[clamp(2.5rem,5.5vw,5rem)] [text-wrap:balance]">{services.title}</h2>
          </Reveal>
          <Reveal delay={100} as="p" className="text-[0.9375rem] leading-relaxed text-paper/70 md:col-span-4 md:col-start-9">
            {services.body}
          </Reveal>
        </div>

        <div className="mt-16 grid border-t hairline-dark md:grid-cols-2">
          {services.lines.map((line, li) => {
            const list = projects.filter((p) => p.service === line.id)
            return (
              <div key={line.id} className={`py-12 md:py-14 ${li === 0 ? 'md:border-r md:pr-10' : 'border-t md:border-t-0 md:pl-10'} hairline-dark`}>
                <Reveal>
                  <span className="eyebrow text-paper/45">{String(li + 1).padStart(2, '0')}</span>
                  <h3 className="display mt-4 text-4xl md:text-5xl">{line.title}</h3>
                  <p className="mt-4 max-w-md text-sm leading-relaxed text-paper/70">{line.body}</p>
                </Reveal>
                <ul className="mt-10 grid grid-cols-2 gap-3 md:gap-4">
                  {list.map((p, i) => (
                    <Reveal as="li" key={p.id} delay={i * 120}>
                      <button
                        type="button"
                        onClick={() => openHotspot(p.id)}
                        className="group flex w-full flex-col bg-forest-soft text-left transition-colors duration-500 hover:bg-[#1f3a2e]"
                      >
                        <div className="relative flex aspect-[4/3] items-end justify-center overflow-hidden px-4 pt-10 md:px-8">
                          <span className="eyebrow absolute top-3 left-3 bg-paper px-2 py-1 text-[0.5625rem] text-ink md:top-4 md:left-4 md:text-[0.625rem]">{p.status}</span>
                          <ProjectGlyph
                            kind={p.kind}
                            className="h-full w-full text-brass-light/55 transition-all duration-700 group-hover:scale-[1.04] group-hover:text-brass-light"
                          />
                        </div>
                        <div className="flex items-end justify-between gap-3 p-4 md:p-5">
                          <div>
                            <h4 className="display text-xl md:text-2xl">{p.name}</h4>
                            <p className="mt-1 text-xs text-paper/60">{p.location}</p>
                          </div>
                          <span aria-hidden="true" className="text-brass-light transition-transform duration-500 group-hover:translate-x-1">
                            →
                          </span>
                        </div>
                      </button>
                    </Reveal>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
