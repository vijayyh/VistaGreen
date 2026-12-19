import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { introKeys } from '@/data/waypoints'

const positions = new CatmullRomCurve3(
  introKeys.map((k) => new Vector3(...k.position)),
  false,
  'centripetal',
)
const targets = new CatmullRomCurve3(
  introKeys.map((k) => new Vector3(...k.target)),
  false,
  'centripetal',
)
const last = introKeys.length - 1

/** Map scroll progress (keyed by `at`) to curve parameter (uniform in key index). */
function toCurveParam(p: number): { u: number; fov: number } {
  const q = MathUtils.clamp(p, 0, 1)
  for (let i = 0; i < last; i++) {
    const a = introKeys[i]!
    const b = introKeys[i + 1]!
    if (q <= b.at) {
      const local = (q - a.at) / Math.max(1e-6, b.at - a.at)
      return { u: (i + local) / last, fov: MathUtils.lerp(a.fov, b.fov, MathUtils.smoothstep(local, 0, 1)) }
    }
  }
  return { u: 1, fov: introKeys[last]!.fov }
}

/** Sample the intro camera pose at scroll progress p into the given vectors; returns fov. */
export function sampleIntro(p: number, outPos: Vector3, outTarget: Vector3): number {
  const { u, fov } = toCurveParam(p)
  positions.getPoint(u, outPos)
  targets.getPoint(u, outTarget)
  return fov
}
