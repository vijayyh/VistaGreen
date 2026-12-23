import CurvedFloors, { type CurvedSpec } from './CurvedFloors'
import { Block, materials } from './shared'

const STOREY = 3.2
const LEVELS = Array.from({ length: 14 }, (_, i) => STOREY * (i + 1))
const TOP = LEVELS[LEVELS.length - 1]!
const HALF = [11, 6.4] as const

const west: CurvedSpec = { half: HALF, levels: LEVELS, depth: 1.5, swell: 2.6, phase: 0.4, drift: 0.24, plants: true }
const east: CurvedSpec = { ...west, phase: 2.6, drift: -0.24 }

/** Green Court (placeholder design): two 45 m blocks with planted, curving balconies around a water court. */
export default function Residential({ shadows }: { shadows: boolean }) {
  return (
    <group>
      {([[-22, west], [22, east]] as const).map(([x, spec]) => (
        <group key={x} position={[x, 0, 0]}>
          <Block size={[HALF[0] * 2, TOP - 0.2, HALF[1] * 2]} material={materials.glass} shadows={shadows} />
          <CurvedFloors spec={spec} shadows={shadows} />
          {/* Roof garden and plant room */}
          <Block size={[15, 0.5, 8]} at={[0, TOP, 0]} material={materials.planting} shadows={false} />
          <Block size={[6, 2.8, 5]} at={[3, TOP, 0]} material={materials.concreteWarm} shadows={shadows} />
        </group>
      ))}
      <Block size={[12, 0.25, 30]} material={materials.plaza} shadows={false} />
      <Block size={[5, 0.3, 24]} material={materials.water} shadows={false} />
      <Block size={[1.6, 0.7, 26]} at={[-6.4, 0, 0]} material={materials.planting} shadows={shadows} />
      <Block size={[1.6, 0.7, 26]} at={[6.4, 0, 0]} material={materials.planting} shadows={shadows} />
    </group>
  )
}
