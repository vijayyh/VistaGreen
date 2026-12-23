import { useMemo } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, MeshStandardMaterial } from 'three'
import { terrainHeight } from '@/lib/terrain'

const INNER = 1300
const OUTER = 7600
const AROUND = 520
const RINGS = 96

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noise(x: number, y: number) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const f = x - i
  const g = y - j
  const u = f * f * f * (f * (f * 6 - 15) + 10)
  const v = g * g * g * (g * (g * 6 - 15) + 10)
  return MathUtils.lerp(MathUtils.lerp(hash(i, j), hash(i + 1, j), u), MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
/** Sharp crests with valleys between them; each finer layer clings to the crests of the last. */
function ridges(x: number, y: number) {
  let sum = 0
  let amp = 0.55
  let hold = 1
  for (let k = 0; k < 6; k++) {
    let n = 1 - Math.abs(noise(x, y) * 2 - 1)
    n *= n
    sum += n * amp * hold
    hold = MathUtils.clamp(n * 1.9, 0, 1)
    const nx = x * 1.62 - y * 1.27 + 17.3
    y = x * 1.27 + y * 1.62 + 9.1
    x = nx
    amp *= 0.5
  }
  return sum
}

function height(x: number, z: number) {
  const r = Math.hypot(x, z)
  const foot = MathUtils.smoothstep(r, 1650, 3600)
  const range = 0.45 + 0.75 * noise(x * 0.00042 + 5, z * 0.00042 + 2)
  const peaks = ridges(x * 0.00062 + 3.1, z * 0.00062 + 7.7)
  return terrainHeight(x, z) - 5 * (1 - foot) + foot * peaks * range * 800
}

const rock = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
rock.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vMtWorld;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMtWorld = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vMtWorld;
      float mtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mtNoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(mtHash(i), mtHash(i + vec2(1.0, 0.0)), u.x), mix(mtHash(i + vec2(0.0, 1.0)), mtHash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float mtFbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * mtNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      // Gullies run down the slope; woods and scree break up the colour.
      float mtG = mtFbm(vMtWorld.xz * 0.012 + vMtWorld.y * 0.004);
      diffuseColor.rgb *= 0.62 + mtG * 0.8;`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec2 q = vMtWorld.xz * 0.014;
        float e = 0.35;
        float a0 = mtFbm(q);
        vec3 lean = vec3(a0 - mtFbm(q + vec2(e, 0.0)), 0.0, a0 - mtFbm(q + vec2(0.0, e)));
        normal = normalize(normal + (viewMatrix * vec4(lean * 1.7, 0.0)).xyz);
      }`,
    )
}
rock.customProgramCacheKey = () => 'vg-mountains-v1'

/** The ranges around the valley: green foothills, bare rock, snow on the highest crests. */
export default function Mountains() {
  const geometry = useMemo(() => {
    const pos: number[] = []
    const index: number[] = []
    for (let j = 0; j <= RINGS; j++) {
      const r = INNER * Math.pow(OUTER / INNER, j / RINGS)
      for (let i = 0; i <= AROUND; i++) {
        const a = (i / AROUND) * Math.PI * 2
        const x = Math.cos(a) * r
        const z = Math.sin(a) * r
        pos.push(x, height(x, z), z)
        if (i < AROUND && j < RINGS) {
          const k = j * (AROUND + 1) + i
          index.push(k, k + 1, k + AROUND + 1, k + 1, k + AROUND + 2, k + AROUND + 1)
        }
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const n = g.attributes.normal!
    const c = new Color()
    const wood = new Color('#4a5c37')
    const meadow = new Color('#7c8a52')
    const stone = new Color('#7d776e')
    const snow = new Color('#f4f7fb')
    const colors: number[] = []
    for (let i = 0; i < n.count; i++) {
      const x = pos[i * 3]!
      const y = pos[i * 3 + 1]!
      const z = pos[i * 3 + 2]!
      const flat = n.getY(i)
      const w = noise(x * 0.004, z * 0.004)
      c.copy(meadow).lerp(wood, MathUtils.smoothstep(w, 0.25, 0.6))
      c.lerp(stone, Math.max(MathUtils.smoothstep(0.86 - flat, 0, 0.2), MathUtils.smoothstep(y + w * 120, 230, 380)))
      c.lerp(snow, MathUtils.smoothstep(y + w * 130 + (flat - 0.8) * 220, 350, 470))
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return g
  }, [])
  return <mesh geometry={geometry} material={rock} raycast={() => null} />
}
