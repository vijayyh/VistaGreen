import { useState } from 'react'
import { homes } from '@/data/copy'
import { firstHome, homeIds, homeStatus, levelLabel, levels, residences, rooms, type HomeId } from '@/data/residences'
import { enquireAboutHome } from '@/state/transitions'

const shots = [{ id: 'floor', name: residences.type, size: residences.area }, ...rooms]

/**
 * Swipeable room pictures (rendered in Blender). On phones, where there is no 3D walk,
 * `choose` adds the level and home selectors.
 */
export default function InteriorGallery({ choose }: { choose: boolean }) {
  const [level, setLevel] = useState(28)
  const [home, setHome] = useState<HomeId>(() => firstHome(28))
  return (
    <section className="mt-8" aria-label={homes.gallery}>
      <h3 className="text-sm font-semibold">{homes.gallery}</h3>
      <ul className="-mx-6 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-2" data-lenis-prevent>
        {shots.map((s) => (
          <li key={s.id} className="w-[85%] shrink-0 snap-center">
            <img src={`/interiors/${s.id}.jpg`} alt={s.name} width={960} height={640} loading="lazy" className="aspect-[3/2] w-full bg-paper-deep object-cover" />
            <p className="mt-2 flex justify-between text-sm">
              <span>{s.name}</span>
              <span className="text-stone-deep">{s.size}</span>
            </p>
          </li>
        ))}
      </ul>
      {choose && (
        <div className="mt-5 border-t hairline pt-5">
          <label className="block">
            <span className="text-xs text-stone-deep">{homes.level}</span>
            <select value={level} onChange={(e) => {
                const next = Number(e.target.value)
                setLevel(next)
                // Keep the choice unless that home is taken on the new level.
                if (homeStatus(next, home) !== 'Available') setHome(firstHome(next))
              }} className="field">
              {levels.map((l) => (
                <option key={l} value={l}>
                  {levelLabel(l)}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-4 grid grid-cols-4 border hairline" role="group" aria-label={homes.home}>
            {homeIds.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={h === home}
                onClick={() => setHome(h)}
                className={`border-r hairline py-2.5 text-center last:border-r-0 ${h === home ? 'bg-ink text-paper' : ''}`}
              >
                <span className="block text-sm font-semibold">{h}</span>
                <span className={`block text-[0.6875rem] ${h === home ? 'text-paper/70' : 'text-stone-deep'}`}>{homeStatus(level, h)}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => enquireAboutHome(level, home)} className="btn btn-line mt-4 h-12 w-full justify-between">
            {homes.enquire}
            <span aria-hidden="true">→</span>
          </button>
          <p className="mt-3 text-xs leading-relaxed text-stone-deep">{homes.note}</p>
        </div>
      )}
    </section>
  )
}
