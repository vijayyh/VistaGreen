import { BoxGeometry, Matrix4, Quaternion, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '@/lib/terrain'
import { Builder, DOWN, facadeMaterials, outwards, UP } from './facadeKit'
import { createCrown, makeFoliageMaterial } from './foliage'

/**
 * Vista One's outer skin: a glass-railed balcony around every floor. Each floor's edge is a soft
 * square whose depth swells and turns a little from floor to floor, so waves climb the tower,
 * held by four ribbons that spiral from the podium to the crown.
 * PLACEHOLDER architecture until VistaGreen supplies the real elevations.
 */
const STOREY = 4
const FIRST = 5
/** The shaft is 14.5 m from its axis up to here, then steps in to 11 m. */
const SHOULDER = 37
const LAST = 42
const SEG = 144
const SQUARENESS = 7

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 0…1 around the tower: where the balcony of a floor is deepest. */
const wave = (angle: number, level: number) =>
  0.5 + 0.36 * Math.sin(2 * angle + level * 0.19) + 0.14 * Math.sin(3 * angle - level * 0.13 + 1.3)

/** Distance from the axis to the balcony edge. */
export function edgeRadius(angle: number, level: number) {
  const upper = level > SHOULDER
  const least = upper ? 12.5 : 16.3
  const swell = upper ? 2.8 : 1 + 5.6 * smooth(FIRST, 15, level) * (1 - 0.45 * smooth(29, SHOULDER, level))
  // A gentle belly between podium and shoulder.
  const belly = upper ? 0 : 1.1 * Math.sin((Math.PI * (level - FIRST)) / (SHOULDER - FIRST))
  const a = least + belly + swell * wave(angle, level)
  return a / Math.pow(Math.abs(Math.cos(angle)) ** SQUARENESS + Math.abs(Math.sin(angle)) ** SQUARENESS, 1 / SQUARENESS)
}

const angles = Array.from({ length: SEG + 1 }, (_, i) => (i / SEG) * Math.PI * 2)

/** Closed outline of a floor's edge, `inset` metres in from it, at height y. */
function outline(level: number, y: number, inset = 0) {
  return angles.map((a) => {
    const r = edgeRadius(a, level) - inset
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  })
}

/** Glowing outline of one floor, for the floor picker: a wall the height of the storey. */
export function floorBand(level: number) {
  const b = new Builder()
  const low = outline(level, 0, -0.12)
  const high = outline(level, STOREY, -0.12)
  b.band(low, high, outwards(low))
  return b.build()
}

export interface FacadePart {
  geometry: BufferGeometry
  material: () => MeshStandardMaterial
  shadow: boolean
}

export function createFacade(): FacadePart[] {
  const slab = new Builder()
  const glass = new Builder()
  const rail = new Builder()
  const light = new Builder()
  const soffit = new Builder()

  const floor = (level: number, y: number, inner: number, balustrade: boolean, thick = 0.34) => {
    const edge = outline(level, y)
    const under = outline(level, y - thick, 0.16)
    const n = outwards(edge)
    const inside = angles.map((a) => {
      const r = inner / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
      return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
    })
    const insideLow = inside.map((p) => new Vector3(p.x, y - thick, p.z))
    slab.band(edge, inside, () => UP)
    slab.band(under, edge, n)
    soffit.band(insideLow, under, () => DOWN)
    // A thin line of light set into the underside of every edge.
    light.band(outline(level, y - thick - 0.012, 0.62), outline(level, y - thick - 0.012, 0.44), () => DOWN)
    light.band(outline(level, y - thick * 0.88, 0.115), outline(level, y - thick * 0.42, 0.045), n)
    if (!balustrade) return
    glass.band(outline(level, y, 0.12), outline(level, y + 1.08, 0.12), n)
    rail.band(outline(level, y + 1.07, 0.07), outline(level, y + 1.13, 0.07), n)
    rail.band(outline(level, y + 1.13, 0.07), outline(level, y + 1.13, 0.17), () => UP)
  }
  for (let level = FIRST; level <= LAST; level++) floor(level, level * STOREY, level > SHOULDER ? 10.4 : 13.9, level < LAST)

  // Exoskeleton: two pairs of ribbons winding opposite ways, riding just outside the balconies.
  const skin = (angle: number, y: number) => {
    const level = y / STOREY
    // Follow the step at the shoulder smoothly instead of jumping in.
    const t = smooth(SHOULDER - 1, SHOULDER + 1.6, level)
    return edgeRadius(angle, Math.min(level, SHOULDER)) * (1 - t) + edgeRadius(angle, Math.max(level, SHOULDER + 0.01)) * t
  }
  const foot = FIRST * STOREY - 4
  const top = LAST * STOREY + 5
  const STEPS = 170
  for (const [start, turn] of [[0.55, 1], [0.55 + Math.PI, 1], [2.3, -1], [2.3 + Math.PI, -1]] as const) {
    const line = (across: number, out: number) =>
      Array.from({ length: STEPS + 1 }, (_, i) => {
        const y = foot + ((top - foot) * i) / STEPS
        const mid = start + turn * (y - foot) * 0.0155
        const r = skin(mid, y)
        const a = mid + across / r
        const e = skin(a, y) + out
        return new Vector3(Math.cos(a) * e, y, Math.sin(a) * e)
      })
    const half = 0.62
    const right = line(half, 0.4)
    const left = line(-half, 0.4)
    const face = (i: number) => new Vector3(right[i]!.x + left[i]!.x, 0, right[i]!.z + left[i]!.z).normalize()
    const side = (s: number) => (i: number) => new Vector3(right[i]!.x - left[i]!.x, 0, right[i]!.z - left[i]!.z).normalize().multiplyScalar(s)
    slab.band(right, left, face)
    slab.band(line(half, -0.35), right, side(1))
    slab.band(left, line(-half, -0.35), side(-1))
    light.band(line(0.17, 0.44), line(-0.17, 0.44), face)
  }

  // Podium: three broad ribbons, the top one edging the roof garden.
  const ribbon = (y: number, a: number, swell: number, turn: number) => {
    const at = (h: number, inset: number) =>
      angles.map((t) => {
        const r = (a + swell * wave(t, turn) - inset) / Math.pow(Math.abs(Math.cos(t)) ** 6 + Math.abs(Math.sin(t)) ** 6, 1 / 6)
        return new Vector3(Math.cos(t) * r, h, Math.sin(t) * r)
      })
    const edge = at(y, 0)
    const n = outwards(edge)
    const wall = angles.map((t) => {
      const r = 27 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)))
      return new Vector3(Math.cos(t) * r, y, Math.sin(t) * r)
    })
    slab.band(edge, wall, () => UP)
    slab.band(at(y - 0.55, 0.3), edge, n)
    soffit.band(wall.map((p) => new Vector3(p.x, y - 0.55, p.z)), at(y - 0.55, 0.3), () => DOWN)
    light.band(at(y - 0.57, 1), at(y - 0.57, 0.72), () => DOWN)
    light.band(at(y - 0.4, 0.2), at(y - 0.28, 0.14), n)
  }
  ribbon(5.6, 31.2, 3.4, 2)
  ribbon(10.8, 30.9, 2.2, 6)
  ribbon(16.1, 31, 2.8, 10)

  // Crown: slender blades rising and falling around the roof.
  const blades: BufferGeometry[] = []
  const m = new Matrix4()
  const q = new Quaternion()
  const COUNT = 84
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * Math.PI * 2
    const r = edgeRadius(a, LAST) - 0.55
    const h = 5 + 17 * wave(a, LAST + 3)
    const g = new BoxGeometry(0.85, h, 0.14)
    q.setFromAxisAngle(UP, -a)
    m.compose(new Vector3(Math.cos(a) * r, LAST * STOREY + h / 2, Math.sin(a) * r), q, new Vector3(1, 1, 1))
    blades.push(g.applyMatrix4(m))
  }

  // Planting on the deepest parts of the balconies.
  const rand = mulberry32(31)
  const shrubs: BufferGeometry[] = []
  const shrub = createCrown(14, 17)
  for (let level = FIRST + 1; level < LAST; level += 1) {
    // Two planted runs per floor, centred where the balcony is widest.
    const widest = angles.reduce((best, a) => (wave(a, level) > wave(best, level) ? a : best), 0)
    for (let k = 0; k < 18; k++) {
      const a = widest + (k < 9 ? 0 : Math.PI) + ((k % 9) - 4 + (rand() - 0.5) * 0.4) * 0.042
      const s = 0.4 + rand() * 0.3
      const r = edgeRadius(a, level) - 0.62
      m.compose(new Vector3(Math.cos(a) * r, level * STOREY + s * 0.75, Math.sin(a) * r), q.setFromAxisAngle(UP, rand() * 6), new Vector3(s * 1.3, s, s * 1.3))
      shrubs.push(shrub.clone().applyMatrix4(m))
    }
  }
  shrub.dispose()

  return [
    { geometry: slab.build(), shadow: true, material: facadeMaterials.slab },
    { geometry: soffit.build(), shadow: false, material: facadeMaterials.soffit },
    { geometry: glass.build(), shadow: false, material: facadeMaterials.glass },
    { geometry: rail.build(), shadow: false, material: facadeMaterials.rail },
    { geometry: light.build(), shadow: false, material: facadeMaterials.light },
    { geometry: mergeGeometries(blades)!, shadow: true, material: facadeMaterials.crown },
    { geometry: mergeGeometries(shrubs)!, shadow: false, material: () => makeFoliageMaterial('#6f9145') },
  ]
}
