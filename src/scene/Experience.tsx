import { lazy, Suspense, useEffect } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { hotspots } from '@/data/hotspots'
import { useStore } from '@/state/useStore'
import { focusOn } from '@/state/transitions'
import { isDebug } from '@/lib/device'
import CameraRig from './CameraRig'
import Lighting from './Lighting'
import Sky from './Sky'
import Landscape from './worlds/Landscape'
import City from './worlds/City'
import Campus from './worlds/Campus'
import Hotspot from './hotspots/Hotspot'

const DebugOrbit = lazy(() => import('@/debug/DebugOrbit'))

export interface Quality {
  shadows: boolean
  terrainSegments: number
  trees: number
  cars: number
  streetTrees: boolean
  explore: boolean
}

function ReadySignal() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  // Dev-only handle for profiling from the console.
  if (import.meta.env.DEV) (window as unknown as { __vg: unknown }).__vg = { gl, scene }
  useEffect(() => {
    // Mounted inside the scene Suspense: runs once models have loaded and the first frames drew.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => useStore.getState().setSceneReady())
    })
    return () => cancelAnimationFrame(id)
  }, [gl])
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
  const mode = useStore.getState().mode
  if (mode !== 'EXPLORE' && mode !== 'INSPECT') return
  if (e.delta > 6) return
  e.stopPropagation()
  focusOn(e.point, isWalkable(e.object as never))
}

export default function Experience({ quality }: { quality: Quality }) {
  const debug = isDebug()
  return (
    <>
      <CameraRig />
      <Lighting shadows={quality.shadows} />
      <Sky />
      <Suspense fallback={null}>
        <group onClick={onWorldClick}>
          <Landscape segments={quality.terrainSegments} trees={quality.trees} shadows={quality.shadows} />
          <City quality={{ cars: quality.cars, streetTrees: quality.streetTrees, shadows: quality.shadows }} />
          <Campus shadows={quality.shadows} />
        </group>
        <ReadySignal />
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
