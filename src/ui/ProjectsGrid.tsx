import { useMemo, useState } from 'react'
import { projectFilters, projectsSection } from '@/data/copy'
import { projects } from '@/data/projects'
import type { ProjectStatus } from '@/data/types'
import { openHotspot } from '@/state/transitions'
import ProjectGlyph from './ProjectGlyph'
import Reveal from './Reveal'

type Filter = 'all' | ProjectStatus

export default function ProjectsGrid() {
  const [filter, setFilter] = useState<Filter>('all')
  const statuses = useMemo(() => [...new Set(projects.map((p) => p.status))], [])
  const shown = filter === 'all' ? projects : projects.filter((p) => p.status === filter)
  const tabs: Array<{ id: Filter; label: string; count: number }> = [
    { id: 'all', label: projectFilters.all, count: projects.length },
    ...statuses.map((s) => ({ id: s, label: s, count: projects.filter((p) => p.status === s).length })),
  ]

  return (
    <section id="projects" className="relative z-10 bg-paper px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <Reveal>
            <p className="eyebrow flex items-center gap-3 text-sage-deep">
              <span className="h-px w-8 bg-brass" aria-hidden="true" />
              {projectsSection.eyebrow}
            </p>
            <h2 className="display mt-5 text-[clamp(2.5rem,6vw,5.5rem)]">{projectsSection.title}</h2>
          </Reveal>
          <div role="tablist" aria-label={projectFilters.label} className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
            {tabs.map((t) => {
              const active = filter === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(t.id)}
                  className={`flex h-10 shrink-0 items-center gap-2 border px-4 text-[0.8125rem] font-semibold transition-colors duration-300 ${
                    active ? 'border-ink bg-ink text-paper' : 'hairline text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  {t.label}
                  <span className={`text-[0.6875rem] tabular-nums ${active ? 'text-brass-light' : 'text-stone-deep'}`}>{t.count}</span>
                </button>
              )
            })}
          </div>
        </div>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p, i) => (
            <Reveal as="li" key={p.id} delay={(i % 3) * 90}>
              <button type="button" onClick={() => openHotspot(p.id)} className="group flex w-full flex-col text-left">
                <div className="relative flex aspect-[4/3] items-end justify-center overflow-hidden bg-paper-deep px-10 pt-12 transition-colors duration-500 group-hover:bg-forest">
                  <span className="eyebrow absolute top-4 left-4 bg-paper px-2 py-1 text-[0.625rem] text-ink">{p.status}</span>
                  <span className="eyebrow absolute top-5 right-5 text-stone-deep transition-colors duration-500 group-hover:text-paper/50">
                    {String(projects.indexOf(p) + 1).padStart(2, '0')}
                  </span>
                  <ProjectGlyph
                    kind={p.kind}
                    className="h-full w-full text-ink/45 transition-all duration-700 group-hover:scale-[1.04] group-hover:text-brass-light"
                  />
                </div>
                <div className="flex flex-col gap-5 border-b hairline py-5">
                  <div>
                    <p className="eyebrow text-sage-deep">{p.type}</p>
                    <h3 className="display mt-2 text-3xl md:text-4xl">{p.name}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{p.location}</p>
                  </div>
                  <span className="eyebrow flex items-center gap-2 text-ink">
                    {projectsSection.open}
                    <span aria-hidden="true" className="transition-transform duration-500 group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </button>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}
