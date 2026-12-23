import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three'
import { mulberry32 } from '@/lib/terrain'
import { SUN_DIRECTION } from '../palette'
import { timeUniforms } from '../timeOfDay'

/**
 * Tree crown of about 1 m radius: small leaf-cluster cards over an uneven volume, with darker ones filling the inside.
 * Normals point outwards from the crown, so it is lit like a soft mass rather than flat cards.
 */
export function createCrown(cards: number, seed = 5, cardScale = 1): BufferGeometry {
  const rand = mulberry32(seed)
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const index: number[] = []
  // A handful of overlapping lobes give the silhouette its lumps.
  const lobes = Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.4
    const y = -0.35 + (i / 6) * 0.95
    const r = 0.5 * Math.sqrt(Math.max(0.05, 1 - y * y))
    return { c: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r), r: 0.42 + rand() * 0.16 }
  })
  const n = new Vector3()
  const p = new Vector3()
  const a = new Vector3()
  const b = new Vector3()
  for (let i = 0; i < cards; i++) {
    const lobe = lobes[i % lobes.length]!
    const z = rand() * 2 - 1
    const t = rand() * Math.PI * 2
    const s = Math.sqrt(1 - z * z)
    n.set(Math.cos(t) * s, z, Math.sin(t) * s)
    const inner = i % 4 === 0
    const depth = inner ? 0.1 + rand() * 0.5 : 0.78 + rand() * 0.3
    p.copy(lobe.c).addScaledVector(n, lobe.r * depth)
    // Cards lean randomly; their size varies.
    a.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(n).normalize()
    b.crossVectors(n, a).addScaledVector(n, (rand() - 0.5) * 1.2).normalize()
    const size = (inner ? 0.24 : 0.15 + rand() * 0.1) * cardScale
    const out = p.clone().normalize().lerp(n, 0.45).normalize()
    const shade = inner ? 0.34 : 0.42 + 0.58 * Math.min(1, p.length()) * (0.72 + 0.28 * (p.y * 0.5 + 0.5)) + (rand() - 0.5) * 0.16
    const base = pos.length / 3
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      pos.push(p.x + (a.x * u + b.x * v) * size, p.y + (a.y * u + b.y * v) * size, p.z + (a.z * u + b.z * v) * size)
      nor.push(out.x, out.y, out.z)
      uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5)
      col.push(shade, shade, shade)
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(index)
  return g
}

/** A twig's worth of leaves, drawn once. */
function leafTexture() {
  const size = 256
  const c = document.createElement('canvas')
  c.width = c.height = size
  const x = c.getContext('2d')!
  const rand = mulberry32(3)
  for (let i = 0; i < 230; i++) {
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * size * 0.41
    const l = 150 + rand() * 105
    x.save()
    x.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r)
    x.rotate(a + (rand() - 0.5) * 1.6)
    x.fillStyle = `rgb(${l * 0.96}, ${l}, ${l * 0.86})`
    x.beginPath()
    x.ellipse(0, 0, 10, 4.4, 0, 0, Math.PI * 2)
    x.fill()
    x.restore()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

const made = new Map<string, MeshStandardMaterial>()

/** Instanced trees carry their own colour; single plants pass one. */
export function foliageMaterial(tint = '#ffffff') {
  const shared = made.get(tint)
  if (shared) return shared
  const m = makeFoliageMaterial(tint)
  made.set(tint, m)
  return m
}

let leaves: CanvasTexture | null = null

/** A separate material (own clipping, own opacity). */
export function makeFoliageMaterial(tint: string) {
  leaves ??= leafTexture()
  const m = new MeshStandardMaterial({ color: tint, map: leaves, alphaTest: 0.4, side: DoubleSide, roughness: 0.85, vertexColors: true })
  const [sx, sy, sz] = SUN_DIRECTION
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, timeUniforms)
    // Wind: the whole crown leans a little, its leaves flutter.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 root = instanceMatrix[3].xyz;
          #else
            vec3 root = vec3(0.0);
          #endif
          float gust = sin(uTime * 0.7 + root.x * 0.05 + root.z * 0.07) * 0.5 + 0.5;
          float h = clamp(position.y * 0.5 + 0.6, 0.0, 1.0);
          transformed.xz += vec2(sin(uTime * 1.1 + root.x), cos(uTime * 0.9 + root.z)) * 0.02 * h * gust;
          transformed += vec3(sin(uTime * 3.1 + position.y * 9.0 + root.x), 0.0, cos(uTime * 2.7 + position.x * 9.0 + root.z)) * 0.012 * gust;
        }`,
      )
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
    shader.fragmentShader = shader.fragmentShader
      // Small, far leaves average out to half-transparent: keep distant crowns full.
      .replace(
        '#include <alphatest_fragment>',
        `vec2 texel = vMapUv * 256.0;
        vec2 dx = dFdx(texel);
        vec2 dy = dFdy(texel);
        diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.35;
        #include <alphatest_fragment>`,
      )
      // Same normal on both sides of a card: it belongs to the crown, not to the card.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Low sun shining through the leaves towards the viewer.
        vec3 toSun = normalize((viewMatrix * vec4(${sx.toFixed(3)}, ${sy.toFixed(3)}, ${sz.toFixed(3)}, 0.0)).xyz);
        float through = pow(max(dot(-normalize(vViewPosition), toSun), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.28) * through * 0.9 * (1.0 - uNight);`,
      )
  }
  m.customProgramCacheKey = () => 'vg-foliage-v3'
  return m
}

/** Leaf colours: deep, warm evening greens. */
export const leafTones = ['#6d9142', '#58803c', '#7c9a4a', '#4d7440', '#8b9c50']
