import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const H = 45
const W = 24
const D = 14
const OFFSET = 22

/** Green Court placeholder: two 45 m blocks around a planted courtyard, deep balconies. */
export default function Residential({ shadows }: { shadows: boolean }) {
  const balconies = useSpecs(() => {
    const out: BoxSpec[] = []
    for (const x of [-OFFSET, OFFSET]) {
      for (let y = 4; y < H - 1; y += 3.2) {
        out.push([x, y, D / 2 + 0.9, W - 2, 0.35, 1.8], [x, y, -D / 2 - 0.9, W - 2, 0.35, 1.8])
      }
    }
    return out
  })

  const planters = useSpecs(() => {
    const out: BoxSpec[] = []
    for (const x of [-OFFSET, OFFSET]) {
      for (let y = 4.6; y < H - 1; y += 6.4) out.push([x, y, D / 2 + 1.6, W - 2, 0.6, 0.5])
    }
    return out
  })

  return (
    <group>
      {[-OFFSET, OFFSET].map((x) => (
        <group key={x}>
          <Block size={[W, H, D]} at={[x, 0, 0]} material={materials.concrete} shadows={shadows} />
          <Block size={[W - 3, H - 3, D + 0.2]} at={[x, 2, 0]} material={materials.glass} shadows={false} />
          <Block size={[W + 0.8, 0.8, D + 0.8]} at={[x, H, 0]} material={materials.concreteWarm} shadows={shadows} />
        </group>
      ))}
      <Block size={[20, 0.6, D + 8]} at={[0, 0, 0]} material={materials.planting} shadows={shadows} />
      <Boxes specs={balconies} material={materials.concreteWarm} shadows={shadows} />
      <Boxes specs={planters} material={materials.planting} shadows={shadows} />
    </group>
  )
}
