import { getHotspot } from '@/data/hotspots'
import { getRoom, homeIds, residences, type HomeId } from '@/data/residences'
import { brand } from '@/data/copy'
import { getProject } from '@/data/projects'
import { transient } from './transient'
import { goToSection } from './transitions'
import { useStore, selectCanExplore, type Mode } from './useStore'

/**
 * Shareable addresses for everything in the 3D world, kept in the hash so any static host works:
 *   #/city · #/vista-one · #/vista-one/floors · #/vista-one/30/B · #/vista-one/30/B/kitchen
 * Page sections use plain anchors (#projects). Back and forward retrace the visit.
 */
export interface Route {
  place: string
  floors?: boolean
  level?: number
  home?: HomeId
  room?: string
}

export function parseRoute(hash: string): Route | null {
  if (!hash.startsWith('#/')) return null
  const [place = '', second, third, fourth] = hash.slice(2).split('/')
  if (place === 'city') return { place }
  if (!getHotspot(place)) return null
  if (place !== residences.projectId || !second) return { place }
  if (second === 'floors') return { place, floors: true }
  const level = Number(second)
  if (!Number.isInteger(level) || level < residences.first || level > residences.last) return { place, floors: true }
  const home = homeIds.find((h) => h === third) ?? 'A'
  return { place, level, home, room: getRoom(fourth)?.id }
}

export function formatRoute(r: Route): string {
  if (r.level !== undefined) return `#/${r.place}/${r.level}/${r.home ?? 'A'}${r.room ? `/${r.room}` : ''}`
  return `#/${r.place}${r.floors ? '/floors' : ''}`
}

/** Where the visitor is now; null on the ordinary page. */
function current(): Route | null {
  const s = useStore.getState()
  if (s.mode === 'EXPLORE') return { place: 'city' }
  if (s.mode === 'INSPECT' && s.activeId) return { place: s.activeId, floors: s.pickerOpen }
  if ((s.mode === 'FLOOR' || s.mode === 'ROOM') && s.level !== null)
    return { place: residences.projectId, level: s.level, home: s.home, room: s.mode === 'ROOM' ? (s.roomId ?? undefined) : undefined }
  return null
}

/** Full link to share: the current view, or a given one. */
export const shareUrl = (r: Route | null = current()) => `${location.origin}${location.pathname}${r ? formatRoute(r) : ''}`

const settled = (want: (m: Mode) => boolean, timeout = 12000) =>
  new Promise<boolean>((resolve) => {
    if (want(useStore.getState().mode)) return resolve(true)
    const done = (ok: boolean) => {
      window.clearTimeout(id)
      off()
      resolve(ok)
    }
    const off = useStore.subscribe((s) => want(s.mode) && done(true))
    const id = window.setTimeout(() => done(false), timeout)
  })
const resting = () => settled((m) => m !== 'TRANSITIONING')

/** The home model loads when the tower comes into view; the storey can only open once it is there. */
async function interiorLoaded() {
  for (let i = 0; i < 100 && !transient.interiorReady; i++) await new Promise((r) => setTimeout(r, 100))
}

let visit = 0

/** Fly to a route from anywhere, step by step through the allowed modes. */
export async function openRoute(r: Route) {
  const mine = ++visit
  const st = useStore.getState
  const stale = () => mine !== visit
  await resting()
  if (stale()) return
  if (!selectCanExplore(st())) {
    // Phones: the same content as a sheet over the page.
    if (r.place !== 'city') st().openSheet(r.place)
    else void goToSection('projects')
    return
  }
  if (r.place === 'city') {
    if (st().mode === 'FLOOR' || st().mode === 'ROOM') {
      while (st().mode === 'FLOOR' || st().mode === 'ROOM') {
        st().stepOut()
        await resting()
        if (stale()) return
      }
    }
    if (st().mode === 'INSPECT') st().overview()
    else st().enterExplore()
    return
  }
  if (r.level === undefined) {
    while (st().mode === 'FLOOR' || st().mode === 'ROOM') {
      st().stepOut()
      await resting()
      if (stale()) return
    }
    if (r.floors) {
      if (!(st().mode === 'INSPECT' && st().pickerOpen)) st().openPicker()
    } else if (st().mode === 'INSPECT' && st().activeId === r.place && st().pickerOpen) st().closePicker()
    else st().inspect(r.place)
    return
  }
  if (st().mode !== 'INSPECT' && st().mode !== 'FLOOR' && st().mode !== 'ROOM') {
    st().openPicker()
    await resting()
  }
  await interiorLoaded()
  if (stale()) return
  const here = () => st().level === r.level && st().home === r.home
  if (!r.room) {
    if (st().mode !== 'FLOOR' || !here()) st().viewFloor(r.level, r.home)
    return
  }
  if (!here()) {
    st().viewFloor(r.level, r.home)
    await resting()
    if (stale()) return
  }
  if (st().mode !== 'ROOM' || st().roomId !== r.room) st().enterRoom(r.room)
}

/** Keeps address, title and browser history in step with the 3D world. */
export function initRouter(): () => void {
  let written = location.hash
  let restoring = false

  const write = () => {
    const s = useStore.getState()
    if (s.mode === 'TRANSITIONING' || restoring) return
    const r = current()
    const hash = r ? formatRoute(r) : ''
    // Section anchors on the plain page are left alone.
    if (!r && !location.hash.startsWith('#/')) written = location.hash
    else if (hash !== written) {
      history.pushState(null, '', hash || location.pathname + location.search)
      written = hash
    }
    const where = r && (r.level !== undefined ? `Level ${r.level}, Home ${r.home}` : (getProject(r.place)?.name ?? getHotspot(r.place)?.label))
    document.title = where ? `${where} · ${brand.name}` : `${brand.name} · ${brand.tagline}`
  }
  const off = useStore.subscribe((s, p) => {
    if (s.mode !== p.mode || s.roomId !== p.roomId || s.pickerOpen !== p.pickerOpen) write()
  })

  const restore = async () => {
    const r = parseRoute(location.hash)
    written = location.hash
    restoring = true
    try {
      if (r) await openRoute(r)
      else {
        visit++
        await resting()
        if (useStore.getState().mode !== 'SCROLL_INTRO') useStore.getState().exitExplore()
        if (location.hash.length > 1) void goToSection(location.hash.slice(1))
      }
      await resting()
    } finally {
      restoring = false
    }
    write()
  }
  const onPop = () => void restore()
  window.addEventListener('popstate', onPop)

  // A shared link: wait for the scene, then fly there.
  let offReady = () => {}
  if (location.hash.length > 1) {
    if (useStore.getState().sceneReady || !location.hash.startsWith('#/')) void restore()
    else
      offReady = useStore.subscribe((s) => {
        if (!s.sceneReady) return
        offReady()
        void restore()
      })
  }
  return () => {
    off()
    offReady()
    window.removeEventListener('popstate', onPop)
  }
}
