/** Flat city radius (m); terrain rises into soft hills beyond it. */
export const CAMPUS_RADIUS = 700
const RISE = 600
const AMPLITUDE = 110

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The lake east of the city: centre, half sizes, water level (metres). */
export const lake = { x: 905, z: -290, rx: 330, rz: 560, y: -1.4 } as const

/** Distance from the lake's middle, 1 at the shore; the shoreline wanders. */
function lakeReach(x: number, z: number) {
  const u = (x - lake.x) / lake.rx
  const v = (z - lake.z) / lake.rz
  const a = Math.atan2(v, u)
  return Math.hypot(u, v) / (1 + 0.09 * Math.sin(a * 3 + 0.6) + 0.06 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 11))
}
export const inLake = (x: number, z: number, margin = 1) => lakeReach(x, z) < margin

/** Rolling hills with the lake's basin cut into them. Shared by the land, trees, houses and roads. */
export function terrainHeight(x: number, z: number): number {
  const reach = lakeReach(x, z)
  const h = hills(x, z)
  return reach > 1.6 ? h : h * smoothstep(0.9, 1.6, reach) - 9 * (1 - smoothstep(0.7, 1.08, reach))
}

/** Deterministic rolling-hill height field, metres. */
function hills(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const rise = smoothstep(CAMPUS_RADIUS, CAMPUS_RADIUS + RISE, r)
  const n =
    Math.sin(x * 0.0042 + 1.3) * Math.cos(z * 0.0037 - 0.4) * 0.55 +
    Math.sin(x * 0.011 + z * 0.006) * 0.25 +
    Math.cos(z * 0.017 - x * 0.004 + 2.1) * 0.12 +
    0.35
  return rise * n * AMPLITUDE
}

/** Small deterministic PRNG so the scene is identical on every load. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
