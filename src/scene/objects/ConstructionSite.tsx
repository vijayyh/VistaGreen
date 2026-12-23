import { useMemo } from 'react'
import { MeshStandardMaterial } from 'three'
import { createCraneMast, createCraneTop } from './crane'
import CurvedFloors, { type CurvedSpec } from './CurvedFloors'
import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const FLOOR = 3.6
const SLABS = 9
const COL_FLOORS = 11
const XS = [-12, -4, 4, 12]
const ZS = [-8, 0, 8]
const MAST = 58
const cranePaint = new MeshStandardMaterial({ color: '#d99a2b', roughness: 0.5, metalness: 0.3 })
const floors: CurvedSpec = { half: [12.4, 8.4], levels: Array.from({ length: SLABS }, (_, i) => (i + 1) * FLOOR), depth: 1, swell: 1.6, drift: 0.3, rail: false, thick: 0.35 }

/** Site 04 (placeholder design): a curved tower frame going up, core ahead of the slabs, under a lattice crane. */
export default function ConstructionSite({ shadows }: { shadows: boolean }) {
  const columns = useSpecs(() => {
    const out: BoxSpec[] = []
    const h = COL_FLOORS * FLOOR
    for (const x of XS) for (const z of ZS) out.push([x, h / 2, z, 0.7, h, 0.7])
    return out
  })
  const cabins = useSpecs(
    () =>
      [
        [-24, 1.6, 15, 9, 2.7, 2.6], [-24, 4.4, 15, 9, 2.7, 2.6], [-13, 1.6, 17, 9, 2.7, 2.6],
      ] as BoxSpec[],
  )
  const pallets = useSpecs(
    () =>
      [
        [24, 0.8, 12, 5, 1, 2.4], [24, 0.8, 16, 5, 1, 2.4], [17, 0.7, 15, 3, 0.8, 5],
      ] as BoxSpec[],
  )
  const fence = useSpecs(() => {
    const w = 64
    const d = 46
    return [[0, 1.2, d / 2, w, 2.4, 0.15], [0, 1.2, -d / 2, w, 2.4, 0.15], [w / 2, 1.2, 0, 0.15, 2.4, d], [-w / 2, 1.2, 0, 0.15, 2.4, d]] as BoxSpec[]
  })
  const mast = useMemo(() => createCraneMast(MAST), [])
  const top = useMemo(() => createCraneTop(42, 15, 18), [])

  return (
    <group>
      <Block size={[66, 0.3, 48]} material={materials.concreteWarm} shadows={shadows} />
      <Block size={[8, (COL_FLOORS + 2) * FLOOR, 7]} material={materials.concrete} shadows={shadows} />
      <Block size={[24, FLOOR * 3 - 0.3, 16]} material={materials.glassEmpty} shadows={shadows} />
      <Boxes specs={columns} material={materials.concrete} shadows={shadows} />
      <CurvedFloors spec={floors} shadows={shadows} />
      <group position={[22, 0, -4]}>
        <mesh geometry={mast} material={cranePaint} castShadow={shadows} />
        <mesh geometry={top} material={cranePaint} position={[0, MAST, 0]} rotation={[0, 0.5, 0]} castShadow={shadows} />
        <Block size={[5, 0.9, 5]} material={materials.concrete} shadows={shadows} />
      </group>
      <Boxes specs={cabins} material={materials.cabin} shadows={shadows} />
      <Boxes specs={pallets} material={materials.timber} shadows={shadows} />
      <Boxes specs={fence} material={materials.cabin} shadows={shadows} />
    </group>
  )
}
