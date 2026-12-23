import { useEffect } from 'react'
import { homes } from '@/data/copy'
import { getRoom, homeIds, homeStatus, levelLabel, residences, rooms } from '@/data/residences'
import { enquireAboutHome } from '@/state/transitions'
import { useStore } from '@/state/useStore'
import CopyLink from './CopyLink'

/** Steps 2 and 3: the opened floor (details panel) and standing in a room (slim bar). */
export default function HomePanel() {
  const mode = useStore((s) => s.mode)
  const next = useStore((s) => s.flight?.next)
  const level = useStore((s) => s.level)
  const home = useStore((s) => s.home)
  const roomId = useStore((s) => s.roomId)
  const at = next ?? mode
  const view = level === null ? null : at === 'FLOOR' ? 'floor' : at === 'ROOM' ? 'room' : null

  useEffect(() => {
    if (!view) return
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (e.key === 'Escape') s.stepOut()
      else if (s.mode === 'ROOM' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const i = rooms.findIndex((r) => r.id === s.roomId)
        s.enterRoom(rooms[(i + (e.key === 'ArrowRight' ? 1 : -1) + rooms.length) % rooms.length]!.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view])

  if (!view || level === null) return null
  const busy = mode === 'TRANSITIONING'
  const status = homeStatus(level, home)
  const room = getRoom(roomId)
  const st = useStore.getState

  if (view === 'room') {
    return (
      <div className="pointer-events-none fixed inset-x-6 bottom-6 z-40 flex animate-[fade-in_0.6s_var(--ease-arch)_both] flex-col items-start gap-3">
        <p className="border hairline bg-paper px-3 py-2 text-xs text-ink-soft">{homes.roomHint}</p>
        <div className="pointer-events-auto max-w-full border hairline bg-paper text-ink">
          <div className="flex items-baseline justify-between gap-8 border-b hairline px-5 py-3">
            <p className="display text-2xl" aria-live="polite">
              {room?.name}
            </p>
            <CopyLink className="ml-auto h-8 px-0 text-xs text-ink-soft hover:text-ink" />
            <p className="text-xs text-stone-deep">
              {levelLabel(level)}, {homes.home} {home}
              {room ? `, ${room.size}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap">
            <button type="button" disabled={busy} onClick={() => st().stepOut()} className="btn h-12 border-r hairline hover:bg-ink hover:text-paper disabled:opacity-50">
              <span aria-hidden="true">←</span> {homes.backToFloor}
            </button>
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={busy || r.id === roomId}
                aria-current={r.id === roomId}
                onClick={() => st().enterRoom(r.id)}
                className={`btn h-12 border-r px-4 hairline last:border-r-0 ${r.id === roomId ? 'bg-ink text-paper' : 'hover:bg-paper-deep disabled:opacity-50'}`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <p className="pointer-events-none fixed bottom-6 left-6 z-40 hidden max-w-sm border hairline bg-paper px-3 py-2 text-xs text-ink-soft lg:block">{homes.floorHint}</p>
      <aside
        aria-labelledby="home-title"
        className="hairline fixed top-24 right-6 bottom-6 z-40 flex w-[clamp(280px,36vw,440px)] animate-[panel-in_0.6s_var(--ease-arch)_both] flex-col border bg-paper text-ink shadow-[0_24px_60px_-30px_rgba(31,42,36,0.35)]"
      >
        <header className="flex items-center justify-between border-b hairline py-2 pr-2 pl-6">
          <h2 id="home-title" className="display text-3xl">
            {levelLabel(level)}
          </h2>
          <div className="flex">
            <button type="button" aria-label={homes.down} disabled={busy || level <= residences.first} onClick={() => st().viewFloor(level - 1)} className="btn h-11 px-4 hover:bg-paper-deep disabled:opacity-35">
              ↓
            </button>
            <button type="button" aria-label={homes.up} disabled={busy || level >= residences.last} onClick={() => st().viewFloor(level + 1)} className="btn h-11 px-4 hover:bg-paper-deep disabled:opacity-35">
              ↑
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-6" data-lenis-prevent>
          <div className="grid grid-cols-4 border hairline" role="group" aria-label={homes.home}>
            {homeIds.map((h) => (
              <button
                key={h}
                type="button"
                disabled={busy}
                aria-pressed={h === home}
                onClick={() => st().viewFloor(level, h)}
                className={`border-r hairline py-2.5 text-center last:border-r-0 ${h === home ? 'bg-ink text-paper' : 'hover:bg-paper-deep'}`}
              >
                <span className="block text-sm font-semibold">
                  {homes.home} {h}
                </span>
                <span className={`block text-[0.6875rem] ${h === home ? 'text-paper/70' : 'text-stone-deep'}`}>{homeStatus(level, h)}</span>
              </button>
            ))}
          </div>

          <dl className="mt-5 grid grid-cols-3 border-b hairline pb-5">
            {[
              [homes.status, status],
              [homes.size, residences.area],
              [homes.baths, residences.bathrooms],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-stone-deep">{k}</dt>
                <dd className="mt-1 text-sm font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mt-5 text-sm font-semibold">{residences.type}</h3>
          <ol className="mt-2">
            {rooms.map((r, i) => (
              <li key={r.id} className="border-b hairline">
                <button type="button" disabled={busy} onClick={() => st().enterRoom(r.id)} className="group flex w-full items-center gap-4 py-2.5 text-left">
                  <span className="w-4 text-xs font-bold text-stone-deep tabular-nums">{i + 1}</span>
                  <span className="flex-1 text-[0.9375rem] group-hover:text-sage-deep">{r.name}</span>
                  <span className="text-xs text-stone-deep">{r.size}</span>
                  <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                    →
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <CopyLink className="mt-3 h-10 px-0 text-ink-soft hover:text-ink" />
          <p className="mt-2 text-xs leading-relaxed text-stone-deep">{homes.note}</p>
        </div>

        <footer className="grid gap-2 border-t hairline p-4">
          <button type="button" disabled={busy} onClick={() => st().enterRoom('living')} className="btn btn-solid h-12 w-full justify-between">
            {homes.walk}
            <span aria-hidden="true">→</span>
          </button>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => st().stepOut()} className="btn btn-line h-11 px-4">
              <span aria-hidden="true">←</span> {homes.backToFloors}
            </button>
            <button type="button" onClick={() => enquireAboutHome(level, home)} className="btn btn-line h-11 flex-1 justify-center px-3">
              {homes.enquire}
            </button>
          </div>
        </footer>
      </aside>
    </>
  )
}
