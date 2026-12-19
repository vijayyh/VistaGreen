/** Flat city radius (m); terrain rises into soft hills beyond it. Mirrors blender/vistagreen.blend. */
export const CAMPUS_RADIUS = 700
const RISE = 600
const AMPLITUDE = 110

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Deterministic rolling-hill height field, metres. Shared by terrain mesh and tree placement. */
export function terrainHeight(x: number, z: number): number {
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
