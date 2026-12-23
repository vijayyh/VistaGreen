import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry } from 'three'
import { inLake, mulberry32, terrainHeight } from '@/lib/terrain'
import { city } from '@/data/city'
import { projects } from '@/data/projects'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { createCrown, foliageMaterial, leafTones } from '../objects/foliage'

const land = withSurfaceDetail(new MeshStandardMaterial({ roughness: 1 }), 'grass')

const CITY_HALF = city.extent + 12

interface Props {
  segments: number
  trees: number
  shadows: boolean
}

/** Act 2: soft rolling land with a flat campus at its centre, scattered trees. */
export default function Landscape({ segments, trees, shadows }: Props) {
  const terrain = useMemo(() => {
    const size = 3200
    const g = new PlaneGeometry(size, size, segments, segments)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      pos.setY(i, terrainHeight(x, z))
    }
    g.computeVertexNormals()
    return g
  }, [segments])

  return (
    <group>
      <mesh geometry={terrain} material={land} receiveShadow={shadows} />
      <Trees count={trees} shadows={shadows} />
    </group>
  )
}

function Trees({ count, shadows }: { count: number; shadows: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => createCrown(32, 8, 1.75), [])

  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const rand = mulberry32(21)
    const dummy = new Object3D()
    const color = new Color()
    const tones = leafTones
    const keepClear = projects.map((p) => ({ x: p.position[0], z: p.position[2] }))
    let placed = 0
    let guard = 0
    while (placed < count && guard < count * 40) {
      guard++
      const angle = rand() * Math.PI * 2
      // Woods hug the city and thin out towards the hills.
      const r = 520 + Math.pow(rand(), 1.7) * 1000
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      // They stand in woods with clearings between, on dry land.
      const wood = Math.sin(x * 0.011 + 1) * Math.cos(z * 0.013 + 2) + 0.6 * Math.sin(x * 0.027 - z * 0.021)
      if (wood < 0.12 && rand() > 0.05) continue
      if (inLake(x, z, 1.1)) continue
      // Trees grow outside the city grid (streets and parks have their own).
      if (Math.abs(x) < CITY_HALF && Math.abs(z) < CITY_HALF) continue
      if (keepClear.some((k) => Math.hypot(k.x - x, k.z - z) < 58)) continue
      const s = 4 + rand() * 4
      dummy.position.set(x, terrainHeight(x, z) + s * 0.6, z)
      dummy.scale.set(s, s * (1.1 + rand() * 0.5), s)
      dummy.rotation.set(0, rand() * Math.PI, 0)
      dummy.updateMatrix()
      m.setMatrixAt(placed, dummy.matrix)
      m.setColorAt(placed, color.set(tones[Math.floor(rand() * tones.length)]!))
      placed++
    }
    m.count = placed
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [count])

  return (
    <instancedMesh ref={mesh} args={[geometry, foliageMaterial(), count]} receiveShadow={shadows} />
  )
}
