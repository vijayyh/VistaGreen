import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { city } from '@/data/city'
import { introKeys } from '@/data/waypoints'
import { mulberry32 } from '@/lib/terrain'
import { createCrown, foliageMaterial } from '../objects/foliage'
import { plain } from '../objects/street'
import { onNight } from '../timeOfDay'
import { lampPool } from './lampPool'

/** x, y, z, scale across, scale up, turn, colour. */
type Item = readonly [number, number, number, number, number, number, string?]

function Copies({ items, geometry, material, shadows = false }: { items: Item[]; geometry: BufferGeometry; material: Material; shadows?: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new Object3D()
    const c = new Color()
    items.forEach(([x, y, z, w, h, turn, tone], i) => {
      d.position.set(x, y, z)
      d.scale.set(w, h, w)
      d.rotation.set(0, turn, 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      if (tone) m.setColorAt(i, c.set(tone))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadows} receiveShadow={shadows} raycast={() => null} />
}

const metal = new MeshStandardMaterial({ color: '#2c302f', roughness: 0.45, metalness: 0.7 })
const timber = new MeshStandardMaterial({ color: '#9a7350', roughness: 0.7 })
const cloth = new MeshStandardMaterial({ roughness: 0.9 })
const lens = new MeshStandardMaterial({ color: '#fbf6e8', emissive: '#ffc987' })
onNight((n) => (lens.emissiveIntensity = 0.4 + n * 6))

const shrubGeo = createCrown(34, 31, 1.5)
const post = plain(new CylinderGeometry(0.07, 0.08, 0.8, 8).translate(0, 0.4, 0))
const cap = plain(new CylinderGeometry(0.085, 0.085, 0.12, 8).translate(0, 0.86, 0))
const bench = mergeGeometries([
  ...[-0.19, 0, 0.19].map((z) => plain(new BoxGeometry(1.9, 0.05, 0.16).translate(0, 0.45, z))),
  ...[0.62, 0.8].map((y) => plain(new BoxGeometry(1.9, 0.13, 0.04).translate(0, y, -0.29))),
  ...[-0.75, 0.75].map((x) => plain(new BoxGeometry(0.07, 0.45, 0.5).translate(x, 0.22, 0))),
])!
/** A standing or walking figure, 1.75 m tall; far enough away to read by its outline alone. */
const person = mergeGeometries([
  plain(new CapsuleGeometry(0.075, 0.68, 2, 6).rotateX(0.24).translate(0.09, 0.42, 0.09)),
  plain(new CapsuleGeometry(0.075, 0.68, 2, 6).rotateX(-0.24).translate(-0.09, 0.42, -0.09)),
  plain(new CapsuleGeometry(0.17, 0.4, 3, 8).scale(1, 1, 0.68).translate(0, 1.12, 0)),
  plain(new CapsuleGeometry(0.05, 0.5, 2, 5).rotateX(-0.2).translate(0.23, 1.08, 0)),
  plain(new CapsuleGeometry(0.05, 0.5, 2, 5).rotateX(0.2).translate(-0.23, 1.08, 0)),
  plain(new SphereGeometry(0.115, 8, 6).translate(0, 1.63, 0)),
])!

/** Half-size of what stands on each project block, so planting stays clear of it. */
const footprints: Record<string, readonly [number, number]> = {
  '0,0': [42, 42],
  '-180,180': [40, 20],
  '180,180': [40, 28],
  '-180,-180': [36, 27],
  '180,-180': [26, 31],
  '0,180': [20, 30],
}
const greens = ['#5f8040', '#4f7238', '#7b9148', '#6d8a52', '#8a9a55', '#8d7f9e']
const clothes = ['#2f3a44', '#8a3b2c', '#d8d0c0', '#5b6b54', '#22262a', '#b99a66', '#6d7f92', '#efe9dc']

/** The grounds of every VistaGreen project: planted beds, lit paths, benches and people. */
function Gardens({ shadows, people = true }: { shadows: boolean; people?: boolean }) {
  const { shrubs, bollards, pools, benches, figures } = useMemo(() => {
    const rand = mulberry32(58)
    const shrubs: Item[] = []
    const bollards: Item[] = []
    const pools: Item[] = []
    const benches: Item[] = []
    const figures: Item[] = []
    const y0 = city.curb + 0.05
    const [vx, , vz] = introKeys[0]!.position
    const inView = (x: number, z: number) => Math.hypot(x - vx, z - vz) < 26

    const bed = (x: number, z: number, long: number, wide: number, turn: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const u = (rand() - 0.5) * long
        const v = (rand() - 0.5) * wide
        const px = x + Math.cos(turn) * u - Math.sin(turn) * v
        const pz = z + Math.sin(turn) * u + Math.cos(turn) * v
        if (inView(px, pz)) continue
        const r = 0.45 + rand() * 0.6
        shrubs.push([px, y0 + r * 0.55, pz, r * 1.2, r, rand() * 6, greens[Math.floor(rand() * greens.length)]])
      }
    }

    for (const [cx, cz] of city.projectBlocks) {
      const [fx, fz] = footprints[`${cx},${cz}`]!
      // The four paths meet at the building.
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const from = dx ? fx : fz
        const turn = dx ? 0 : Math.PI / 2
        for (let s = from + 3, k = 0; s < 80; s += 8, k++) {
          for (const side of [-1, 1]) {
            const x = cx + dx * s + (dx ? 0 : side * 3)
            const z = cz + dz * s + (dx ? side * 3 : 0)
            if (inView(x, z)) continue
            bollards.push([x, y0, z, 1, 1, 0])
            pools.push([x, city.curb + 0.13, z, 5.5, 1, 0])
            const bx = x + (dx ? dx * 4 : side * 2.4)
            const bz = z + (dx ? side * 2.4 : dz * 4)
            if ((k + (side > 0 ? 1 : 0)) % 3 !== 2) bed(bx, bz, 6.4, 2, turn, 13)
            else benches.push([bx, y0, bz, 1, 1, dx ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2])
          }
        }
        if (people) {
          for (let i = 0; i < 7; i++) {
            const s = from + 2 + rand() * (76 - from)
            const off = (rand() - 0.5) * 3.8
            const x = cx + dx * s + (dx ? 0 : off)
            const z = cz + dz * s + (dx ? off : 0)
            if (inView(x, z)) continue
            const away = rand() > 0.5 ? Math.PI : 0
            const size = 0.92 + rand() * 0.14
            figures.push([x, y0 + 0.02, z, size, size, turn + (dx ? Math.PI / 2 : -Math.PI / 2) + away + rand() * 0.4, clothes[Math.floor(rand() * clothes.length)]])
            // Some walk in pairs.
            if (rand() > 0.6) figures.push([x + (dx ? 0.1 : 0.7), y0 + 0.02, z + (dx ? 0.7 : 0.1), size * 0.95, size * 0.95, turn + (dx ? Math.PI / 2 : -Math.PI / 2) + away, clothes[Math.floor(rand() * clothes.length)]])
          }
        }
      }
      // Loose beds softening the corners of the plot.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        bed(cx + sx * (fx + 5), cz + sz * (fz + 1), 13, 3.4, sx * sz * -0.6, 26)
        bed(cx + sx * (fx + 15 + rand() * 8), cz + sz * (fz + 14 + rand() * 6), 15, 5, rand() * 3, 34)
      }
    }
    return { shrubs, bollards, pools, benches, figures }
  }, [people])

  return (
    <group>
      <Copies items={shrubs} geometry={shrubGeo} material={foliageMaterial()} shadows={shadows} />
      <Copies items={bollards} geometry={post} material={metal} />
      <Copies items={bollards} geometry={cap} material={lens} />
      <Copies items={pools} geometry={lampPool.geometry} material={lampPool.material} />
      <Copies items={benches} geometry={bench} material={timber} shadows={shadows} />
      {people && <Copies items={figures} geometry={person} material={cloth} shadows={shadows} />}
    </group>
  )
}

export default memo(Gardens)
