import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { AgXToneMapping, NoToneMapping } from 'three'
import { hotspots } from '@/data/hotspots'
import { residences } from '@/data/residences'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { focusOn } from '@/state/transitions'
import { isDebug } from '@/lib/device'
import { EXPOSURE } from './materials/grade'
import { drawOnce, nextFrame, prepareShaders } from './warmUp'
import CameraRig from './CameraRig'
import Lighting from './Lighting'
import Sky from './Sky'
import Landscape from './worlds/Landscape'
import City from './worlds/City'
import Mountains from './worlds/Mountains'
import Clouds from './worlds/Clouds'
import Birds from './worlds/Birds'
import Outskirts from './worlds/Outskirts'
import Lawn from './worlds/Lawn'
import Campus from './worlds/Campus'
import Hotspot from './hotspots/Hotspot'

const DebugOrbit = lazy(() => import('@/debug/DebugOrbit'))
const Effects = lazy(() => import('./Effects'))

export interface Quality {
  shadows: boolean
  /** Desktop finishing pass; `light` leaves out ambient occlusion. */
  post: 'full' | 'light' | false
  shadowMapSize: number
  terrainSegments: number
  trees: number
  cars: number
  streetTrees: boolean
  explore: boolean
}

/** Behind the loading screen: prepares the whole scene, so nothing has to be built during the visit. */
function ReadySignal({ direct }: { direct: boolean }) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  // Dev-only handle for profiling from the console.
  if (import.meta.env.DEV) (window as unknown as { __vg: unknown }).__vg = { gl, scene }
  // Mounted last inside the scene Suspense: runs once models have loaded. Nothing is drawn before the
  // shaders are there, or the page would wait for each of them in turn.
  useLayoutEffect(() => {
    scene.visible = false
    return () => void (scene.visible = true)
  }, [scene])
  // After the sky has set its reflections (Sky.tsx), which the shaders depend on.
  useEffect(() => {
    let alive = true
    const run = async () => {
      scene.visible = true
      const compiled = prepareShaders(gl, scene, camera, null, direct).catch((e) => console.warn('[warm-up]', e))
      scene.visible = false
      await compiled
      scene.visible = true
      if (!alive) return
      if (!direct) drawOnce(gl, scene, camera)
      transient.shadowsDirty = true
      await nextFrame()
      await nextFrame()
      if (alive) useStore.getState().setSceneReady()
    }
    void run()
    return () => void (alive = false)
  }, [gl, scene, camera, direct])
  return null
}

const isWalkable = (o: { userData: Record<string, unknown>; parent: unknown } | null): boolean => {
  let n = o as { userData: Record<string, unknown>; parent: unknown } | null
  while (n) {
    if (n.userData.walkable) return true
    n = n.parent as typeof n
  }
  return false
}

/** Click anywhere on the world while exploring: fly there (or walk, inside the lobby). Drags are ignored. */
function onWorldClick(e: ThreeEvent<MouseEvent>) {
  const { mode, activeId, pickerOpen } = useStore.getState()
  if (mode !== 'EXPLORE' && mode !== 'INSPECT') return
  if (e.delta > 6) return
  // Vista One's balconies reach past the floor picker's target: let the click through to it.
  if (activeId === residences.projectId && (pickerOpen || e.intersections.some((i) => i.object.userData.levelPicker))) return
  e.stopPropagation()
  focusOn(e.point, isWalkable(e.object as never))
}

/** Tone mapping lives in the effects pass when it runs, otherwise in the renderer. */
function ToneMappingSwitch({ post }: { post: boolean }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.toneMapping = post ? NoToneMapping : AgXToneMapping
    gl.toneMappingExposure = EXPOSURE * (useStore.getState().time === 'night' ? 1.25 : 1)
  }, [gl, post])
  return null
}

export default function Experience({ quality }: { quality: Quality }) {
  const debug = isDebug()
  return (
    <>
      <CameraRig />
      <ToneMappingSwitch post={quality.post !== false} />
      <Lighting shadows={quality.shadows} shadowMapSize={quality.shadowMapSize} />
      <Suspense fallback={null}>
        <Sky />
        <Mountains />
        <Clouds />
        <Birds />
        <group onClick={onWorldClick}>
          <Landscape segments={quality.terrainSegments} trees={quality.trees} shadows={quality.shadows} />
          <Outskirts houses={quality.streetTrees ? 520 : 200} shadows={quality.shadows} />
          <City quality={{ cars: quality.cars, streetTrees: quality.streetTrees, shadows: quality.shadows }} />
          {quality.streetTrees && <Lawn shadows={quality.shadows} />}
          <Campus shadows={quality.shadows} />
        </group>
        {/* In here, so the scene is never drawn (and its shaders never built) without it. */}
        {quality.post && <Effects light={quality.post === 'light'} />}
        <ReadySignal direct={!quality.post} />
      </Suspense>
      {quality.explore && hotspots.map((h) => <Hotspot key={h.id} data={h} />)}
      {debug && (
        <Suspense fallback={null}>
          <DebugOrbit />
        </Suspense>
      )}
    </>
  )
}
