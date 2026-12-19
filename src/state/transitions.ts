import { useStore, selectCanExplore, type Mode } from './useStore'
import { scrollToId } from '@/lib/scroll'
import { transient } from './transient'
import { lobbyBounds } from '@/data/waypoints'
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
  requestAnimationFrame(() => scrollToId(id))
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
