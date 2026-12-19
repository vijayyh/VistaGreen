import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

/** VistaGreen House placeholder: a low glass pavilion under a thin floating roof, with a reflecting pool. */
export default function Pavilion({ shadows }: { shadows: boolean }) {
  const columns = useSpecs(() => {
    const out: BoxSpec[] = []
    for (let x = -16; x <= 16; x += 8) out.push([x, 4.5, 12, 0.4, 7, 0.4], [x, 4.5, -12, 0.4, 7, 0.4])
    return out
  })

  return (
    <group>
      <Block size={[40, 1, 30]} material={materials.concreteWarm} shadows={shadows} />
      <Block size={[28, 7, 18]} at={[0, 1, 0]} material={materials.glass} shadows={shadows} />
      <Block size={[38, 0.8, 28]} at={[0, 8, 0]} material={materials.concrete} shadows={shadows} />
      <Block size={[22, 0.2, 10]} at={[0, 0, 22]} material={materials.water} shadows={false} />
      <Boxes specs={columns} material={materials.frame} shadows={shadows} />
    </group>
  )
}
