import { city } from '@/data/city'
import { mulberry32 } from './terrain'

export type BlockKind = 'project' | 'park' | 'buildings'

export interface CityBlock {
  cx: number
  cz: number
  /** Paved size between road edges. */
  sx: number
  sz: number
  kind: BlockKind
}

export interface CityBuilding {
  x: number
  z: number
  w: number
  d: number
  h: number
  tone: number
}

const half = city.roadWidth / 2
const same = (a: readonly [number, number], x: number, z: number) => a[0] === x && a[1] === z

/** Blocks between consecutive grid lines. */
export function cityBlocks(): CityBlock[] {
  const g = city.grid
  const out: CityBlock[] = []
  for (let i = 0; i < g.length - 1; i++) {
    for (let j = 0; j < g.length - 1; j++) {
      const x0 = g[i]! + half
      const x1 = g[i + 1]! - half
      const z0 = g[j]! + half
      const z1 = g[j + 1]! - half
      const cx = (x0 + x1) / 2
      const cz = (z0 + z1) / 2
      const kind: BlockKind = city.projectBlocks.some((b) => same(b, cx, cz))
        ? 'project'
        : city.parkBlocks.some((b) => same(b, cx, cz))
          ? 'park'
          : 'buildings'
      out.push({ cx, cz, sx: x1 - x0, sz: z1 - z0, kind })
    }
  }
  return out
}

/** Neighbouring buildings: up to 2×2 lots per block, taller towards the centre. */
export function cityBuildings(blocks: CityBlock[]): CityBuilding[] {
  const rand = mulberry32(42)
  const out: CityBuilding[] = []
  for (const b of blocks) {
    if (b.kind !== 'buildings') continue
    const dist = Math.hypot(b.cx, b.cz)
    const hMax = dist < 300 ? 78 : 40
    const lotX = (b.sx - 16) / 2
    const lotZ = (b.sz - 16) / 2
    for (const ix of [-1, 1]) {
      for (const iz of [-1, 1]) {
        if (rand() < 0.12) continue // an open lot now and then
        const w = lotX * (0.48 + rand() * 0.38)
        const d = lotZ * (0.48 + rand() * 0.38)
        const x = b.cx + ix * (lotX / 2) + (rand() - 0.5) * (lotX - w) * 0.6
        const z = b.cz + iz * (lotZ / 2) + (rand() - 0.5) * (lotZ - d) * 0.6
        const h = 12 + Math.pow(rand(), 1.7) * hMax
        const tone = rand()
        // Taller ones step back near the top; lower ones often have a side wing.
        const shape = rand()
        if (h > 26 && shape < 0.7) {
          out.push({ x, z, w, d, h: h * (0.55 + shape * 0.3), tone })
          out.push({ x, z, w: w * 0.74, d: d * 0.74, h, tone })
        } else {
          out.push({ x, z, w, d, h, tone })
          if (shape > 0.45) out.push({ x: x + ix * w * 0.18, z: z - iz * d * 0.42, w: w * 0.5, d: d * 0.5, h: h * 0.6, tone })
        }
      }
    }
  }
  return out
}

/** Intersections (x, z) of the road grid. */
export function intersections(): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (const x of city.grid) for (const z of city.grid) out.push([x, z])
  return out
}

export const nearIntersection = (s: number, pad: number) => city.grid.some((g) => Math.abs(s - g) < half + pad)
