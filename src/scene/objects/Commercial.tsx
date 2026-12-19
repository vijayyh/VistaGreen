import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const W = 62
const D = 38
const H = 16

/** Vista Exchange placeholder: low, wide office block shaded by vertical louvres. */
export default function Commercial({ shadows }: { shadows: boolean }) {
  const louvres = useSpecs(() => {
    const out: BoxSpec[] = []
    for (let x = -W / 2 + 1; x <= W / 2 - 1; x += 2) {
      out.push([x, H / 2, D / 2 + 0.8, 0.35, H - 1, 1.2], [x, H / 2, -D / 2 - 0.8, 0.35, H - 1, 1.2])
    }
    for (let y = 4; y < H; y += 4) out.push([0, y, 0, W + 0.6, 0.5, D + 0.6])
    return out
  })

  return (
    <group>
      <Block size={[W, H, D]} material={materials.glassDeep} shadows={shadows} />
      <Block size={[W + 3, 0.9, D + 3]} at={[0, H, 0]} material={materials.concrete} shadows={shadows} />
      <Block size={[14, 3, 10]} at={[-12, H + 0.9, 4]} material={materials.concreteWarm} shadows={shadows} />
      <Block size={[W + 10, 0.4, D + 14]} at={[0, 0, 0]} material={materials.plaza} shadows={false} />
      <Boxes specs={louvres} material={materials.frame} shadows={shadows} />
    </group>
  )
}
