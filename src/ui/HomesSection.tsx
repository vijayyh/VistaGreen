import { useState } from 'react'
import { homes, homesSection } from '@/data/copy'
import { availableOn, levels, residences, rooms } from '@/data/residences'
import { openRoute } from '@/state/router'
import { enquireAbout } from '@/state/transitions'
import Reveal from './Reveal'
import { selectCanExplore, useStore } from '@/state/useStore'

const free = levels.reduce((n, l) => n + availableOn(l), 0)

/** The homes of Vista One: big picture, room by room, each one a step into the 3D walk. */
export default function HomesSection() {
  const [index, setIndex] = useState(0)
  const in3d = useStore(selectCanExplore)
  const room = rooms[index]!
  const facts = [
    { label: homes.size, value: residences.area },
    { label: homes.baths, value: residences.bathrooms },
    { label: homesSection.levels, value: `${residences.first}–${residences.last}` },
    { label: homesSection.free, value: String(free) },
  ]
  return (
    <section id="homes" className="relative z-10 bg-paper-deep px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <Reveal className="md:col-span-7">
            <h2 className="display text-[clamp(2.5rem,5.5vw,5rem)] [text-wrap:balance]">{homesSection.title}</h2>
          </Reveal>
          <Reveal delay={100} as="p" className="text-[0.9375rem] leading-relaxed text-ink-soft md:col-span-4 md:col-start-9">
            {in3d ? homesSection.body : homesSection.bodyPhone}
          </Reveal>
        </div>

        <div className="mt-12 grid gap-px md:mt-16 lg:grid-cols-12">
          <button
            type="button"
            onClick={() => void openRoute({ place: residences.projectId, level: homesSection.showLevel, home: homesSection.showHome, room: room.id })}
            className="group relative block aspect-[3/2] w-full overflow-hidden text-left lg:col-span-8"
          >
            {rooms.map((r, i) => (
              <img
                key={r.id}
                src={`/interiors/${r.id}.jpg`}
                alt={i === index ? r.name : ''}
                width={960}
                height={640}
                loading="lazy"
                className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-(--ease-arch) ${i === index ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0'}`}
              />
            ))}
            <span className="btn btn-brass absolute bottom-4 left-4 h-11 md:bottom-6 md:left-6">
              {in3d ? homesSection.step : homesSection.stepPhone}
              <span aria-hidden="true">→</span>
            </span>
          </button>

          <div className="flex flex-col bg-paper lg:col-span-4">
            <ul>
              {rooms.map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={i === index}
                    onFocus={() => setIndex(i)}
                    onClick={() => setIndex(i)}
                    className={`flex w-full items-center justify-between border-b hairline px-5 py-3.5 text-left text-[0.9375rem] transition-colors duration-300 md:px-7 ${i === index ? 'bg-ink text-paper' : 'hover:bg-paper-deep'}`}
                  >
                    <span className="font-medium">{r.name}</span>
                    <span className={`text-sm tabular-nums ${i === index ? 'text-paper/70' : 'text-stone-deep'}`}>{r.size}</span>
                  </button>
                </li>
              ))}
            </ul>
            <dl className="mt-auto grid grid-cols-2 px-5 py-5 md:px-7">
              {facts.map((f) => (
                <div key={f.label} className="py-2">
                  <dt className="text-xs text-stone-deep">{f.label}</dt>
                  <dd className="mt-0.5 text-[0.9375rem] font-semibold">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void openRoute({ place: residences.projectId, floors: true })} className="btn btn-solid h-12 px-6">
            {homesSection.choose}
            <span aria-hidden="true">→</span>
          </button>
          <button type="button" onClick={() => enquireAbout(residences.projectId)} className="btn btn-line h-12 px-6">
            {homesSection.enquire}
          </button>
          <p className="basis-full text-xs text-stone-deep">{homes.note}</p>
        </div>
      </div>
    </section>
  )
}
