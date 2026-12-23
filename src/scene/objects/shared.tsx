import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { palette } from '../palette'
import { withLitRooms } from '../materials/litRooms'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { onNight } from '../timeOfDay'

/** Shared, module-level materials so all placeholders batch nicely. */
export const materials = {
  concrete: withSurfaceDetail(new MeshStandardMaterial({ color: palette.concrete, roughness: 0.88 }), 'concrete'),
  concreteWarm: withSurfaceDetail(new MeshStandardMaterial({ color: palette.concreteWarm, roughness: 0.85 }), 'concrete'),
  glass: withLitRooms(new MeshStandardMaterial({ color: '#9fb6c0', roughness: 0.045, metalness: 0.92 }), { bay: 4.2, storey: 3.2, lit: 0.5 }),
  glassDeep: withLitRooms(new MeshStandardMaterial({ color: '#8ea6b2', roughness: 0.045, metalness: 0.92 }), { bay: 4, storey: 4, lit: 0.55, depth: 7 }),
  frame: new MeshStandardMaterial({ color: palette.frame, roughness: 0.7 }),
  planting: withSurfaceDetail(new MeshStandardMaterial({ color: palette.sage, roughness: 0.95 }), 'grass'),
  brass: new MeshStandardMaterial({ color: palette.brass, roughness: 0.18, metalness: 0.95 }),
  plaza: withSurfaceDetail(new MeshStandardMaterial({ color: palette.plaza, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), 'paving'),
  road: new MeshStandardMaterial({ color: palette.road, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
  water: new MeshStandardMaterial({ color: '#7f999d', roughness: 0.03, metalness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, emissive: '#1c8f8c' }),
  solar: new MeshStandardMaterial({ color: '#3a506e', roughness: 0.08, metalness: 0.7 }),
  /** Glazing of rooms nobody lives in yet. */
  glassEmpty: new MeshStandardMaterial({ color: '#94a9b2', roughness: 0.06, metalness: 0.9 }),
  cabin: new MeshStandardMaterial({ color: '#2f6f68', roughness: 0.6, metalness: 0.2 }),
  timber: new MeshStandardMaterial({ color: '#a47c52', roughness: 0.8 }),
}
// Pools are lit from below after dark.
onNight((n) => (materials.water.emissiveIntensity = n * 0.24))

export const unitBox = new BoxGeometry(1, 1, 1)

/** [x, y, z, sx, sy, sz] — y is the box centre. */
export type BoxSpec = readonly [number, number, number, number, number, number]

/** Many boxes, one draw call. */
export function Boxes({ specs, material, shadows }: { specs: readonly BoxSpec[]; material: MeshStandardMaterial; shadows: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    specs.forEach(([x, y, z, sx, sy, sz], i) => {
      d.position.set(x, y, z)
      d.scale.set(sx, sy, sz)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
    m.computeBoundingBox()
  }, [specs])
  return <instancedMesh ref={ref} args={[unitBox, material, specs.length]} castShadow={shadows} receiveShadow={shadows} />
}

/** A single box from a base height (y0) rather than its centre. */
export function Block({
  size,
  at = [0, 0, 0],
  material,
  shadows,
}: {
  size: readonly [number, number, number]
  at?: readonly [number, number, number]
  material: MeshStandardMaterial
  shadows: boolean
}) {
  return (
    <mesh
      geometry={unitBox}
      material={material}
      position={[at[0], at[1] + size[1] / 2, at[2]]}
      scale={size as [number, number, number]}
      castShadow={shadows}
      receiveShadow={shadows}
    />
  )
}

export const useSpecs = (build: () => BoxSpec[], deps: unknown[] = []) =>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(build, deps)
