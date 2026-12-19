import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

const FLOOR = 3.6
const SLABS = 8
const COL_FLOORS = 10
const XS = [-12, -4, 4, 12]
const ZS = [-8, 0, 8]

/** Site 04 placeholder: a tower frame mid-construction, concrete core ahead of the slabs, tower crane. */
export default function ConstructionSite({ shadows }: { shadows: boolean }) {
  const columns = useSpecs(() => {
    const out: BoxSpec[] = []
    const h = COL_FLOORS * FLOOR
    for (const x of XS) for (const z of ZS) out.push([x, h / 2, z, 0.7, h, 0.7])
    return out
  })

  const slabs = useSpecs(() => {
    const out: BoxSpec[] = []
    for (let i = 1; i <= SLABS; i++) out.push([0, i * FLOOR, 0, 26, 0.35, 18])
    return out
  })

  const crane = useSpecs(() => {
    const mastX = 22
    const mastZ = -4
    const mastH = 64
    return [
      [mastX, mastH / 2, mastZ, 1.8, mastH, 1.8],
      [mastX - 18, mastH + 0.8, mastZ, 52, 1.2, 1.2],
      [mastX + 14, mastH + 0.8, mastZ, 16, 1.2, 1.2],
      [mastX + 19, mastH - 1.2, mastZ, 4, 3, 2.4],
      [mastX, mastH + 4, mastZ, 0.6, 7, 0.6],
      [mastX - 30, mastH - 10, mastZ, 0.15, 20, 0.15],
    ]
  })

  const fence = useSpecs(() => {
    const out: BoxSpec[] = []
    const w = 64
    const d = 46
    out.push([0, 1, d / 2, w, 2, 0.2], [0, 1, -d / 2, w, 2, 0.2], [w / 2, 1, 0, 0.2, 2, d], [-w / 2, 1, 0, 0.2, 2, d])
    return out
  })

  return (
    <group>
      <Block size={[66, 0.3, 48]} material={materials.road} shadows={false} />
      <Block size={[8, (COL_FLOORS + 2) * FLOOR, 7]} at={[0, 0, 0]} material={materials.concrete} shadows={shadows} />
      <Boxes specs={columns} material={materials.frame} shadows={shadows} />
      <Boxes specs={slabs} material={materials.concrete} shadows={shadows} />
      <Boxes specs={crane} material={materials.brass} shadows={shadows} />
      <Boxes specs={fence} material={materials.frame} shadows={false} />
    </group>
  )
}
