import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, type BufferGeometry, type Material } from 'three'
import { city } from '@/data/city'
import { introKeys } from '@/data/waypoints'
import { cityBlocks, cityBuildings, intersections, nearIntersection, type CityBlock } from '@/lib/city'
import { mulberry32 } from '@/lib/terrain'
import { Boxes, unitBox, type BoxSpec } from '../objects/shared'
import { createWindowMaterial } from '../materials/windowMaterial'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { createCar } from '../objects/carModel'
import { createCrown, foliageMaterial, leafTones } from '../objects/foliage'
import { barkMaterial, createLampPost, createTrunk, glowTexture } from '../objects/street'
import { onNight } from '../timeOfDay'
import Gardens from './Gardens'
import { lampPool } from './lampPool'

export interface CityQuality {
  cars: number
  streetTrees: boolean
  shadows: boolean
}

const mat = {
  asphalt: withSurfaceDetail(new MeshStandardMaterial({ color: '#6f726f', roughness: 0.92 }), 'asphalt'),
  pavement: withSurfaceDetail(new MeshStandardMaterial({ color: '#d9d3c7', roughness: 0.9 }), 'paving'),
  grass: withSurfaceDetail(new MeshStandardMaterial({ color: '#97ad7f', roughness: 1 }), 'grass'),
  marking: new MeshStandardMaterial({ color: '#cfc9bd', roughness: 0.8 }),
  pole: new MeshStandardMaterial({ color: '#2c302f', roughness: 0.45, metalness: 0.7 }),
  lamp: new MeshStandardMaterial({ color: '#fbf6e8', emissive: '#ffc987', emissiveIntensity: 2.4 }),
  roofUnit: withSurfaceDetail(new MeshStandardMaterial({ color: '#c4c5c5', roughness: 0.8 }), 'concrete'),
  car: new MeshStandardMaterial({ roughness: 0.12, metalness: 0.6 }),
  carGlass: new MeshStandardMaterial({ color: '#5b686e', roughness: 0.05, metalness: 0.9 }),
  carLamps: new MeshBasicMaterial({ vertexColors: true }),
}
const canopyGeo = createCrown(140)
const carGeo = createCar()

/** Warm pool of light under each street lamp. */
const { geometry: poolGeo, material: poolMat } = lampPool
const beamMat = new MeshBasicMaterial({ map: glowTexture('beam'), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })
/** Headlight cone lying on the road, starting at the car's nose and reaching 11 m ahead (+z). */
const beamGeo = new PlaneGeometry(7, 11).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.06, 7.6)
const trunkGeo = createTrunk()
const postGeo = createLampPost()
const bark = barkMaterial()

onNight((n) => {
  beamMat.opacity = n * 0.9
  beamMat.color.setScalar(1.6)
  beamMat.visible = n > 0.02
  mat.lamp.emissiveIntensity = 1.6 + n * 6
  // Lamps glow, but daylight outshines them.
  mat.carLamps.color.setScalar(0.35 + n * 0.65)
})

/** Many copies of one shape: [x, y, z, scale across, scale up, turn]. */
type Placed = readonly [number, number, number, number, number, number]
function Copies({ items, geometry, material, shadows }: { items: Placed[]; geometry: BufferGeometry; material: Material; shadows: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    items.forEach(([x, y, z, w, h, turn], i) => {
      d.position.set(x, y, z)
      d.scale.set(w, h, w)
      d.rotation.set(0, turn, 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadows} receiveShadow={shadows} raycast={() => null} />
}

function LampPools({ heads }: { heads: BoxSpec[] }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    heads.forEach(([x, , z], i) => {
      d.position.set(x, city.curb + 0.09, z)
      d.scale.set(21, 1, 21)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [heads])
  return <instancedMesh ref={ref} args={[poolGeo, poolMat, heads.length]} raycast={() => null} />
}

/** No tree right in front of the opening view. */
const [viewX, , viewZ] = introKeys[0]!.position
const blocksOpening = (x: number, z: number) => Math.hypot(x - viewX, z - viewZ) < 42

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
  // Garden paths leading to each project from the four streets.
  const paths = useMemo<BoxSpec[]>(
    () =>
      blocks
        .filter((b) => b.kind !== 'buildings')
        .flatMap((b) => [
          [b.cx, city.curb + 0.045, b.cz, b.sx - 20, 0.05, 5] as BoxSpec,
          [b.cx, city.curb + 0.045, b.cz, 5, 0.052, b.sz - 20] as BoxSpec,
        ]),
    [blocks],
  )
  return (
    <>
      <Boxes specs={paths} material={mat.pavement} shadows={shadows} />
      <Boxes specs={paving} material={mat.pavement} shadows={shadows} />
      <Boxes specs={lawns} material={mat.grass} shadows={shadows} />
    </>
  )
}

/** Streetlights and street trees along every block edge; tree clusters in parks. */
function Streetscape({ blocks, trees, shadows }: { blocks: CityBlock[]; trees: boolean; shadows: boolean }) {
  const { poles, heads, trunks, canopies } = useMemo(() => {
    const rand = mulberry32(9)
    const poles: Placed[] = []
    const heads: BoxSpec[] = []
    const trunks: Placed[] = []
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
          poles.push([x, y0, z, 1, 1, e.along === 'x' ? (e.out > 0 ? 0 : Math.PI) : e.out > 0 ? Math.PI / 2 : -Math.PI / 2])
          const [hxp, hzp] = e.along === 'x' ? [x, z + e.out * 1.75] : [x + e.out * 1.75, z]
          // The lit underside of the head.
          heads.push([hxp, y0 + 8.0, hzp, e.along === 'x' ? 0.26 : 0.86, 0.04, e.along === 'x' ? 0.86 : 0.26])
          if (!trees || b.kind === 'park') continue
          const ta = a + 15
          if (Math.abs(ta - c) > len / 2 - 8) continue
          const inset = 2.2
          const [tx, tz] = e.along === 'x' ? [ta, e.fixed - e.out * inset] : [e.fixed - e.out * inset, ta]
          if (blocksOpening(tx, tz)) continue
          trunks.push([tx, y0, tz, 3, 4.4, tx + tz])
          canopies.push([tx, y0 + 5 + rand(), tz, 2.4 + rand() * 0.9])
        }
      }
      if (trees && b.kind !== 'park' && b.kind !== 'buildings') {
        // Planted edges around VistaGreen's own plots, clear of the paths.
        for (let i = 0; i < 44; i++) {
          const t = (i / 44) * Math.PI * 2 + rand() * 0.1
          const k = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)))
          const reach = (Math.min(b.sx, b.sz) / 2 - 20 - rand() * 9) * k
          const x = b.cx + Math.cos(t) * reach
          const z = b.cz + Math.sin(t) * reach
          if (Math.abs(x - b.cx) < 7 || Math.abs(z - b.cz) < 7 || blocksOpening(x, z)) continue
          const r = 2.6 + rand() * 1.8
          trunks.push([x, y0, z, 3 + r * 0.4, 3 + r * 0.8, x + z])
          canopies.push([x, y0 + 2.8 + r, z, r])
        }
      }
      if (b.kind === 'park') {
        for (let i = 0; i < 46; i++) {
          const x = b.cx + (rand() - 0.5) * (b.sx - 26)
          const z = b.cz + (rand() - 0.5) * (b.sz - 26)
          const r = 3 + rand() * 3.5
          trunks.push([x, y0, z, 3 + r * 0.5, 3 + r * 0.8, x + z])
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
    const tones = leafTones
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
      <Copies items={poles} geometry={postGeo} material={mat.pole} shadows={false} />
      <Boxes specs={heads} material={mat.lamp} shadows={false} />
      <LampPools heads={heads} />
      <Copies items={trunks} geometry={trunkGeo} material={bark} shadows={shadows} />
      <instancedMesh ref={canopyRef} args={[canopyGeo, foliageMaterial(), canopies.length]} castShadow={shadows} receiveShadow={shadows} />
    </>
  )
}

function Buildings({ blocks, shadows }: { blocks: CityBlock[]; shadows: boolean }) {
  const buildings = useMemo(() => cityBuildings(blocks), [blocks])
  const material = useMemo(() => createWindowMaterial(), [])
  const ref = useRef<InstancedMesh>(null)
  const roofUnits = useMemo<BoxSpec[]>(
    () =>
      buildings.flatMap((b, n) => {
        const rand = mulberry32(400 + n)
        const top = b.h + city.curb
        const out: BoxSpec[] = [
          [b.x - b.w * 0.18, top + 1.6, b.z, b.w * 0.26, 3.2, b.d * 0.3],
          [b.x, top + 0.1, b.z, b.w + 0.5, 0.2, b.d + 0.5],
        ]
        // Parapet
        for (const s of [-1, 1]) {
          out.push([b.x, top + 0.7, b.z + (s * b.d) / 2, b.w + 0.7, 1.2, 0.4], [b.x + (s * b.w) / 2, top + 0.7, b.z, 0.4, 1.2, b.d + 0.7])
        }
        // Air handling units and ducts
        for (let i = 0; i < 6; i++) {
          const x = b.x + b.w * (0.05 + rand() * 0.36)
          const z = b.z + b.d * (rand() - 0.5) * 0.76
          out.push([x, top + 0.9, z, 1.6 + rand() * 2.4, 1.2 + rand() * 0.8, 1.6 + rand() * 1.8])
        }
        out.push([b.x + b.w * 0.18, top + 0.5, b.z - b.d * 0.1, b.w * 0.36, 0.5, 0.6])
        return out
      }),
    [buildings],
  )

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    const color = new Color()
    // Wall materials: limestone, pale concrete, cream stone, white render, grey stone, sand render.
    const tones = ['#f4f3f0', '#e3e5e6', '#e4ddd0', '#f1eee8', '#cdd2d5', '#d6cfc4']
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
  const lamps = useRef<InstancedMesh>(null)
  const beams = useRef<InstancedMesh>(null)
  const cars = useMemo<Car[]>(() => {
    const rand = mulberry32(77)
    const lanes = [-5.25, -1.75, 1.75, 5.25]
    // Every lane moves at its own pace, with cars spread along it, so nobody drives through anybody.
    const all = (['x', 'z'] as const).flatMap((axis) => city.grid.flatMap((road) => lanes.map((lane) => ({ axis, road, lane, speed: 7 + rand() * 6, offset: rand() }))))
    const perLane = Math.max(1, Math.ceil(count / all.length))
    return Array.from({ length: count }, (_, i) => {
      const { axis, road, lane, speed, offset } = all[i % all.length]!
      const slot = Math.floor(i / all.length)
      // On the z roads the right-hand side is the other one.
      const dir = (axis === 'z' ? -lane : lane) > 0 ? 1 : -1
      return { axis, road, lane, dir, s: (((slot + offset + (rand() - 0.5) * 0.5) / perLane) * 2 - 1) * E, speed }
    })
  }, [count])

  useLayoutEffect(() => {
    const colors = ['#e8e6e0', '#b9b9b6', '#7d8284', '#33383c', '#15181a', '#5b1f1c', '#23364f', '#8a7758', '#d8d5cc']
    const c = new Color()
    cars.forEach((_, i) => body.current?.setColorAt(i, c.set(colors[i % colors.length]!)))
    if (body.current?.instanceColor) body.current.instanceColor.needsUpdate = true
  }, [cars])

  const d = useMemo(() => new Object3D(), [])
  useFrame((_, delta) => {
    const b = body.current
    const cb = cabin.current
    const lm = lamps.current
    const bm = beams.current
    if (!b || !cb || !lm || !bm) return
    const dt = Math.min(delta, 0.1)
    cars.forEach((car, i) => {
      car.s += car.dir * car.speed * dt
      if (car.s > E) car.s = -E
      else if (car.s < -E) car.s = E
      const across = car.road + car.lane
      if (car.axis === 'z') d.position.set(across, 0, car.s)
      else d.position.set(car.s, 0, across)
      d.rotation.set(0, car.axis === 'z' ? (car.dir > 0 ? 0 : Math.PI) : car.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
      d.position.y = 0.1
      d.updateMatrix()
      b.setMatrixAt(i, d.matrix)
      cb.setMatrixAt(i, d.matrix)
      lm.setMatrixAt(i, d.matrix)
      bm.setMatrixAt(i, d.matrix)
    })
    b.instanceMatrix.needsUpdate = true
    cb.instanceMatrix.needsUpdate = true
    lm.instanceMatrix.needsUpdate = true
    bm.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={body} args={[carGeo.body, mat.car, count]} frustumCulled={false} />
      <instancedMesh ref={lamps} args={[carGeo.lamps, mat.carLamps, count]} frustumCulled={false} />
      <instancedMesh ref={beams} args={[beamGeo, beamMat, count]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={cabin} args={[carGeo.dark, mat.carGlass, count]} frustumCulled={false} />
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
      {quality.streetTrees && <Gardens shadows={quality.shadows} />}
      {quality.cars > 0 && <Traffic count={quality.cars} />}
    </group>
  )
}

export default memo(City)
