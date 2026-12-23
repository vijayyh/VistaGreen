import { useEffect } from 'react'
import { explore } from '@/data/copy'
import { hotspots } from '@/data/hotspots'
import { useStore } from '@/state/useStore'

function step(dir: 1 | -1) {
  const s = useStore.getState()
  if (s.mode === 'TRANSITIONING') return
  const i = hotspots.findIndex((h) => h.id === s.activeId)
  const next = i === -1 ? (dir === 1 ? 0 : hotspots.length - 1) : (i + dir + hotspots.length) % hotspots.length
  const h = hotspots[next]
  if (h) s.inspect(h.id)
}

/** Explore-mode chrome: chapter navigation (guided path), hint, exit. Keyboard: ← → Esc. */
export default function ExploreHud() {
  const mode = useStore((s) => s.mode)
  const flightNext = useStore((s) => s.flight?.next)
  const activeId = useStore((s) => s.activeId)
  const elsewhere = useStore((s) => s.pickerOpen || s.level !== null)
  const visible = !elsewhere && (mode === 'EXPLORE' || mode === 'INSPECT' || (mode === 'TRANSITIONING' && flightNext !== 'SCROLL_INTRO'))

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'Escape') {
        const s = useStore.getState()
        if (s.mode === 'INSPECT') s.overview()
        else s.exitExplore()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible])

  if (!visible) return null

  const index = hotspots.findIndex((h) => h.id === activeId)
  const current = hotspots[index]
  const busy = mode === 'TRANSITIONING'

  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-40 flex flex-col items-start gap-3 animate-[fade-in_0.6s_var(--ease-arch)_both]">
      <p className="hidden border hairline bg-paper px-3 py-2 text-xs text-ink-soft lg:block">
        {activeId === 'lobby' ? explore.lobbyHint : mode === 'INSPECT' ? explore.keys : explore.hint}
      </p>
      <div className="pointer-events-auto border hairline bg-paper">
        <div className="flex items-center justify-between gap-8 border-b hairline px-5 py-3">
          <span className="eyebrow text-ink">
            {index === -1 ? explore.overview : current?.label}
          </span>
          <span className="eyebrow text-stone-deep">
            {String(Math.max(index + 1, 0)).padStart(2, '0')} / {String(hotspots.length).padStart(2, '0')}
          </span>
        </div>
        <div className="grid grid-cols-2 lg:flex">
          <button type="button" disabled={busy} onClick={() => step(-1)} className="btn h-12 border-r hairline hover:bg-paper-deep disabled:opacity-50">
            <span aria-hidden="true">←</span> {explore.prev}
          </button>
          <button type="button" disabled={busy} onClick={() => step(1)} className="btn h-12 border-r hairline hover:bg-paper-deep disabled:opacity-50">
            {explore.next} <span aria-hidden="true">→</span>
          </button>
          <button
            type="button"
            disabled={busy || mode !== 'INSPECT'}
            onClick={() => useStore.getState().overview()}
            className="btn h-12 border-r hairline hover:bg-paper-deep disabled:opacity-40"
          >
            {explore.overview}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => useStore.getState().exitExplore()}
            className="btn h-12 hover:bg-ink hover:text-paper disabled:opacity-50"
          >
            {explore.exit}
          </button>
        </div>
      </div>
    </div>
  )
}
