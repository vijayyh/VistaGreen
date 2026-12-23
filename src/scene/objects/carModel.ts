import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Side outline (z forward, y up) extruded across the car and rounded at the edges. */
function side(points: ReadonlyArray<readonly [number, number]>, width: number, bevel: number) {
  const s = new Shape()
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)))
  const g = new ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 })
  g.translate(0, 0, -(width - bevel * 2) / 2)
  g.rotateY(-Math.PI / 2) // outline x → car z
  g.deleteAttribute('uv')
  const flat = g.index ? g.toNonIndexed() : g
  flat.computeVertexNormals()
  return flat
}

const plain = (g: BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv')
  return n
}

const tinted = (g: BufferGeometry, colour: string, gain: number) => {
  const c = new Color(colour).multiplyScalar(gain)
  const n = g.attributes.position!.count
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3))
  return g
}

/** One saloon car, 4.5 m long, facing +z, standing on y = 0. */
export function createCar() {
  const body = side(
    [[-2.15, 0.42], [-2.2, 0.78], [-2.05, 0.98], [-1.5, 1.02], [1.0, 0.98], [2.0, 0.8], [2.2, 0.62], [2.18, 0.36], [1.8, 0.3], [-1.8, 0.3]],
    1.82,
    0.09,
  )
  const cabin = side([[-1.75, 0.98], [-1.15, 1.42], [0.05, 1.45], [0.95, 0.98]], 1.56, 0.07)
  const wheels = [-1.35, 1.38].flatMap((z) =>
    [-0.82, 0.82].map((x) => {
      const w = new CylinderGeometry(0.33, 0.33, 0.24, 14)
      w.rotateZ(Math.PI / 2)
      w.translate(x, 0.33, z)
      return plain(w)
    }),
  )
  const lamp = (x: number, y: number, z: number, w: number, colour: string, gain: number) => {
    const g = new BoxGeometry(w, 0.13, 0.06)
    g.translate(x, y, z)
    return tinted(plain(g), colour, gain)
  }
  return {
    body,
    dark: mergeGeometries([cabin, ...wheels])!,
    lamps: mergeGeometries([
      lamp(-0.66, 0.68, 2.28, 0.36, '#fff0d0', 5),
      lamp(0.66, 0.68, 2.28, 0.36, '#fff0d0', 5),
      lamp(-0.64, 0.82, -2.27, 0.42, '#ff2a14', 2.4),
      lamp(0.64, 0.82, -2.27, 0.42, '#ff2a14', 2.4),
    ])!,
  }
}
