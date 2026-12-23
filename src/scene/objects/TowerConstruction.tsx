import { Component, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AnimationMixer, Color, Group, LoopOnce, MathUtils, Mesh, Plane, Vector3, type MeshStandardMaterial, type BufferGeometry, type Material, type Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { dracoPath } from '@/data/models'
import { constructionEnd } from '@/data/waypoints'
import { levelBase, residences } from '@/data/residences'
import { useStore } from '@/state/useStore'
import { withLitRooms } from '../materials/litRooms'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { transient } from '@/state/transient'
import { createFacade } from './towerFacade'
import { createCraneMast, createCraneTop } from './crane'

/** Scroll progress → construction progress (0 = empty site, 1 = finished tower). */
export const constructionAt = (p: number) => MathUtils.clamp(p / constructionEnd, 0, 1)

/** Where the crane stands, tower-local x and z. */
const CRANE = [43, 8] as const
/** When the work is done the crane swings clear and climbs down its own mast (construction progress from, to). */
const CRANE_DOWN = [0.9, 0.992] as const
/** Share of the Blender clip's drop that is kept: pieces settle from just above their floor instead of hovering in mid-air. */
const DROP = 0.1

/** Metres the floors above rise while they fade out. */
const LIFT_HEIGHT = 46

/** Finishes of the completed tower: homes and offices glow behind the glass, painted bands get real texture. */
function finish(m: MeshStandardMaterial) {
  if (m.name.startsWith('VGB_Glass')) {
    m.color.set('#a9c4d0')
    m.metalness = 0.92
    m.roughness = 0.035
    withLitRooms(m, { bay: 3.145, storey: residences.storey, shift: 12.58, lit: 0.5, depth: 5.5 })
  } else if (m.name === 'VGB_Paint' || m.name === 'VGB_Concrete') withSurfaceDetail(m, 'concrete')
  return m
}

/** A piece is "placed" once neither it nor its animated parent node is scaled to zero. */
function isPlaced(o: Object3D, root: Object3D) {
  for (let n: Object3D | null = o; n && n !== root; n = n.parent) {
    if (n.scale.x * n.scale.y * n.scale.z < 1e-6) return false
  }
  return true
}

/**
 * Vista One, built floor by floor. The Blender timeline (rebar → concrete drops in →
 * block walls close in → paint rises → glass slides down, crane climbing alongside)
 * is one glTF clip; the scroll scrubs it with mixer.setTime — no playback, no setState.
 */
function Construction({ url, shadows }: { url: string; shadows: boolean }) {
  const { scene, animations } = useGLTF(url, dracoPath)
  const mixer = useMemo(() => new AnimationMixer(scene), [scene])
  const duration = useMemo(() => {
    const clip = animations[0]
    if (!clip) return 0
    const action = mixer.clipAction(clip)
    action.setLoop(LoopOnce, 1)
    action.clampWhenFinished = true
    action.play()
    return clip.duration
  }, [animations, mixer])
  const last = useRef(-1)
  const gl = useThree((s) => s.gl)
  /** The Blender crane is solid boxes: same nodes and movement, latticed steel instead. */
  const crane = useMemo(() => {
    const mast = scene.getObjectByName('Crane_Mast')
    const top = scene.getObjectByName('Crane_Top')
    if (!(mast instanceof Mesh) || !(top instanceof Mesh)) return null
    const cut = new Plane(new Vector3(0, -1, 0), 0)
    top.geometry = createCraneTop()
    mast.geometry = createCraneMast(196)
    const paint = (top.material as MeshStandardMaterial).clone()
    paint.color.set('#d99a2b')
    paint.roughness = 0.5
    top.material = paint
    // The mast is full height and cut at the turntable, so its lattice never stretches as it climbs.
    const cutPaint = paint.clone()
    cutPaint.clippingPlanes = [cut]
    cutPaint.clipShadows = true
    mast.material = cutPaint
    // How high the crane stands over time, read straight from the Blender clip.
    const track = animations[0]?.tracks.find((k) => k.name === 'Crane_Mast.scale')
    const curve = track && (track as unknown as { createInterpolant(out: Float32Array): { evaluate(t: number): ArrayLike<number> } }).createInterpolant(new Float32Array(3))
    const base = scene.getObjectByName('Crane_Base')
    // A little further out than in Blender, clear of the balconies.
    for (const o of [mast, base]) if (o) o.position.x = CRANE[0]
    const height = (t: number) => (curve ? curve.evaluate(Math.min(t, CRANE_DOWN[0]) * duration)[1]! : 0)
    return { mast, top, base, cut, height }
  }, [scene, animations, duration])
  const meshes = useMemo(() => {
    const out: Mesh[] = []
    scene.traverse((o) => {
      if (o instanceof Mesh) out.push(o)
    })
    return out
  }, [scene])

  /** Where each falling piece ends up, and the height last written to it (the mixer only writes on change). */
  const falling = useMemo(() => {
    if (!duration) return []
    mixer.setTime(duration - 1e-3)
    const crew = [crane?.mast, crane?.top, crane?.base]
    return meshes.filter((o) => !crew.includes(o)).map((o) => ({ o, rest: o.position.y, written: NaN }))
  }, [meshes, mixer, duration, crane])

  useLayoutEffect(() => {
    for (const o of meshes) {
      o.castShadow = shadows
      o.receiveShadow = shadows
      // Materials come from Blender as authored (PBR); reflections come from the scene's sky environment.
    }
  }, [meshes, shadows])

  /**
   * The finished tower, baked into one mesh per material (~9 draw calls instead of 216).
   * Shown whenever construction is complete; the animated pieces are only drawn while building.
   */
  const finished = useMemo(() => {
    if (!duration) return null
    mixer.setTime(duration - 1e-3)
    scene.updateMatrixWorld(true)
    const byMaterial = new Map<Material, BufferGeometry[]>()
    for (const o of meshes) {
      if (!isPlaced(o, scene)) continue
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld)
      const list = byMaterial.get(o.material as Material) ?? []
      list.push(g)
      byMaterial.set(o.material as Material, list)
    }
    // Drawn as two copies so the tower can open at any storey: `below` stays, `above` lifts away.
    const planes = {
      below: new Plane(new Vector3(0, -1, 0), 1e6),
      above: new Plane(new Vector3(0, 1, 0), 0),
      /** The facade climbs the finished frame near the end of the construction scroll. */
      wrap: new Plane(new Vector3(0, -1, 0), 1e6),
    }
    const group = new Group()
    const above = new Group()
    above.visible = false
    group.add(above)
    const skins: Array<{ base: Color; below: MeshStandardMaterial; above: MeshStandardMaterial; opacity: number }> = []
    const facade = new Group()
    for (const [material, geos] of byMaterial) {
      const merged = mergeGeometries(geos, false)
      geos.forEach((g) => g.dispose())
      if (!merged) return null // incompatible attributes: keep the animated version
      const below = finish((material as MeshStandardMaterial).clone())
      const skin = { base: below.color.clone(), below, above: finish((material as MeshStandardMaterial).clone()), opacity: 1 }
      // Always clipped / always blended, so opening a storey never waits for new shaders.
      skin.below.clippingPlanes = [planes.below]
      skin.above.clippingPlanes = [planes.above]
      skin.above.transparent = true
      skins.push(skin)
      const m = new Mesh(merged, skin.below)
      m.castShadow = shadows
      m.receiveShadow = shadows
      group.add(m)
      above.add(new Mesh(merged, skin.above))
    }
    for (const part of createFacade()) {
      const below = part.material()
      const over = part.material()
      below.clippingPlanes = [planes.below, planes.wrap]
      over.clippingPlanes = [planes.above]
      over.transparent = true
      skins.push({ base: below.color.clone(), below, above: over, opacity: below.opacity })
      const m = new Mesh(part.geometry, below)
      m.castShadow = shadows && part.shadow
      m.receiveShadow = shadows
      facade.add(m)
      above.add(new Mesh(part.geometry, over))
    }
    last.current = -1
    return { group, above, facade, skins, planes }
  }, [duration, mixer, scene, meshes, shadows])

  const open = useRef({ level: null as number | null, dim: 0 })
  useLayoutEffect(() => {
    gl.localClippingEnabled = true
  }, [gl])

  /** Opens the tower at the chosen storey and dims it while a floor is being picked. */
  const updateOpening = (dt: number) => {
    if (!finished) return
    const s = useStore.getState()
    const o = open.current
    const next = s.flight?.next ?? s.mode
    const inside = s.level !== null && transient.interiorReady && (next === 'FLOOR' || next === 'ROOM')
    transient.lift = s.level === null ? 0 : MathUtils.damp(transient.lift, inside ? 1 : 0, inside ? 2.6 : 3.4, dt)
    const { above, skins, planes } = finished
    const level = transient.interiorReady ? s.level : null
    if (level !== o.level) {
      o.level = level
      transient.shadowsDirty = true
      if (level === null) planes.below.constant = 1e6
    }
    if (level !== null) {
      const rise = MathUtils.smoothstep(transient.lift, 0, 1) * LIFT_HEIGHT
      const base = levelBase(level)
      planes.below.constant = base + 0.002
      planes.above.constant = -(base + residences.storey - 0.002 + rise)
      above.position.y = rise
      const opacity = 1 - MathUtils.smoothstep(transient.lift, 0.35, 0.85)
      above.visible = opacity > 0.01
      for (const k of skins) k.above.opacity = opacity * k.opacity
    } else above.visible = false

    const dimGoal = s.mode === 'INSPECT' && s.hoveredLevel !== null && s.level === null ? 1 : 0
    if (Math.abs(o.dim - dimGoal) > 0.002) {
      o.dim = MathUtils.damp(o.dim, dimGoal, 9, dt)
      for (const k of skins) k.below.color.copy(k.base).multiplyScalar(1 - o.dim * 0.5)
    }
  }

  useFrame((_, delta) => {
    if (!duration) return
    updateOpening(Math.min(delta, 0.1))
    const s = useStore.getState()
    const t = s.mode === 'SCROLL_INTRO' ? constructionAt(transient.smoothProgress) : 1
    if (Math.abs(t - last.current) < 1e-5) return
    last.current = t
    transient.shadowsDirty = true
    const done = t >= 0.999 && !!finished
    scene.visible = !done
    if (finished) {
      finished.group.visible = done
      finished.facade.visible = t > 0.56
      finished.planes.wrap.constant = done ? 1e6 : MathUtils.lerp(4, 192, MathUtils.smoothstep(t, 0.56, 0.99))
    }
    if (done) return
    mixer.setTime(Math.min(duration - 1e-3, t * duration))
    for (const f of falling) {
      if (f.o.position.y === f.written) continue
      f.o.position.y = f.rest + (f.o.position.y - f.rest) * DROP
      f.written = f.o.position.y
    }
    if (crane) {
      // Mast and jib always move together: the jib rests on the cut end of the mast at every moment.
      const leave = MathUtils.smoothstep(t, CRANE_DOWN[0], CRANE_DOWN[1])
      const swing = MathUtils.smoothstep(t, CRANE_DOWN[0] - 0.05, CRANE_DOWN[0] + 0.015)
      const height = crane.height(t) * (1 - leave) - 12 * leave
      crane.mast.position.set(CRANE[0], 0, CRANE[1])
      crane.mast.scale.set(1, 1, 1)
      crane.cut.constant = height
      crane.top.position.set(CRANE[0], height, CRANE[1])
      crane.top.scale.setScalar(height > -10 && t > 0.02 ? 1 : 0)
      crane.top.rotation.set(0, MathUtils.lerp(Math.sin(t * 21) * 0.45, Math.PI / 2, swing), 0)
      crane.base?.position.setX(CRANE[0])
      crane.base?.scale.setScalar(1)
    }
    // Pieces not yet placed (scaled to zero) cost a draw call each: skip them.
    for (const o of meshes) o.visible = isPlaced(o, scene) && !(o === crane?.mast && crane.cut.constant < 0.01)
  })

  return (
    <>
      <primitive object={scene} />
      {finished && <primitive object={finished.group} />}
      {finished && <primitive object={finished.facade} />}
    </>
  )
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[tower] construction model failed, using placeholder:', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Suspends until loaded (the page Loader covers it); falls back to the procedural tower on error. */
export default function TowerConstruction({ url, shadows, fallback }: { url: string | null; shadows: boolean; fallback: ReactNode }) {
  if (!url) return <>{fallback}</>
  return (
    <Fallback fallback={fallback}>
      <Construction url={url} shadows={shadows} />
    </Fallback>
  )
}
