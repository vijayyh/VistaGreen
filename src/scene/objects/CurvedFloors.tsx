import { useMemo } from 'react'
import { BoxGeometry, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '@/lib/terrain'
import { Builder, DOWN, facadeMaterials, outwards, UP } from './facadeKit'
import { createCrown, foliageMaterial } from './foliage'

const SEG = 112
const shared = {
  slab: facadeMaterials.slab(),
  soffit: facadeMaterials.soffit(),
  glass: facadeMaterials.glass(),
  rail: facadeMaterials.rail(),
  fin: facadeMaterials.fin(),
  light: facadeMaterials.light(),
}

export interface CurvedSpec {
  /** Half size of the glazed box the floors wrap around, metres. */
  half: readonly [number, number]
  /** Slab heights (top surface). */
  levels: readonly number[]
  /** How far the edge projects past the box: always, and at the deepest point of the wave. */
  depth: number
  swell?: number
  /** Where the wave sits, and how far it moves per floor. */
  phase?: number
  drift?: number
  thick?: number
  /** Glass balustrade on every floor but the last. */
  rail?: boolean
  /** Vertical blades around the edge, from y0 to y1. */
  fins?: { from: number; to: number; count: number }
  plants?: boolean
  squareness?: number
}

/** Curved floor plates with pale undersides, edge lights and glass rails: the family look of VistaGreen's buildings. */
export default function CurvedFloors({ spec, position = [0, 0, 0], shadows }: { spec: CurvedSpec; position?: readonly [number, number, number]; shadows: boolean }) {
  const parts = useMemo(() => {
    const { half, levels, depth, swell = 0, phase = 0, drift = 0.25, thick = 0.32, rail = true, fins, plants = false, squareness = 5 } = spec
    const wave = (t: number, i: number) => 0.5 + 0.5 * Math.sin(2 * t + phase + i * drift)
    const at = (t: number, i: number, inset: number, y: number) => {
      const c = Math.cos(t)
      const s = Math.sin(t)
      const out = depth + swell * wave(t, i) - inset
      const k = 2 / squareness
      return new Vector3(Math.sign(c) * Math.abs(c) ** k * (half[0] + out), y, Math.sign(s) * Math.abs(s) ** k * (half[1] + out))
    }
    const angles = Array.from({ length: SEG + 1 }, (_, i) => (i / SEG) * Math.PI * 2)
    const line = (i: number, inset: number, y: number) => angles.map((t) => at(t, i, inset, y))
    const slab = new Builder()
    const soffit = new Builder()
    const glass = new Builder()
    const brass = new Builder()
    const light = new Builder()
    levels.forEach((y, i) => {
      const edge = line(i, 0, y)
      const under = line(i, 0.16, y - thick)
      const n = outwards(edge)
      const middle = (h: number) => angles.map(() => new Vector3(0, h, 0))
      slab.band(edge, middle(y), () => UP)
      slab.band(under, edge, n)
      soffit.band(middle(y - thick), under, () => DOWN)
      light.band(line(i, 0.6, y - thick - 0.012), line(i, 0.42, y - thick - 0.012), () => DOWN)
      light.band(line(i, 0.11, y - thick * 0.88), line(i, 0.04, y - thick * 0.45), n)
      if (!rail || i === levels.length - 1) return
      glass.band(line(i, 0.12, y), line(i, 0.12, y + 1.08), n)
      brass.band(line(i, 0.07, y + 1.07), line(i, 0.07, y + 1.13), n)
      brass.band(line(i, 0.07, y + 1.13), line(i, 0.17, y + 1.13), () => UP)
    })

    const m = new Matrix4()
    const q = new Quaternion()
    const out: Array<{ geometry: BufferGeometry; material: Material; shadow: boolean }> = [
      { geometry: slab.build(), material: shared.slab, shadow: true },
      { geometry: soffit.build(), material: shared.soffit, shadow: false },
      { geometry: light.build(), material: shared.light, shadow: false },
    ]
    if (rail) out.push({ geometry: glass.build(), material: shared.glass, shadow: false }, { geometry: brass.build(), material: shared.rail, shadow: false })
    if (fins) {
      const h = fins.to - fins.from
      const blades: BufferGeometry[] = []
      // Evenly spaced along the edge, not by angle.
      const edge = line(0, 0.35, 0)
      const n = outwards(edge)
      const lengths = edge.map((p, i) => (i ? p.distanceTo(edge[i - 1]!) : 0))
      const total = lengths.reduce((a, b) => a + b, 0)
      let next = 0
      let run = 0
      for (let i = 1; i < edge.length; i++) {
        while (next < run + lengths[i]! && blades.length < fins.count) {
          const p = edge[i - 1]!.clone().lerp(edge[i]!, (next - run) / lengths[i]!)
          const d = n(i % SEG)
          q.setFromAxisAngle(UP, -Math.atan2(d.z, d.x))
          m.compose(new Vector3(p.x, fins.from + h / 2, p.z), q, new Vector3(1, 1, 1))
          blades.push(new BoxGeometry(0.7, h, 0.1).applyMatrix4(m))
          next += total / fins.count
        }
        run += lengths[i]!
      }
      out.push({ geometry: mergeGeometries(blades)!, material: shared.fin, shadow: true })
    }
    if (plants) {
      const rand = mulberry32(levels.length + Math.round(phase * 10))
      const crown = createCrown(14, 23)
      const list: BufferGeometry[] = []
      levels.forEach((y, i) => {
        const widest = (Math.PI / 2 - phase - i * drift) / 2
        for (let k = 0; k < 14; k++) {
          const p = at(widest + (k < 7 ? 0 : Math.PI) + ((k % 7) - 3 + (rand() - 0.5) * 0.5) * 0.06, i, 0.6, y)
          const s = 0.4 + rand() * 0.3
          m.compose(p.setY(y + s * 0.8), q.setFromAxisAngle(UP, rand() * 6), new Vector3(s * 1.3, s, s * 1.3))
          list.push(crown.clone().applyMatrix4(m))
        }
      })
      crown.dispose()
      out.push({ geometry: mergeGeometries(list)!, material: foliageMaterial('#6f9145'), shadow: false })
    }
    return out
  }, [spec])

  return (
    <group position={position as [number, number, number]}>
      {parts.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={p.material} castShadow={shadows && p.shadow} receiveShadow={shadows} />
      ))}
    </group>
  )
}
