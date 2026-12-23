import CurvedFloors, { type CurvedSpec } from './CurvedFloors'
import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const terrace: CurvedSpec = { half: [15, 9], levels: [4.4], depth: 3.2, swell: 2.4, phase: 0.6, thick: 0.45, plants: true, squareness: 3.6 }
const terraceRail: CurvedSpec = { ...terrace, levels: [4.4, 4.41], plants: false }
const roof: CurvedSpec = { half: [11, 6.5], levels: [8.9], depth: 5.2, swell: 3, phase: 2.2, thick: 0.4, rail: false, squareness: 3.2 }

/** VistaGreen House (placeholder design): two glazed floors under a wide floating roof, beside a reflecting pool. */
export default function Pavilion({ shadows }: { shadows: boolean }) {
  const columns = useSpecs(() => {
    const out: BoxSpec[] = []
    for (const x of [-13, -4.5, 4.5, 13]) for (const z of [-9.6, 9.6]) out.push([x, 6.6, z, 0.22, 4.2, 0.22])
    for (const x of [-16.5, -8, 0, 8, 16.5]) for (const z of [-10.6, 10.6]) out.push([x, 2.2, z, 0.26, 4, 0.26])
    return out
  })
  return (
    <group>
      <Block size={[46, 0.35, 34]} material={materials.plaza} shadows={shadows} />
      <Block size={[30, 4, 18]} at={[0, 0.3, 0]} material={materials.glassDeep} shadows={shadows} />
      <Block size={[22, 4.2, 13]} at={[0, 4.4, 0]} material={materials.glassDeep} shadows={shadows} />
      <CurvedFloors spec={terrace} shadows={shadows} />
      <CurvedFloors spec={terraceRail} shadows={false} />
      <CurvedFloors spec={roof} shadows={shadows} />
      <Boxes specs={columns} material={materials.brass} shadows={shadows} />
      <Block size={[30, 0.4, 9]} at={[-4, 0, 23]} material={materials.water} shadows={false} />
      <Block size={[31, 0.32, 10]} at={[-4, 0, 23]} material={materials.concreteWarm} shadows={shadows} />
      <Block size={[46, 0.8, 1.6]} at={[0, 0, -17.6]} material={materials.planting} shadows={shadows} />
    </group>
  )
}
