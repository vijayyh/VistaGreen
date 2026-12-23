import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { gsap } from 'gsap'
import { useStore, type Flight } from '@/state/useStore'
import { transient } from '@/state/transient'
import { flight as flightCfg, exploreParallax, orbit as orbitCfg } from '@/data/paths'
import { sampleIntro } from './introPath'

interface ActiveFlight {
  curve: CatmullRomCurve3
  fromTarget: Vector3
  toTarget: Vector3
  fromFov: number
  toFov: number
  progress: { t: number }
  tween: gsap.core.Tween
  /** Look along the route in the middle of the flight (walking through doors). */
  follow: boolean
}

/** Look-around state once the camera rests in EXPLORE / INSPECT. */
interface Orbit {
  firstPerson: boolean
  yaw: number
  pitch: number
  radius: number
  yawGoal: number
  pitchGoal: number
  radiusGoal: number
}

const tmpPos = new Vector3()
const tmpTarget = new Vector3()
const right = new Vector3()
const up = new Vector3()
const offset = new Vector3()
const dir = new Vector3()

/** Portrait screens get a wider lens so the framing survives narrow aspect ratios. */
const fovForAspect = (fov: number, aspect: number) => (aspect < 1 ? fov * MathUtils.lerp(1.45, 1, aspect) : fov)

/**
 * The ONLY thing that moves the camera.
 * - SCROLL_INTRO: follows the intro spline at damped scroll progress.
 * - TRANSITIONING: plays a curved flight (GSAP tween drives `t`; completion is reported from the tween, not useFrame).
 * - EXPLORE / INSPECT: free look — drag orbits the target (or turns the head indoors), wheel zooms.
 */
export default function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const dom = useThree((s) => s.gl.domElement)
  const basePos = useRef(new Vector3())
  const target = useRef(new Vector3())
  const baseFov = useRef(40)
  const parallax = useRef({ x: 0, y: 0 })
  const viewShift = useRef(0)
  const still = useRef(0)
  const calm = useRef(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const active = useRef<ActiveFlight | null>(null)
  const orbit = useRef<Orbit>({ firstPerson: false, yaw: 0, pitch: 0.5, radius: 100, yawGoal: 0, pitchGoal: 0.5, radiusGoal: 100 })

  /** Derive orbit / look angles from a resting pose. */
  const settle = (firstPerson: boolean) => {
    const o = orbit.current
    o.firstPerson = firstPerson
    transient.firstPerson = firstPerson
    if (firstPerson) {
      dir.subVectors(target.current, basePos.current)
      o.radius = o.radiusGoal = dir.length()
      dir.normalize()
      o.yaw = o.yawGoal = Math.atan2(dir.x, dir.z)
      o.pitch = o.pitchGoal = Math.asin(MathUtils.clamp(dir.y, -1, 1))
    } else {
      offset.subVectors(basePos.current, target.current)
      o.radius = o.radiusGoal = offset.length()
      o.yaw = o.yawGoal = Math.atan2(offset.x, offset.z)
      o.pitch = o.pitchGoal = Math.asin(MathUtils.clamp(offset.y / Math.max(o.radius, 1e-3), -1, 1)) - orbitCfg.climb * MathUtils.smoothstep(o.radius, orbitCfg.climbFrom, orbitCfg.maxRadius)
    }
  }

  // Initial pose from the intro.
  useEffect(() => {
    baseFov.current = sampleIntro(transient.introProgress, basePos.current, target.current)
    transient.smoothProgress = transient.introProgress
    camera.position.copy(basePos.current)
    camera.lookAt(target.current)
    transient.camera = camera
    transient.target = target.current
    return () => {
      transient.camera = null
      transient.target = null
    }
  }, [camera])

  // Drag to look around, wheel to zoom — only while resting in explore.
  useEffect(() => {
    const resting = () => {
      const m = useStore.getState().mode
      return m !== 'SCROLL_INTRO' && m !== 'TRANSITIONING' && !active.current
    }
    let dragging = false
    let lastX = 0
    let lastY = 0
    const down = (e: PointerEvent) => {
      if (!resting()) return
      dragging = true
      still.current = 0
      lastX = e.clientX
      lastY = e.clientY
    }
    const move = (e: PointerEvent) => {
      if (!dragging || !resting()) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      still.current = 0
      const o = orbit.current
      if (o.firstPerson) {
        o.yawGoal += dx * orbitCfg.lookSpeed
        o.pitchGoal = MathUtils.clamp(o.pitchGoal + dy * orbitCfg.lookSpeed, -0.7, 0.7)
      } else {
        o.yawGoal -= dx * orbitCfg.dragSpeed
        o.pitchGoal = MathUtils.clamp(o.pitchGoal + dy * orbitCfg.dragSpeed, orbitCfg.minPitch, orbitCfg.maxPitch)
      }
      dom.style.cursor = 'grabbing'
    }
    const up = () => {
      dragging = false
      dom.style.cursor = ''
    }
    const wheel = (e: WheelEvent) => {
      if (!resting()) return
      e.preventDefault()
      still.current = 0
      const o = orbit.current
      if (o.firstPerson) return
      o.radiusGoal = MathUtils.clamp(o.radiusGoal * Math.exp(e.deltaY * 0.0012), useStore.getState().mode === 'FLOOR' ? 11 : orbitCfg.minRadius, useStore.getState().mode === 'FLOOR' ? 60 : orbitCfg.maxRadius)
    }
    dom.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    dom.addEventListener('wheel', wheel, { passive: false })
    return () => {
      dom.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      dom.removeEventListener('wheel', wheel)
    }
  }, [dom])

  // Start a flight whenever the store requests one.
  useEffect(() => {
    const start = (f: Flight, soar = false) => {
      active.current?.tween.kill()
      const toPos = new Vector3()
      const toTarget = new Vector3()
      let toFov: number
      const firstPerson = f.to !== 'intro' && f.to.look === 'first-person'
      if (f.to === 'intro') {
        toFov = sampleIntro(transient.introProgress, toPos, toTarget)
        transient.smoothProgress = transient.introProgress
      } else {
        toPos.set(...f.to.position)
        toTarget.set(...f.to.target)
        toFov = f.to.fov
      }
      const from = camera.position.clone()
      basePos.current.copy(from)
      const dist = from.distanceTo(toPos)
      const horizontal = Math.hypot(toPos.x - from.x, toPos.z - from.z)
      const indoorHop = firstPerson && transient.firstPerson
      const mid = from.clone().lerp(toPos, 0.5)
      if (!indoorHop) mid.y = Math.max(from.y, toPos.y, mid.y + Math.max(flightCfg.minLift, horizontal * flightCfg.liftRatio))
      if (soar) mid.set(from.x * 0.4 + toPos.x * 0.6, flightCfg.soar, from.z * 0.4 + toPos.z * 0.6)
      // Entering a building: arrive level through the door rather than dropping through the roof.
      const via = f.to !== 'intro' ? f.to.via : undefined
      const points = via
        ? [from, ...via.map((v) => new Vector3(...v)), toPos]
        : firstPerson && !indoorHop ? [from, mid, toPos.clone().add(new Vector3(18, 2, 30)), toPos] : [from, mid, toPos]
      const curve = new CatmullRomCurve3(points, false, 'centripetal')
      const walking = !!via && indoorHop
      const duration = walking
        ? MathUtils.clamp(curve.getLength() / 3.2, 0.7, 4.5)
        : soar ? flightCfg.soarDuration : via ? 2.6 : indoorHop ? 0.9 : MathUtils.clamp(dist / flightCfg.speed, flightCfg.minDuration, flightCfg.maxDuration)
      const progress = { t: 0 }
      transient.firstPerson = false
      const tween = gsap.to(progress, {
        t: 1,
        duration,
        ease: walking ? 'sine.inOut' : 'power2.inOut',
        onComplete: () => {
          basePos.current.copy(toPos)
          target.current.copy(toTarget)
          baseFov.current = toFov
          active.current = null
          still.current = 0
          settle(firstPerson)
          useStore.getState().completeFlight(f.id)
        },
      })
      active.current = {
        curve,
        fromTarget: target.current.clone(),
        toTarget,
        fromFov: baseFov.current,
        toFov,
        progress,
        tween,
        follow: walking && via!.length > 0,
      }
    }
    const unsub = useStore.subscribe((s, prev) => {
      if (s.flight && s.flight !== prev.flight) start(s.flight, prev.mode === 'SCROLL_INTRO' && s.flight.next === 'EXPLORE' && !calm.current)
    })
    // A flight requested before this rig mounted (or interrupted by a remount) must still land.
    const pending = useStore.getState().flight
    if (pending) start(pending)
    return () => {
      unsub()
      active.current?.tween.kill()
    }
  }, [camera])

  useFrame((state, delta) => {
    const s = useStore.getState()
    if (s.debugFreeCamera) return
    const dt = Math.min(delta, 0.1)
    const f = active.current
    let parallaxGoal = 0

    if (f) {
      const t = f.progress.t
      if (f.follow) f.curve.getPointAt(t, basePos.current)
      else f.curve.getPoint(t, basePos.current)
      target.current.lerpVectors(f.fromTarget, f.toTarget, t)
      if (f.follow) {
        // Turn into the route, walk it facing forwards, then settle on the room's view.
        f.curve.getPointAt(Math.min(1, t + 0.12), tmpTarget)
        dir.subVectors(tmpTarget, basePos.current)
        if (dir.lengthSq() > 1e-4) {
          tmpTarget.copy(basePos.current).addScaledVector(dir.normalize(), 4)
          tmpTarget.y -= 0.2
          const along = MathUtils.smoothstep(t, 0, 0.2) * (1 - MathUtils.smoothstep(t, 0.68, 0.96))
          tmpPos.lerpVectors(f.fromTarget, f.toTarget, MathUtils.smoothstep(t, 0.4, 0.75))
          target.current.lerpVectors(tmpPos, tmpTarget, along)
        }
      }
      baseFov.current = MathUtils.lerp(f.fromFov, f.toFov, t)
    } else if (s.mode === 'SCROLL_INTRO') {
      transient.smoothProgress = MathUtils.damp(transient.smoothProgress, transient.introProgress, 5, dt)
      baseFov.current = sampleIntro(transient.smoothProgress, tmpPos, tmpTarget)
      basePos.current.copy(tmpPos)
      target.current.copy(tmpTarget)
      parallaxGoal = 0.4
    } else {
      // Free look around the resting pose.
      const o = orbit.current
      still.current += dt
      // Not while a floor is being pointed at: the target should hold still.
      if (!o.firstPerson && !calm.current && !s.pickerOpen && s.level === null && still.current > orbitCfg.driftAfter)
        o.yawGoal += dt * orbitCfg.driftSpeed * Math.cos((still.current - orbitCfg.driftAfter) * orbitCfg.swayRate) * Math.min(1, (still.current - orbitCfg.driftAfter) / 3)
      o.yaw = MathUtils.damp(o.yaw, o.yawGoal, 6, dt)
      o.pitch = MathUtils.damp(o.pitch, o.pitchGoal, 6, dt)
      o.radius = MathUtils.damp(o.radius, o.radiusGoal, 5, dt)
      const pitch = o.firstPerson ? o.pitch : Math.min(orbitCfg.maxPitch, o.pitch + orbitCfg.climb * MathUtils.smoothstep(o.radius, orbitCfg.climbFrom, orbitCfg.maxRadius))
      const cp = Math.cos(pitch)
      if (o.firstPerson) {
        target.current.set(
          basePos.current.x + Math.sin(o.yaw) * cp * o.radius,
          basePos.current.y + Math.sin(pitch) * o.radius,
          basePos.current.z + Math.cos(o.yaw) * cp * o.radius,
        )
      } else {
        basePos.current.set(
          target.current.x + Math.sin(o.yaw) * cp * o.radius,
          Math.max(target.current.y + Math.sin(pitch) * o.radius, 3),
          target.current.z + Math.cos(o.yaw) * cp * o.radius,
        )
      }
    }

    parallax.current.x = MathUtils.damp(parallax.current.x, transient.pointer.x * parallaxGoal, 2, dt)
    parallax.current.y = MathUtils.damp(parallax.current.y, transient.pointer.y * parallaxGoal, 2, dt)

    // Indoors the lens must not clip nearby walls; outdoors a longer near plane keeps depth precise.
    const near = s.level !== null ? 0.1 : 0.5
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }

    // Parallax offset in the camera's screen plane, scaled by distance to target (intro only).
    const distance = basePos.current.distanceTo(target.current)
    camera.matrixWorld.extractBasis(right, up, offset)
    offset
      .copy(right)
      .multiplyScalar(parallax.current.x * distance * exploreParallax)
      .addScaledVector(up, parallax.current.y * distance * exploreParallax * 0.6)
    camera.position.copy(basePos.current).add(offset)
    camera.lookAt(target.current)

    // While the desktop info panel is open, shift the projection centre left so the subject stays clear of it.
    const { width: w, height: h } = state.size
    // During the intro on desktop, shift the other way so the tower sits right of the headline.
    const panelOpen = !s.isMobile && (s.mode === 'INSPECT' || s.mode === 'FLOOR' || s.flight?.next === 'INSPECT' || s.flight?.next === 'FLOOR')
    const introFrame = !s.isMobile && s.mode === 'SCROLL_INTRO' && !f
    const shiftGoal = panelOpen ? (MathUtils.clamp(w * 0.36, 280, 440) + 24) * 0.5 : introFrame ? -w * 0.17 : 0
    viewShift.current = MathUtils.damp(viewShift.current, shiftGoal, 3, dt)
    const shifted = Math.abs(viewShift.current) > 0.5
    if (shifted) camera.setViewOffset(w, h, viewShift.current, 0, w, h)
    else if (camera.view?.enabled) camera.clearViewOffset()

    const fov = fovForAspect(baseFov.current, w / Math.max(1, h))
    if (Math.abs(camera.fov - fov) > 0.01 || shifted) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  })

  return null
}
