import CurvedFloors, { type CurvedSpec } from './CurvedFloors'
import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const H = 16
const spec: CurvedSpec = {
  half: [29, 16.5],
  levels: [4, 8, 12, H],
  depth: 2.4,
  swell: 1.6,
  phase: 0.9,
  drift: 0,
  thick: 0.45,
  rail: false,
  fins: { from: 0.4, to: H - 0.4, count: 150 },
}

/** Vista Exchange (placeholder design): a low, wide office block behind a curtain of brass blades, solar panels on the roof. */
export default function Commercial({ shadows }: { shadows: boolean }) {
  const panels = useSpecs(() => {
    const out: BoxSpec[] = []
    for (let x = -22; x <= 4; x += 2.3) for (let z = -10; z <= 10; z += 3.4) out.push([x, H + 0.55, z, 2.05, 0.08, 2.4])
    return out
  })
  return (
    <group>
      <Block size={[74, 0.4, 50]} material={materials.plaza} shadows={false} />
      <Block size={[58, H - 0.3, 33]} material={materials.glassDeep} shadows={shadows} />
      <CurvedFloors spec={spec} shadows={shadows} />
      <Boxes specs={panels} material={materials.solar} shadows={shadows} />
      <Block size={[13, 3, 12]} at={[15, H, 0]} material={materials.concreteWarm} shadows={shadows} />
    </group>
  )
}
