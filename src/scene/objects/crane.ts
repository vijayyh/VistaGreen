import { BoxGeometry, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { limb, plain } from './street'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const bar = (a: Vector3, b: Vector3, r: number) => limb(a, b, r, r, 4)
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => plain(new BoxGeometry(sx, sy, sz).translate(x, y, z))

/** Latticed square mast standing on y = 0. */
export function createCraneMast(height: number, half = 1.05): BufferGeometry {
  const parts: BufferGeometry[] = []
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const
  for (const [x, z] of corners) parts.push(bar(v(x, 0, z), v(x, height, z), 0.13))
  const bay = half * 2
  for (let y = 0, k = 0; y < height; y += bay, k++) {
    corners.forEach(([x, z], i) => {
      const [x2, z2] = corners[(i + 1) % 4]!
      const up = Math.min(height, y + bay)
      parts.push(bar(v(x, y, z), v(x2, y, z2), 0.06))
      parts.push(k % 2 ? bar(v(x, y, z), v(x2, up, z2), 0.06) : bar(v(x2, y, z2), v(x, up, z), 0.06))
    })
  }
  return mergeGeometries(parts)!
}

/** Everything that slews: jib towards −x, counter-jib, cab, tie rods, trolley, cable and hook. */
export function createCraneTop(jib = 55, counter = 20, drop = 25): BufferGeometry {
  const parts: BufferGeometry[] = []
  const truss = (from: number, to: number) => {
    const w = 0.7
    const top = 2.1
    const bay = 2
    for (const [y, z] of [[0.6, -w], [0.6, w], [top, 0]] as const) parts.push(bar(v(from, y, z), v(to, y, z), 0.1))
    const n = Math.round(Math.abs(to - from) / bay)
    const step = (to - from) / n
    for (let i = 0; i < n; i++) {
      const x = from + i * step
      for (const z of [-w, w]) {
        parts.push(bar(v(x, 0.6, z), v(x + step / 2, top, 0), 0.05), bar(v(x + step / 2, top, 0), v(x + step, 0.6, z), 0.05))
      }
      parts.push(bar(v(x, 0.6, -w), v(x + step, 0.6, w), 0.05))
    }
  }
  truss(-1, -jib)
  truss(1, counter)
  // Turntable, tower head, cab, counterweights
  parts.push(box(0, 0.1, 0, 2.6, 0.7, 2.6))
  for (const [x, z] of [[-0.9, -0.6], [0.9, -0.6], [0.9, 0.6], [-0.9, 0.6]] as const) parts.push(bar(v(x, 0.4, z), v(0, 7.6, 0), 0.11))
  parts.push(box(-1.9, -0.7, 1.7, 1.7, 2, 1.4))
  for (let i = 0; i < 4; i++) parts.push(box(counter - 1 - i * 1.05, -0.5, 0, 0.9, 2.6, 1.7))
  // Tie rods
  for (const x of [-jib * 0.42, -jib * 0.78, counter - 2]) parts.push(bar(v(0, 7.5, 0), v(x, 2.1, 0), 0.05))
  // Trolley, cable, hook block
  const at = -jib * 0.55
  parts.push(box(at, 0.35, 0, 1.6, 0.4, 1.5), bar(v(at - 0.25, 0.3, 0), v(at - 0.1, -drop, 0), 0.025), bar(v(at + 0.25, 0.3, 0), v(at + 0.1, -drop, 0), 0.025), box(at, -drop - 0.4, 0, 0.6, 0.9, 0.35))
  return mergeGeometries(parts)!
}
