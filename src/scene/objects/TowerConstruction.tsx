import { Component, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AnimationMixer, Group, LoopOnce, MathUtils, Mesh, type BufferGeometry, type Material, type Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { dracoPath } from '@/data/models'
import { constructionEnd } from '@/data/waypoints'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'

/** Scroll progress → construction progress (0 = empty site, 1 = finished tower). */
export const constructionAt = (p: number) => MathUtils.clamp(p / constructionEnd, 0, 1)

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
  const meshes = useMemo(() => {
    const out: Mesh[] = []
    scene.traverse((o) => {
      if (o instanceof Mesh) out.push(o)
    })
    return out
  }, [scene])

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
    const group = new Group()
    for (const [material, geos] of byMaterial) {
      const merged = mergeGeometries(geos, false)
      geos.forEach((g) => g.dispose())
      if (!merged) return null // incompatible attributes: keep the animated version
      const m = new Mesh(merged, material)
      m.castShadow = shadows
      m.receiveShadow = shadows
      group.add(m)
    }
    last.current = -1
    return group
  }, [duration, mixer, scene, meshes, shadows])

  useFrame(() => {
    if (!duration) return
    const s = useStore.getState()
    const t = s.mode === 'SCROLL_INTRO' ? constructionAt(transient.smoothProgress) : 1
    if (Math.abs(t - last.current) < 1e-5) return
    last.current = t
    transient.shadowsDirty = true
    const done = t >= 0.999 && !!finished
    scene.visible = !done
    if (finished) finished.visible = done
    if (done) return
    mixer.setTime(Math.min(duration - 1e-3, t * duration))
    // Pieces not yet placed (scaled to zero) cost a draw call each: skip them.
    for (const o of meshes) o.visible = isPlaced(o, scene)
  })

  return (
    <>
      <primitive object={scene} />
      {finished && <primitive object={finished} />}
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
