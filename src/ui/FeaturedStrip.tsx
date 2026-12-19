import { featured, intro } from '@/data/copy'
import { getProject } from '@/data/projects'
import { enquireAbout, openHotspot } from '@/state/transitions'

/** Directly under the 3D intro: the flagship project, its status and a way in. */
export default function FeaturedStrip() {
  const p = getProject(featured.projectId)
  if (!p) return null
  return (
    <section aria-label={featured.eyebrow} className="surface-dark relative z-10 px-5 md:px-10">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 py-8 md:flex-row md:items-center md:justify-between md:py-10">
        <div className="flex items-start gap-5 md:items-center md:gap-8">
          <span className="eyebrow flex items-center gap-2 text-brass-light">
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-brass-light/70" />
              <span className="relative h-2 w-2 rounded-full bg-brass-light" />
            </span>
            {featured.eyebrow}
          </span>
          <div>
            <h2 className="display text-3xl md:text-4xl">{p.name}</h2>
            <p className="mt-1 text-sm text-paper/70">{featured.line}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:gap-4">
          {p.registration && <span className="eyebrow mr-2 text-paper/60">{p.registration}</span>}
          <button type="button" onClick={() => enquireAbout(p.id)} className="btn btn-line-light">
            {intro.enquire}
          </button>
          <button type="button" onClick={() => openHotspot(p.id)} className="btn btn-brass">
            {featured.cta}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  )
}
