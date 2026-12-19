import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { city } from '@/data/city'
import { cityBlocks, cityBuildings, intersections, nearIntersection, type CityBlock } from '@/lib/city'
import { mulberry32 } from '@/lib/terrain'
import { Boxes, unitBox, type BoxSpec } from '../objects/shared'
import { createWindowMaterial } from '../materials/windowMaterial'
import { withSurfaceDetail } from '../materials/surfaceDetail'

export interface CityQuality {
  cars: number
  streetTrees: boolean
  shadows: boolean
}

const mat = {
  asphalt: withSurfaceDetail(new MeshStandardMaterial({ color: '#6f726f', roughness: 0.92 }), 'asphalt'),
  pavement: withSurfaceDetail(new MeshStandardMaterial({ color: '#d9d3c7', roughness: 0.9 }), 'paving'),
  grass: withSurfaceDetail(new MeshStandardMaterial({ color: '#97ad7f', roughness: 1 }), 'grass'),
  marking: new MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.8 }),
  pole: new MeshStandardMaterial({ color: '#6c726e', roughness: 0.5, metalness: 0.5 }),
  lamp: new MeshStandardMaterial({ color: '#fbf6e8', emissive: '#fff1cc', emissiveIntensity: 0.35 }),
  trunk: new MeshStandardMaterial({ color: '#7d6a55', roughness: 1 }),
  canopy: new MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
  roofUnit: new MeshStandardMaterial({ color: '#cdc8be', roughness: 0.9 }),
  car: new MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }),
  carGlass: new MeshStandardMaterial({ color: '#3b4744', roughness: 0.15, metalness: 0.6 }),
}
const canopyGeo = new IcosahedronGeometry(1, 0)
const half = city.roadWidth / 2
const E = city.extent

function Roads() {
  const roads = useMemo<BoxSpec[]>(
    () => city.grid.flatMap((g) => [[g, 0.05, 0, city.roadWidth, 0.1, E * 2] as BoxSpec, [0, 0.05, g, E * 2, 0.1, city.roadWidth] as BoxSpec]),
    [],
  )
  const markings = useMemo<BoxSpec[]>(() => {
    const out: BoxSpec[] = []
    // Dashed centre lines
    for (const g of city.grid) {
      for (let s = -E + 4; s < E - 4; s += 10) {
        if (nearIntersection(s, 4)) continue
        out.push([g, 0.11, s, 0.22, 0.02, 3.6], [s, 0.11, g, 3.6, 0.02, 0.22])
      }
    }
    // Zebra crossings on every approach of every intersection
    for (const [x, z] of intersections()) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const o = -half + 1 + k * 1.72
          out.push([x + o, 0.11, z + side * (half + 3), 0.8, 0.02, 4.2])
          out.push([x + side * (half + 3), 0.11, z + o, 4.2, 0.02, 0.8])
        }
      }
    }
    return out
  }, [])
  return (
    <>
      <Boxes specs={roads} material={mat.asphalt} shadows={false} />
      <Boxes specs={markings} material={mat.marking} shadows={false} />
    </>
  )
}

function Blocks({ blocks, shadows }: { blocks: CityBlock[]; shadows: boolean }) {
  const paving = useMemo<BoxSpec[]>(() => blocks.map((b) => [b.cx, city.curb / 2, b.cz, b.sx, city.curb, b.sz]), [blocks])
  const lawns = useMemo<BoxSpec[]>(
    () =>
      blocks
        .filter((b) => b.kind !== 'buildings')
        .map((b) => {
          const inset = b.kind === 'park' ? 8 : 14
          return [b.cx, city.curb + 0.02, b.cz, b.sx - inset * 2, 0.04, b.sz - inset * 2] as BoxSpec
        }),
    [blocks],
  )
  return (
    <>
      <Boxes specs={paving} material={mat.pavement} shadows={shadows} />
      <Boxes specs={lawns} material={mat.grass} shadows={shadows} />
    </>
  )
}

/** Streetlights and street trees along every block edge; tree clusters in parks. */
function Streetscape({ blocks, trees, shadows }: { blocks: CityBlock[]; trees: boolean; shadows: boolean }) {
  const { poles, heads, trunks, canopies } = useMemo(() => {
    const rand = mulberry32(9)
    const poles: BoxSpec[] = []
    const heads: BoxSpec[] = []
    const trunks: BoxSpec[] = []
    const canopies: Array<[number, number, number, number]> = []
    const y0 = city.curb
    for (const b of blocks) {
      const hx = b.sx / 2
      const hz = b.sz / 2
      // Each edge: (fixed axis value, direction of travel, outward normal)
      const edges = [
        { fixed: b.cz + hz - 1.4, along: 'x' as const, out: 1 },
        { fixed: b.cz - hz + 1.4, along: 'x' as const, out: -1 },
        { fixed: b.cx + hx - 1.4, along: 'z' as const, out: 1 },
        { fixed: b.cx - hx + 1.4, along: 'z' as const, out: -1 },
      ]
      for (const e of edges) {
        const len = e.along === 'x' ? b.sx : b.sz
        const c = e.along === 'x' ? b.cx : b.cz
        for (let s = -len / 2 + 10; s <= len / 2 - 10; s += 30) {
          const a = c + s
          const [x, z] = e.along === 'x' ? [a, e.fixed] : [e.fixed, a]
          poles.push([x, y0 + 4, z, 0.18, 8, 0.18])
          const [hxp, hzp] = e.along === 'x' ? [x, z + e.out * 0.8] : [x + e.out * 0.8, z]
          heads.push([hxp, y0 + 8, hzp, e.along === 'x' ? 0.5 : 1.6, 0.22, e.along === 'x' ? 1.6 : 0.5])
          if (!trees || b.kind === 'park') continue
          const ta = a + 15
          if (Math.abs(ta - c) > len / 2 - 8) continue
          const inset = 2.2
          const [tx, tz] = e.along === 'x' ? [ta, e.fixed - e.out * inset] : [e.fixed - e.out * inset, ta]
          trunks.push([tx, y0 + 1.6, tz, 0.35, 3.2, 0.35])
          canopies.push([tx, y0 + 5 + rand(), tz, 2.4 + rand() * 0.9])
        }
      }
      if (b.kind === 'park') {
        for (let i = 0; i < 46; i++) {
          const x = b.cx + (rand() - 0.5) * (b.sx - 26)
          const z = b.cz + (rand() - 0.5) * (b.sz - 26)
          const r = 3 + rand() * 3.5
          trunks.push([x, y0 + 1.6, z, 0.45, 3.2, 0.45])
          canopies.push([x, y0 + 3 + r, z, r])
        }
      }
    }
    return { poles, heads, trunks, canopies }
  }, [blocks, trees])

  const canopyRef = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = canopyRef.current
    if (!m) return
    const d = new Object3D()
    const color = new Color()
    const tones = ['#8fa58c', '#7f9a7c', '#a3b39a', '#6f8a6c']
    canopies.forEach(([x, y, z, r], i) => {
      d.position.set(x, y, z)
      d.scale.set(r, r * 1.15, r)
      d.rotation.set(0, i * 1.7, 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, color.set(tones[i % tones.length]!))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [canopies])

  return (
    <>
      <Boxes specs={poles} material={mat.pole} shadows={false} />
      <Boxes specs={heads} material={mat.lamp} shadows={false} />
      <Boxes specs={trunks} material={mat.trunk} shadows={false} />
      <instancedMesh ref={canopyRef} args={[canopyGeo, mat.canopy, canopies.length]} castShadow={shadows} receiveShadow={shadows} />
    </>
  )
}

function Buildings({ blocks, shadows }: { blocks: CityBlock[]; shadows: boolean }) {
  const buildings = useMemo(() => cityBuildings(blocks), [blocks])
  const material = useMemo(() => createWindowMaterial(), [])
  const ref = useRef<InstancedMesh>(null)
  const roofUnits = useMemo<BoxSpec[]>(
    () =>
      buildings.flatMap((b) => [
        [b.x - b.w * 0.18, b.h + 1.4, b.z, b.w * 0.3, 2.8, b.d * 0.35] as BoxSpec,
        [b.x, b.h + 0.4, b.z, b.w + 0.6, 0.8, b.d + 0.6] as BoxSpec,
      ]),
    [buildings],
  )

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    const color = new Color()
    // Wall materials: limestone, pale concrete, buff brick, warm render, grey stone, dark brick.
    const tones = ['#e6dfd1', '#d4d1ca', '#b9a283', '#e2d6c2', '#c3c1ba', '#8f7a68']
    buildings.forEach((b, i) => {
      d.position.set(b.x, city.curb + b.h / 2, b.z)
      d.scale.set(b.w, b.h, b.d)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, color.set(tones[Math.floor(b.tone * tones.length)]!))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [buildings])

  return (
    <>
      <instancedMesh ref={ref} args={[unitBox, material, buildings.length]} castShadow={shadows} receiveShadow={shadows} />
      <Boxes specs={roofUnits} material={mat.roofUnit} shadows={shadows} />
    </>
  )
}

interface Car {
  axis: 'x' | 'z'
  road: number
  lane: number
  dir: 1 | -1
  s: number
  speed: number
}

/** Traffic: cars drive their lanes and loop at the city edge. Matrices are mutated per frame, never React state. */
function Traffic({ count }: { count: number }) {
  const body = useRef<InstancedMesh>(null)
  const cabin = useRef<InstancedMesh>(null)
  const cars = useMemo<Car[]>(() => {
    const rand = mulberry32(77)
    const lanes = [-5.25, -1.75, 1.75, 5.25]
    return Array.from({ length: count }, () => {
      const lane = lanes[Math.floor(rand() * lanes.length)]!
      return {
        axis: rand() < 0.5 ? 'x' : 'z',
        road: city.grid[Math.floor(rand() * city.grid.length)]!,
        lane,
        dir: lane > 0 ? 1 : -1,
        s: (rand() * 2 - 1) * E,
        speed: 7 + rand() * 7,
      }
    })
  }, [count])

  useLayoutEffect(() => {
    const colors = ['#f2f0ea', '#d9d6cf', '#9aa19c', '#5d6661', '#2f3833', '#b9a48c', '#8fa58c', '#a88b5c', '#e9e5dc']
    const c = new Color()
    cars.forEach((_, i) => body.current?.setColorAt(i, c.set(colors[i % colors.length]!)))
    if (body.current?.instanceColor) body.current.instanceColor.needsUpdate = true
  }, [cars])

  const d = useMemo(() => new Object3D(), [])
  useFrame((_, delta) => {
    const b = body.current
    const cb = cabin.current
    if (!b || !cb) return
    const dt = Math.min(delta, 0.1)
    cars.forEach((car, i) => {
      car.s += car.dir * car.speed * dt
      if (car.s > E) car.s = -E
      else if (car.s < -E) car.s = E
      const across = car.road + car.lane
      if (car.axis === 'z') d.position.set(across, 0, car.s)
      else d.position.set(car.s, 0, across)
      d.rotation.set(0, car.axis === 'z' ? (car.dir > 0 ? 0 : Math.PI) : car.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
      d.position.y = 0.85
      d.scale.set(1.85, 1.0, 4.4)
      d.updateMatrix()
      b.setMatrixAt(i, d.matrix)
      d.position.y = 1.65
      d.scale.set(1.6, 0.7, 2.3)
      d.updateMatrix()
      cb.setMatrixAt(i, d.matrix)
    })
    b.instanceMatrix.needsUpdate = true
    cb.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={body} args={[unitBox, mat.car, count]} frustumCulled={false} />
      <instancedMesh ref={cabin} args={[unitBox, mat.carGlass, count]} frustumCulled={false} />
    </>
  )
}

function City({ quality }: { quality: CityQuality }) {
  const blocks = useMemo(() => cityBlocks(), [])
  return (
    <group>
      <Roads />
      <Blocks blocks={blocks} shadows={quality.shadows} />
      <Streetscape blocks={blocks} trees={quality.streetTrees} shadows={quality.shadows} />
      <Buildings blocks={blocks} shadows={quality.shadows} />
      {quality.cars > 0 && <Traffic count={quality.cars} />}
    </group>
  )
}

export default memo(City)
