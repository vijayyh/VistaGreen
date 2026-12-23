import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { city } from '@/data/city'
import { introKeys } from '@/data/waypoints'
import { mulberry32 } from '@/lib/terrain'
import { timeUniforms } from '../timeOfDay'

const COUNT = 11000
/** Metres around the opening camera that get real blades; beyond, the photographed ground takes over. */
const REACH = 62
/** Above this height single blades can't be seen. */
const MAX_HEIGHT = 46

/** A tuft of seven bent blades, about 0.3 m tall. */
function createTuft() {
  const rand = mulberry32(6)
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const index: number[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand()
    const lean = 0.05 + rand() * 0.12
    const h = 0.16 + rand() * 0.16
    const w = 0.014 + rand() * 0.008
    const [x, z] = [Math.cos(a) * 0.09 * rand(), Math.sin(a) * 0.09 * rand()]
    const [dx, dz] = [Math.cos(a), Math.sin(a)]
    const base = pos.length / 3
    // Two wide points, two in the middle, one tip.
    const points: Array<[number, number, number]> = [
      [x - dz * w, 0, z + dx * w],
      [x + dz * w, 0, z - dx * w],
      [x + dx * lean * 0.35 - dz * w * 0.8, h * 0.6, z + dz * lean * 0.35 + dx * w * 0.8],
      [x + dx * lean * 0.35 + dz * w * 0.8, h * 0.6, z + dz * lean * 0.35 - dx * w * 0.8],
      [x + dx * lean, h, z + dz * lean],
    ]
    points.forEach((p, k) => {
      pos.push(...p)
      nor.push(dx * 0.25, 0.95, dz * 0.25)
      const s = k < 2 ? 0.42 : k < 4 ? 0.85 : 1.25
      col.push(s, s, s)
    })
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(index)
  return g
}

/** Real blades of grass on Vista One's lawn, where the page opens at eye height. */
export default function Lawn({ shadows }: { shadows: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(createTuft, [])
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniforms.uTime
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec2 at = instanceMatrix[3].xz;
          float wind = sin(uTime * 1.3 + at.x * 0.16 + at.y * 0.11) + 0.5 * sin(uTime * 2.9 + at.x * 0.7);
          transformed.xz += vec2(0.05, 0.03) * wind * position.y * 2.6;
        }`,
      )
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
    }
    m.customProgramCacheKey = () => 'vg-lawn'
    return m
  }, [])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const rand = mulberry32(88)
    const d = new Object3D()
    const c = new Color()
    const [cx, , cz] = introKeys[0]!.position
    const lawn = 80 - city.roadWidth / 2 - 14
    let n = 0
    for (let guard = 0; n < COUNT && guard < COUNT * 6; guard++) {
      const a = rand() * Math.PI * 2
      const r = Math.pow(rand(), 0.75) * REACH
      const x = cx + Math.cos(a) * r
      const z = cz + Math.sin(a) * r
      // On the lawn only: not the pavement, the garden paths or the tower's own footprint.
      if (Math.abs(x) > lawn || Math.abs(z) > lawn || Math.abs(x) < 3 || Math.abs(z) < 3) continue
      if (Math.abs(x) < 36 && Math.abs(z) < 36) continue
      const s = 0.7 + rand() * 0.8
      d.position.set(x, city.curb + 0.035, z)
      d.rotation.set(0, rand() * 6.3, 0)
      d.scale.set(s * 1.5, s, s * 1.5)
      d.updateMatrix()
      m.setMatrixAt(n, d.matrix)
      m.setColorAt(n, c.setHSL(0.21 + rand() * 0.06, 0.34 + rand() * 0.12, 0.2 + rand() * 0.09))
      n++
    }
    m.count = n
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [])

  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = camera.position.y < MAX_HEIGHT
  })

  return <instancedMesh ref={ref} args={[geometry, material, COUNT]} receiveShadow={shadows} raycast={() => null} />
}
