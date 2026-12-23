import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D, ShaderChunk } from 'three'
import { city } from '@/data/city'
import { inLake, lake, mulberry32, terrainHeight } from '@/lib/terrain'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { timeUniforms } from '../timeOfDay'

const E = city.extent

/** Lake water: mirrors the sky, broken by two sizes of drifting ripples. */
const water = new MeshStandardMaterial({ color: '#5f8799', roughness: 0.06, metalness: 0.7 })
water.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniforms.uTime
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWtWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWtWorld = (modelMatrix * vec4(position, 1.0)).xyz;')
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vWtWorld;
      uniform float uTime;
      float wtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wtNoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(wtHash(i), wtHash(i + vec2(1.0, 0.0)), u.x), mix(wtHash(i + vec2(0.0, 1.0)), wtHash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float wtWave(vec2 p) { return wtNoise(p * 0.11 + uTime * vec2(0.22, 0.1)) + 0.5 * wtNoise(p * 0.34 - uTime * vec2(0.2, 0.36)); }`,
    )
    // The sky, not the skyline that facades mirror.
    .replace('#include <envmap_physical_pars_fragment>', ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\treflectVec.y = max( reflectVec.y, 0.34 );'))
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec2 p = vWtWorld.xz;
        float k = 0.16 / (1.0 + distance(cameraPosition, vWtWorld) * 0.0012);
        float a = wtWave(p);
        vec3 lean = vec3(a - wtWave(p + vec2(1.2, 0.0)), 0.0, a - wtWave(p + vec2(0.0, 1.2)));
        normal = normalize(normal + (viewMatrix * vec4(lean * k, 0.0)).xyz);
      }`,
    )
}
water.customProgramCacheKey = () => 'vg-lake-v1'

/** One house, 1 x 1 on plan: walls 0.55 high, a pitched roof above. Vertex colour: walls white, roof slate. */
function house() {
  const pos: number[] = []
  const col: number[] = []
  const tri = (c: number, ...p: number[][]) => {
    for (const v of p) {
      pos.push(v[0]!, v[1]!, v[2]!)
      col.push(c, c, c)
    }
  }
  const quad = (c: number, a: number[], b: number[], d: number[], e: number[]) => tri(c, a, b, d, a, d, e)
  const h = 0.55
  const top = 0.95
  const w = 0.5
  quad(1, [-w, 0, w], [w, 0, w], [w, h, w], [-w, h, w])
  quad(1, [w, 0, -w], [-w, 0, -w], [-w, h, -w], [w, h, -w])
  quad(1, [w, 0, w], [w, 0, -w], [w, h, -w], [w, h, w])
  quad(1, [-w, 0, -w], [-w, 0, w], [-w, h, w], [-w, h, -w])
  tri(1, [w, h, w], [w, h, -w], [w, top, 0])
  tri(1, [-w, h, -w], [-w, h, w], [-w, top, 0])
  const o = 0.58
  const e = 0.49
  quad(0.16, [-o, e, o], [o, e, o], [o, top, 0], [-o, top, 0])
  quad(0.16, [o, e, -o], [-o, e, -o], [-o, top, 0], [o, top, 0])
  // Windows, front and back
  for (const s of [-1, 1]) for (const x of [-0.28, 0.02, 0.3]) {
    const z = 0.505 * s
    const a = [x - 0.08 * s, 0.18, z], b = [x + 0.08 * s, 0.18, z], c = [x + 0.08 * s, 0.4, z], d = [x - 0.08 * s, 0.4, z]
    quad(0.07, a, b, c, d)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
const walls = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
walls.onBeforeCompile = (shader) => {
  shader.uniforms.uNight = timeUniforms.uNight
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNight;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vColor.r < 0.1) totalEmissiveRadiance += vec3(1.6, 1.0, 0.5) * uNight;')
}
walls.customProgramCacheKey = () => 'vg-house-v1'

const road = withSurfaceDetail(new MeshStandardMaterial({ color: '#6f726f', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 'asphalt')

/** Country roads: the city's main streets carried on over the hills. */
function roads() {
  const pos: number[] = []
  const index: number[] = []
  for (const g of [-280, -80, 80, 280]) {
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const N = 60
      let made = 0
      for (let i = 0; i <= N; i++) {
        const s = E - 2 + (i / N) * 900
        const bend = Math.sin((i / N) * 3.4 + g) * 70 * (i / N)
        const x = sx ? sx * s : g + bend
        const z = sz ? sz * s : g + bend
        if (inLake(x, z, 1.12)) break
        for (const k of [-1, 1]) {
          const px = x + (sx ? 0 : k * 5)
          const pz = z + (sx ? k * 5 : 0)
          pos.push(px, Math.max(terrainHeight(px, pz), terrainHeight(x, z)) + 0.5, pz)
        }
        if (made) {
          const b = pos.length / 3 - 4
          if (sx > 0 || sz < 0) index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
          else index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3)
        }
        made++
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  // Whatever way a strip was wound, a road faces the sky.
  const n = geometry.attributes.normal!
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
  return geometry
}
road.side = 2

/** What lies between the city and the mountains: a lake, villages, country roads. */
export default function Outskirts({ houses, shadows }: { houses: number; shadows: boolean }) {
  const shore = useMemo(() => new CircleGeometry(1, 96).rotateX(-Math.PI / 2), [])
  const homes = useMemo(house, [])
  const lanes = useMemo(roads, [])
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const rand = mulberry32(91)
    const d = new Object3D()
    const c = new Color()
    const tones = ['#ffffff', '#f3eee4', '#e6dccb', '#dfe3e4', '#efe2cf']
    let n = 0
    let guard = 0
    // Villages: rows of houses around a dozen centres.
    const centres = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2 + rand() * 0.3
      const r = 640 + rand() * 420
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, turn: rand() * 3 }
    })
    while (n < houses && guard++ < houses * 12) {
      const v = centres[Math.floor(rand() * centres.length)]!
      const u = Math.round((rand() - 0.5) * 12) * 24 + (rand() - 0.5) * 5
      const w = Math.round((rand() + rand() - 1) * 5) * 30 + (rand() - 0.5) * 5
      const x = v.x + Math.cos(v.turn) * u - Math.sin(v.turn) * w
      const z = v.z + Math.sin(v.turn) * u + Math.cos(v.turn) * w
      if (Math.max(Math.abs(x), Math.abs(z)) < E + 24 || inLake(x, z, 1.15)) continue
      const y = terrainHeight(x, z)
      const slope = Math.abs(terrainHeight(x + 8, z) - y) + Math.abs(terrainHeight(x, z + 8) - y)
      if (slope > 3) continue
      const s = 9 + rand() * 5
      d.position.set(x, y - 0.8, z)
      d.rotation.set(0, -v.turn + (rand() > 0.8 ? Math.PI / 2 : 0), 0)
      d.scale.set(s * 1.25, s * (0.85 + rand() * 0.3), s)
      d.updateMatrix()
      m.setMatrixAt(n, d.matrix)
      m.setColorAt(n, c.set(tones[Math.floor(rand() * tones.length)]!))
      n++
    }
    m.count = n
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [houses])

  return (
    <group>
      <mesh geometry={shore} material={water} position={[lake.x, lake.y, lake.z]} scale={[lake.rx * 1.25, 1, lake.rz * 1.25]} />
      <mesh geometry={lanes} material={road} receiveShadow={shadows} raycast={() => null} />
      <instancedMesh ref={ref} args={[homes, walls, houses]} raycast={() => null} />
    </group>
  )
}
