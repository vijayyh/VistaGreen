import { useEffect, useRef } from 'react'
import { homes, panel } from '@/data/copy'
import { getHotspot, hotspots } from '@/data/hotspots'
import { getProject } from '@/data/projects'
import { partnerGroups } from '@/data/partners'
import { useStore } from '@/state/useStore'
import { enquireAbout } from '@/state/transitions'
import { setScrollLocked } from '@/lib/scroll'
import ProjectPhoto from './ProjectPhoto'
import CopyLink from './CopyLink'
import InteriorGallery from './InteriorGallery'

/**
 * Project / partners detail. Desktop: right-hand panel while INSPECT.
 * Mobile & low-GPU: bottom sheet opened from the projects grid (no camera flight).
 */
export default function InfoPanel() {
  const mode = useStore((s) => s.mode)
  const activeId = useStore((s) => s.activeId)
  const sheetId = useStore((s) => s.sheetId)
  const isMobile = useStore((s) => s.isMobile)
  const closeRef = useRef<HTMLButtonElement>(null)

  const inspectId = mode === 'INSPECT' ? activeId : null
  const id = sheetId ?? inspectId
  const asSheet = sheetId !== null
  const hotspot = getHotspot(id)

  useEffect(() => {
    if (!asSheet) return
    setScrollLocked(true)
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useStore.getState().closeSheet()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (useStore.getState().mode === 'SCROLL_INTRO') setScrollLocked(false)
    }
  }, [asSheet])

  const pickerOpen = useStore((s) => s.pickerOpen)
  if (!hotspot || (pickerOpen && !asSheet)) return null

  const project = hotspot.kind === 'project' ? getProject(hotspot.refId) : undefined
  const interior = hotspot.kind === 'interior'
  const canStepInside = project?.id === 'vista-one' && !asSheet
  const index = hotspots.findIndex((h) => h.id === hotspot.id) + 1
  const close = () => (asSheet ? useStore.getState().closeSheet() : useStore.getState().overview())

  const shell = isMobile
    ? 'fixed inset-x-0 bottom-0 max-h-[86svh] rounded-t-[2px] border-t'
    : 'fixed top-24 right-6 bottom-6 w-[clamp(280px,36vw,440px)] border'

  return (
    <>
      {asSheet && (
        <button
          type="button"
          aria-label={panel.close}
          className="fixed inset-0 z-50 bg-ink/25"
          onClick={() => useStore.getState().closeSheet()}
        />
      )}
      <aside
        key={hotspot.id}
        role="dialog"
        aria-modal={asSheet}
        aria-labelledby="panel-title"
        className={`${shell} hairline z-50 flex flex-col bg-paper text-ink shadow-[0_24px_60px_-30px_rgba(31,42,36,0.35)] animate-[panel-in_0.6s_var(--ease-arch)_both]`}
      >
        <header className="flex items-center justify-between border-b hairline px-6 py-4">
          <span className="eyebrow text-ink-soft">
            {String(index).padStart(2, '0')} / {String(hotspots.length).padStart(2, '0')}
          </span>
          <span className="flex items-center">
            {!asSheet && <CopyLink className="h-10 px-3 text-ink-soft hover:text-ink" />}
            <button ref={closeRef} type="button" onClick={close} className="eyebrow -mr-2 h-10 px-2 hover:text-sage-deep">
              {panel.close}
            </button>
          </span>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-7 pb-8" data-lenis-prevent>
          {project ? (
            <>
              <p className="eyebrow text-sage-deep">{project.type}</p>
              <h2 id="panel-title" className="display mt-3 text-5xl">
                {project.name}
              </h2>
              <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-soft">{project.summary}</p>
              {canStepInside && (
                <button type="button" onClick={() => useStore.getState().openPicker()} className="btn btn-solid mt-6 h-12 w-full justify-between">
                  {homes.open}
                  <span aria-hidden="true">→</span>
                </button>
              )}
              {canStepInside && (
                <button
                  type="button"
                  onClick={() => useStore.getState().inspect('lobby')}
                  className="btn btn-line mt-3 h-11 w-full justify-between"
                >
                  {panel.stepInside}
                  <span aria-hidden="true">→</span>
                </button>
              )}

              <dl className="mt-7 grid grid-cols-2 border-t hairline">
                <div className="border-b hairline py-4 pr-4">
                  <dt className="eyebrow text-stone-deep">{panel.status}</dt>
                  <dd className="mt-1.5 text-sm font-medium">{project.status}</dd>
                </div>
                <div className="border-b hairline py-4 pl-4">
                  <dt className="eyebrow text-stone-deep">{panel.location}</dt>
                  <dd className="mt-1.5 text-sm font-medium">{project.location}</dd>
                </div>
                {project.specs.map((s, i) => (
                  <div key={s.label} className={`border-b hairline py-4 ${i % 2 ? 'pl-4' : 'pr-4'}`}>
                    <dt className="eyebrow text-stone-deep">{s.label}</dt>
                    <dd className="mt-1.5 text-sm font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>

              {project.id === 'vista-one' ? (
                <InteriorGallery choose={asSheet} />
              ) : (
              <div className="mt-8">
                <p className="eyebrow text-stone-deep">{panel.gallery}</p>
                <ProjectPhoto id={project.id} name={project.name} className="relative mt-3 aspect-[4/3]" />
                <p className="mt-3 text-xs text-stone-deep">{panel.galleryPending}</p>
              </div>
              )}
            </>
          ) : interior ? (
            <>
              <p className="eyebrow text-sage-deep">{panel.lobby.eyebrow}</p>
              <h2 id="panel-title" className="display mt-3 text-5xl">
                {panel.lobby.title}
              </h2>
              <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-soft">{panel.lobby.summary}</p>
              <p className="eyebrow mt-7 border-t hairline pt-5 text-stone-deep">{panel.lobby.hint}</p>
            </>
          ) : (
            <>
              <p className="eyebrow text-sage-deep">{panel.partnersEyebrow}</p>
              <h2 id="panel-title" className="display mt-3 text-5xl">
                {panel.partnersTitle}
              </h2>
              <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-soft">{panel.partnersSummary}</p>
              <div className="mt-7 space-y-7">
                {partnerGroups.map((g) => (
                  <section key={g.title}>
                    <h3 className="eyebrow border-b hairline pb-3 text-ink">{g.title}</h3>
                    <ul className="mt-1">
                      {g.names.map((n, i) => (
                        <li key={i} className="border-b hairline py-3 text-sm text-ink-soft">
                          {n}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="border-t hairline p-4">
          <button
            type="button"
            onClick={() => enquireAbout(project?.id ?? (interior ? (hotspot.refId ?? null) : null))}
            className="btn btn-solid h-12 w-full justify-between"
          >
            {panel.enquire}
            <span aria-hidden="true">→</span>
          </button>
        </footer>
      </aside>
    </>
  )
}
