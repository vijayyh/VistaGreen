import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, InstancedMesh, DoubleSide, MeshStandardMaterial, Object3D } from 'three'
import { mulberry32 } from '@/lib/terrain'
import { timeUniforms } from '../timeOfDay'

/** Flocks circling the valley: radius, height, start angle, speed (m/s, sign = direction), birds, centre. */
const flocks = [
  { r: 120, y: 196, a: 0.4, v: 13, n: 9, x: 0, z: 0 },
  { r: 560, y: 208, a: 2.3, v: -15, n: 15, x: 0, z: 0 },
  { r: 74, y: 40, a: 1.2, v: 10, n: 7, x: 30, z: 20 },
  { r: 300, y: 262, a: 3.4, v: 14, n: 12, x: -120, z: 240 },
  { r: 420, y: 700, a: 0.9, v: 16, n: 11, x: 0, z: 100 },
]

/** A gull, nose towards +z, 1.7 m across: rounded body, fanned tail, wings of an arm and a hand. */
function gull() {
  const pos: number[] = []
  const col: number[] = []
  const index: number[] = []
  const add = (x: number, y: number, z: number, c: number) => {
    pos.push(x, y, z)
    col.push(c, c, c * 1.01)
    return pos.length / 3 - 1
  }
  // Body: rings along its length.
  const rings = [[0.36, 0.006], [0.29, 0.03], [0.2, 0.056], [0.05, 0.085], [-0.12, 0.072], [-0.26, 0.036], [-0.34, 0.016]] as const
  const M = 8
  rings.forEach(([z, r], j) => {
    for (let i = 0; i < M; i++) {
      const a = (i / M) * Math.PI * 2
      add(Math.cos(a) * r, Math.sin(a) * r * 0.9 + (j < 3 ? 0.015 : 0), z, j === 0 ? 0.35 : 0.96 - (Math.sin(a) > 0.5 && j > 2 ? 0.25 : 0))
      if (j) {
        const p = (j - 1) * M
        const q = j * M
        const k = (i + 1) % M
        index.push(p + i, q + i, p + k, p + k, q + i, q + k)
      }
    }
  })
  const t = [add(0, 0.005, -0.28, 0.95), add(-0.1, 0, -0.5, 0.95), add(0.1, 0, -0.5, 0.95)]
  index.push(t[0]!, t[1]!, t[2]!)
  // Wings: span, front edge, back edge, tone (dark hand feathers at the tips).
  const wing = [[0.05, 0.13, -0.09, 0.72], [0.22, 0.17, -0.07, 0.7], [0.4, 0.18, -0.04, 0.68], [0.6, 0.11, -0.08, 0.6], [0.76, 0.02, -0.12, 0.3], [0.88, -0.1, -0.17, 0.08]] as const
  for (const s of [-1, 1]) {
    let last: [number, number] | null = null
    for (const [x, f, b, c] of wing) {
      const now: [number, number] = [add(x * s, 0.045, f, c), add(x * s, 0.035, b, Math.min(0.95, c + 0.2))]
      if (last) index.push(last[0], now[0], last[1], last[1], now[0], now[1])
      last = now
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const feather = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide })
feather.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniforms.uTime
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    {
      // Beats, then a glide; every bird keeps its own time. The hand lags behind the arm.
      float me = float(gl_InstanceID) * 1.73;
      float glide = smoothstep(-0.35, 0.5, sin(uTime * 0.45 + me));
      float beat = uTime * (7.6 + sin(me) * 0.9) + me;
      float span = max(abs(position.x) - 0.045, 0.0);
      float arm = min(span, 0.36);
      float hand = max(span - 0.36, 0.0);
      transformed.y += arm * mix(0.2, sin(beat) * 0.85, glide) + hand * mix(0.02, sin(beat - 0.8) * 1.15, glide);
      transformed.x *= 1.0 - 0.1 * abs(sin(beat)) * glide;
      transformed.y -= sin(beat) * 0.035 * glide;
    }`,
  )
}
feather.customProgramCacheKey = () => 'vg-gull-v1'

const SIZE = 1.5

export default function Birds() {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(gull, [])
  const birds = useMemo(() => {
    const rand = mulberry32(12)
    return flocks.flatMap((f) =>
      // A loose, uneven V behind the leader.
      Array.from({ length: f.n }, (_, i) => {
        const row = Math.ceil(i / 2)
        const side = i % 2 ? 1 : -1
        return { f, back: row * 5.5 + (rand() - 0.5) * 4, out: side * row * 4 + (rand() - 0.5) * 3, up: (rand() - 0.5) * 5, sway: rand() * 6, size: SIZE * (0.88 + rand() * 0.24) }
      }),
    )
  }, [])
  const d = useMemo(() => new Object3D(), [])

  useFrame(() => {
    const m = ref.current
    if (!m) return
    const t = timeUniforms.uTime.value
    birds.forEach((b, i) => {
      const { f } = b
      const dir = Math.sign(f.v)
      const r = f.r + b.out + Math.sin(t * 0.3 + b.sway) * 2.5 + Math.sin(t * 0.07 + f.a) * f.r * 0.1
      const a = f.a + ((t * Math.abs(f.v) - b.back) * dir) / f.r
      d.position.set(f.x + Math.cos(a) * r, f.y + b.up + Math.sin(t * 0.42 + b.sway) * 1.8 + Math.sin(a * 2) * 7, f.z + Math.sin(a) * r)
      // Nose along the circle, leaning into the turn.
      d.rotation.set(0, -a + (dir > 0 ? 0 : Math.PI), 0)
      d.rotateZ(dir * -0.2 + Math.sin(t * 0.5 + b.sway) * 0.1)
      d.scale.setScalar(b.size)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geometry, feather, birds.length]} frustumCulled={false} raycast={() => null} />
}
