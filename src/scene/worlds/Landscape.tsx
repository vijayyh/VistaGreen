import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, Object3D, PlaneGeometry } from 'three'
import { mulberry32, terrainHeight } from '@/lib/terrain'
import { city } from '@/data/city'
import { projects } from '@/data/projects'
import { palette } from '../palette'
import Model from '../objects/Model'
import { models } from '@/data/models'

const CITY_HALF = city.extent + 12

interface Props {
  segments: number
  trees: number
  shadows: boolean
}

/** Act 2: soft rolling land with a flat campus at its centre, scattered low-poly trees. */
export default function Landscape({ segments, trees, shadows }: Props) {
  const terrain = useMemo(() => {
    const size = 3200
    const g = new PlaneGeometry(size, size, segments, segments)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position!
    const colors: number[] = []
    const low = new Color(palette.ground)
    const high = new Color(palette.groundHigh)
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const h = terrainHeight(x, z)
      pos.setY(i, h)
      c.copy(low).lerp(high, Math.min(1, h / 70))
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [segments])

  return (
    <group>
      <Model
        url={models.terrain}
        shadows={shadows}
        fallback={
          <mesh geometry={terrain} receiveShadow={shadows}>
            <meshStandardMaterial vertexColors roughness={1} metalness={0} />
          </mesh>
        }
      />
      <Trees count={trees} shadows={shadows} />
    </group>
  )
}

function Trees({ count, shadows }: { count: number; shadows: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => new IcosahedronGeometry(1, 0), [])

  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const rand = mulberry32(21)
    const dummy = new Object3D()
    const color = new Color()
    const tones = [palette.sage, palette.sageDeep, '#a3b39a', '#7f9a7c']
    const keepClear = projects.map((p) => ({ x: p.position[0], z: p.position[2] }))
    let placed = 0
    let guard = 0
    while (placed < count && guard < count * 20) {
      guard++
      const angle = rand() * Math.PI * 2
      const r = 520 + Math.pow(rand(), 0.8) * 1000
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      // Trees grow outside the city grid (streets and parks have their own).
      if (Math.abs(x) < CITY_HALF && Math.abs(z) < CITY_HALF) continue
      if (keepClear.some((k) => Math.hypot(k.x - x, k.z - z) < 58)) continue
      const s = 3.5 + rand() * 4.5
      dummy.position.set(x, terrainHeight(x, z) + s * 0.85, z)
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
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} receiveShadow={shadows}>
      <meshStandardMaterial flatShading roughness={0.95} />
    </instancedMesh>
  )
}
