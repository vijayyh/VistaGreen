import { getProject } from '@/data/projects'
import { getHotspot } from '@/data/hotspots'
import { useStore, selectCanExplore, type Mode } from './useStore'
import { scrollToId } from '@/lib/scroll'
import { transient } from './transient'
import { lobbyBounds } from '@/data/waypoints'
import { getRoom, homeStatus, levelLabel, residences, roomAt, toLocal, toWorld, type HomeId } from '@/data/residences'
import type { Vector3 } from 'three'

/** Resolve once the FSM reaches a resting mode matching `want`. */
function whenMode(want: (m: Mode) => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (want(useStore.getState().mode)) return resolve()
    const unsub = useStore.subscribe((s) => {
      if (want(s.mode)) {
        unsub()
        resolve()
      }
    })
  })
}

const isRest = (m: Mode) => m !== 'TRANSITIONING'

/** Navigate to a page section from anywhere: leaves explore first if needed. */
export async function goToSection(id: string) {
  await whenMode(isRest)
  const s = useStore.getState()
  s.closeSheet()
  if (s.mode !== 'SCROLL_INTRO') {
    s.exitExplore()
    await whenMode((m) => m === 'SCROLL_INTRO')
  }
  // Let Lenis unlock before scrolling.
  requestAnimationFrame(() => {
    scrollToId(id)
    history.replaceState(null, '', id === 'home' ? location.pathname + location.search : `#${id}`)
  })
}

/** Open a project/partners hotspot: camera flight on desktop, bottom sheet otherwise. */
export function openHotspot(id: string) {
  const s = useStore.getState()
  if (!selectCanExplore(s)) {
    s.openSheet(id)
    return
  }
  s.inspect(id)
}

/** Ask about the home being viewed: project selected, home named in the message. */
export function enquireAboutHome(level: number, home: HomeId) {
  const note = `I would like to know more about ${levelLabel(level)}, Home ${home} (${residences.type.toLowerCase()}, ${residences.area}, ${homeStatus(level, home).toLowerCase()}).`
  useStore.getState().setEnquiryInterest(residences.projectId, note)
  void goToSection('contact')
}

/** Header button: ask about whatever the visitor is looking at. */
export function enquireHere() {
  const s = useStore.getState()
  if (s.level !== null) return enquireAboutHome(s.level, s.home)
  const project = s.activeId ? getHotspot(s.activeId)?.refId : undefined
  if (project && getProject(project)) return enquireAbout(project)
  void goToSection('contact')
}

/** Click on an apartment floor: stroll there, staying clear of the walls. */
export function walkTo(point: Vector3) {
  const s = useStore.getState()
  const cam = transient.camera
  const look = transient.target
  if (!cam || !look || s.mode !== 'ROOM' || s.level === null) return
  const [lx, lz] = toLocal(s.home, point.x, point.z)
  const room = roomAt(lx, lz)
  const [x0, z0, x1, z1] = getRoom(room.id)!.bounds
  // The passage to the bedrooms belongs to the hall but lies outside its main rectangle.
  const passage = room.id === 'hall' && lz > 6
  const x = passage ? clamp(lx, -0.7, 0.7) : clamp(lx, x0, x1)
  const z = passage ? clamp(lz, 6, 8.2) : clamp(lz, z0, z1)
  const to = toWorld(s.level, s.home, [x, 1.6, z])
  const dx = to[0] - cam.position.x
  const dz = to[2] - cam.position.z
  const len = Math.hypot(dx, dz)
  if (len < 0.25) return
  // Keep facing the way the visitor is already looking.
  const fx = look.x - cam.position.x
  const fz = look.z - cam.position.z
  const fl = Math.hypot(fx, fz) || 1
  s.focus({ position: to, target: [to[0] + (fx / fl) * 4, to[1] - 0.25, to[2] + (fz / fl) * 4], fov: cam.fov, look: 'first-person', via: [] }, true)
  s.setRoom(room.id)
}

/** Panel CTA: pre-select the interest and go to the contact form. */
export function enquireAbout(projectId: string | null) {
  useStore.getState().setEnquiryInterest(projectId)
  void goToSection('contact')
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/**
 * Free navigation. Outside: fly to frame the clicked point from the current heading
 * (closer for buildings, wider for open ground). Inside the lobby: walk to the clicked spot.
 */
export function focusOn(point: Vector3, walkable: boolean) {
  const s = useStore.getState()
  const cam = transient.camera
  if (!cam || (s.mode !== 'EXPLORE' && s.mode !== 'INSPECT')) return

  if (walkable && transient.firstPerson) {
    const { half, coreHalf, eye } = lobbyBounds
    let x = clamp(point.x, -half, half)
    let z = clamp(point.z, -half, half)
    if (Math.abs(x) < coreHalf && Math.abs(z) < coreHalf) {
      // Never walk into the lift core: step to its nearest face.
      if (Math.abs(x) > Math.abs(z)) x = Math.sign(x || 1) * coreHalf
      else z = Math.sign(z || 1) * coreHalf
    }
    const t = transient.target
    const dx = t ? t.x - cam.position.x : -1
    const dz = t ? t.z - cam.position.z : -1
    const len = Math.hypot(dx, dz) || 1
    s.focus({ position: [x, eye, z], target: [x + (dx / len) * 6, eye, z + (dz / len) * 6], fov: cam.fov, look: 'first-person' }, true)
    return
  }

  const building = point.y > 2.5
  const yaw = Math.atan2(cam.position.x - point.x, cam.position.z - point.z)
  // Frame a building from above its neighbours' roofs; open ground gets a wider street-level view.
  const r = building ? Math.max(120, point.y * 1.4) : 140
  const pitch = building ? 0.5 : 0.55
  const ty = building ? point.y * 0.6 : 0
  s.focus({
    position: [point.x + r * Math.cos(pitch) * Math.sin(yaw), ty + r * Math.sin(pitch), point.z + r * Math.cos(pitch) * Math.cos(yaw)],
    target: [point.x, ty, point.z],
    fov: 40,
  })
}
