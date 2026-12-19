import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { palette } from '../palette'

/** Shared, module-level materials so all placeholders batch nicely. */
export const materials = {
  concrete: new MeshStandardMaterial({ color: palette.concrete, roughness: 0.88 }),
  concreteWarm: new MeshStandardMaterial({ color: palette.concreteWarm, roughness: 0.85 }),
  glass: new MeshStandardMaterial({ color: palette.glass, roughness: 0.18, metalness: 0.25 }),
  glassDeep: new MeshStandardMaterial({ color: palette.glassDeep, roughness: 0.2, metalness: 0.3 }),
  frame: new MeshStandardMaterial({ color: palette.frame, roughness: 0.7 }),
  planting: new MeshStandardMaterial({ color: palette.sage, roughness: 0.95, flatShading: true }),
  brass: new MeshStandardMaterial({ color: palette.brass, roughness: 0.45, metalness: 0.4 }),
  plaza: new MeshStandardMaterial({ color: palette.plaza, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }),
  road: new MeshStandardMaterial({ color: palette.road, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
  water: new MeshStandardMaterial({ color: '#b8c7c2', roughness: 0.08, metalness: 0.35, polygonOffset: true, polygonOffsetFactor: -3 }),
}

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
