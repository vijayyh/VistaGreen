import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three'
import { onNight } from '../timeOfDay'

/** Building blocks shared by Vista One's facade and the other VistaGreen projects. */

export const UP = new Vector3(0, 1, 0)
export const DOWN = new Vector3(0, -1, 0)

/** Collects bands of quads into one geometry. */
export class Builder {
  pos: number[] = []
  nor: number[] = []
  uv: number[] = []
  index: number[] = []

  /** A band between two outlines with the same number of points. `normal` per point. */
  band(lower: readonly Vector3[], upper: readonly Vector3[], normal: (i: number) => Vector3) {
    const base = this.pos.length / 3
    const last = lower.length - 1
    lower.forEach((p, i) => {
      const q = upper[i]!
      const n = normal(i)
      this.pos.push(p.x, p.y, p.z, q.x, q.y, q.z)
      this.nor.push(n.x, n.y, n.z, n.x, n.y, n.z)
      this.uv.push(i / last, 0, i / last, 1)
      if (i < last) {
        const k = base + i * 2
        this.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    })
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    return g
  }
}

/** Horizontal normals of a closed outline (first point repeated at the end). */
export function outwards(points: readonly Vector3[]) {
  const n = points.length - 1
  return (i: number) => {
    const a = points[(i - 1 + n) % n]!
    const b = points[(i + 1) % n]!
    return new Vector3(b.z - a.z, 0, -(b.x - a.x)).normalize()
  }
}

const washes: Partial<Record<'up' | 'down', CanvasTexture>> = {}
/** Light falling off across a band: brightest at its outer edge, or at its foot when `fromFoot`. */
function wash(fromFoot = false) {
  const key = fromFoot ? 'down' : 'up'
  if (washes[key]) return washes[key]
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 64
  const x = c.getContext('2d')!
  // Canvas rows run top (v = 1) to bottom (v = 0).
  const g = x.createLinearGradient(0, fromFoot ? 64 : 0, 0, fromFoot ? 0 : 64)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.3, '#8a8a8a')
  g.addColorStop(1, '#1c1c1c')
  x.fillStyle = g
  x.fillRect(0, 0, 4, 64)
  return (washes[key] = new CanvasTexture(c))
}

/** Each call makes a new material (Vista One clips and fades its own copies). */
export const facadeMaterials = {
  slab: () => new MeshStandardMaterial({ name: 'VGF_Slab', color: '#f7f4ee', roughness: 0.2, metalness: 0.06, side: DoubleSide }),
  /** Timber undersides, washed by the light at the edge. */
  soffit: () => {
    const m = new MeshStandardMaterial({ name: 'VGF_Soffit', color: '#ebe3d6', roughness: 0.3, emissive: new Color('#ffcf98'), emissiveMap: wash() })
    onNight((n) => (m.emissiveIntensity = 0.12 + n * 0.75))
    return m
  },
  glass: () => {
    const m = new MeshStandardMaterial({
      name: 'VGF_Glass', color: '#cfe4e8', roughness: 0.02, metalness: 0.85, transparent: true, opacity: 0.5, depthWrite: false,
      emissive: new Color('#ffc78a'), emissiveMap: wash(true),
    })
    onNight((n) => (m.emissiveIntensity = n * 1.7))
    return m
  },
  /** White polished blades. */
  fin: () => new MeshStandardMaterial({ name: 'VGF_Fin', color: '#f4f3ef', roughness: 0.14, metalness: 0.25 }),
  rail: () => new MeshStandardMaterial({ name: 'VGF_Rail', color: '#d8c296', roughness: 0.16, metalness: 0.95 }),
  light: () => {
    const m = new MeshStandardMaterial({ name: 'VGF_Light', color: '#2a231a', emissive: new Color('#ffc27a'), roughness: 0.6 })
    onNight((n) => (m.emissiveIntensity = 0.7 + n * 4.6))
    return m
  },
  crown: () => {
    const m = new MeshStandardMaterial({ name: 'VGF_Crown', color: '#e6d6b4', emissive: new Color('#ffcf94'), roughness: 0.16, metalness: 0.85 })
    onNight((n) => (m.emissiveIntensity = 0.04 + n * 0.55))
    return m
  },
}
