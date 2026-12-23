import { useEffect, useRef } from 'react'
import { homes } from '@/data/copy'
import { availableOn, homeIds, homeStatus, levelLabel, levels, residences } from '@/data/residences'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'

const freeText = (level: number) => {
  const n = availableOn(level)
  return n ? `${n} ${homes.free}` : homes.none
}

/** Card that follows the pointer while it is over the tower. */
function LevelCard({ level }: { level: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = ref.current
      if (el) {
        const x = Math.min(transient.pointerPx.x + 22, window.innerWidth - el.offsetWidth - 12)
        const y = Math.min(transient.pointerPx.y - 30, window.innerHeight - el.offsetHeight - 12)
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-[45] w-60 border hairline bg-paper p-4 text-ink shadow-[0_18px_40px_-20px_rgba(14,24,19,0.6)]">
      <p className="display text-3xl">{levelLabel(level)}</p>
      <p className="mt-2 text-sm text-ink-soft">
        {residences.type}, {residences.area}
      </p>
      <p className="mt-1 text-sm font-semibold">{freeText(level)}</p>
      <p className="mt-3 border-t hairline pt-3 text-xs text-stone-deep">{homes.cardHint}</p>
    </div>
  )
}

/** Step 1: choose a storey, on the tower or in this list. */
export default function LevelPanel() {
  const open = useStore((s) => s.pickerOpen && s.level === null)
  const mode = useStore((s) => s.mode)
  const hovered = useStore((s) => s.hoveredLevel)
  const listHover = useRef(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useStore.getState().closePicker()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const hover = (level: number | null) => {
    listHover.current = level !== null
    useStore.getState().setHoveredLevel(level)
  }

  return (
    <>
      {mode === 'INSPECT' && hovered !== null && !listHover.current && <LevelCard level={hovered} />}
      {open && (
        <aside
          aria-labelledby="level-title"
          className="hairline fixed top-24 right-6 bottom-6 z-40 flex w-[clamp(280px,36vw,440px)] animate-[panel-in_0.6s_var(--ease-arch)_both] flex-col border bg-paper text-ink shadow-[0_24px_60px_-30px_rgba(31,42,36,0.35)]"
        >
          <header className="border-b hairline px-6 pt-6 pb-5">
            <p className="eyebrow text-sage-deep">{homes.eyebrow}</p>
            <h2 id="level-title" className="display mt-3 text-4xl">
              {homes.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{homes.body}</p>
          </header>
          <ul className="flex-1 overflow-y-auto overscroll-contain" aria-label={homes.list} data-lenis-prevent onPointerLeave={() => hover(null)}>
            {levels.map((l) => (
              <li key={l} className="border-b hairline">
                <button
                  type="button"
                  onPointerEnter={() => hover(l)}
                  onFocus={() => hover(l)}
                  onBlur={() => hover(null)}
                  onClick={() => {
                    listHover.current = false
                    useStore.getState().viewFloor(l)
                  }}
                  className={`flex w-full items-center justify-between px-6 py-3 text-left transition-colors duration-200 ${hovered === l ? 'bg-ink text-paper' : ''}`}
                >
                  <span className="text-[0.9375rem] font-semibold tabular-nums">{levelLabel(l)}</span>
                  <span className="flex items-center gap-4">
                    <span className={`text-xs ${hovered === l ? 'text-paper/75' : 'text-stone-deep'}`}>{freeText(l)}</span>
                    <span className="flex gap-1" aria-hidden="true">
                      {homeIds.map((h) => (
                        <span
                          key={h}
                          className={`h-2.5 w-2.5 border ${hovered === l ? 'border-paper' : 'border-ink'} ${
                            homeStatus(l, h) === 'Available' ? (hovered === l ? 'bg-paper' : 'bg-ink') : 'opacity-35'
                          }`}
                        />
                      ))}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <footer className="flex border-t hairline">
            <button type="button" onClick={() => useStore.getState().closePicker()} className="btn h-12 flex-1 hover:bg-paper-deep">
              <span aria-hidden="true">←</span> {homes.back}
            </button>
            <button type="button" onClick={() => useStore.getState().exitExplore()} className="btn h-12 border-l hairline hover:bg-ink hover:text-paper">
              {homes.exit}
            </button>
          </footer>
        </aside>
      )}
    </>
  )
}
