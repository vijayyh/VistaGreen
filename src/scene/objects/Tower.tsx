import { Block, Boxes, materials, useSpecs, type BoxSpec } from './shared'

interface Props {
  shadows: boolean
}

const PODIUM_H = 12
const SHAFT_TOP = 150
const SHAFT_W = 28
const CROWN_TOP = 172
const CROWN_W = 21

/**
 * Flagship placeholder, 1:1 scale: 185 m mixed-use tower.
 * Podium with roof garden → banded glass shaft with vertical fins → setback crown → spire.
 * Swapped for blender/tower.glb once the Blender pass lands.
 */
export default function Tower({ shadows }: Props) {
  const bands = useSpecs(() => {
    const out: BoxSpec[] = []
    for (let y = PODIUM_H + 4; y <= SHAFT_TOP; y += 4) out.push([0, y, 0, SHAFT_W + 0.8, 0.45, SHAFT_W + 0.8])
    for (let y = SHAFT_TOP + 4; y < CROWN_TOP; y += 4) out.push([0, y, 0, CROWN_W + 0.6, 0.4, CROWN_W + 0.6])
    return out
  })

  const fins = useSpecs(() => {
    const out: BoxSpec[] = []
    const h = SHAFT_TOP - PODIUM_H
    const y = PODIUM_H + h / 2
    const half = SHAFT_W / 2 + 0.5
    for (let i = -3; i <= 3; i++) {
      const o = i * 3.9
      out.push([o, y, half, 0.45, h, 1.4], [o, y, -half, 0.45, h, 1.4])
      out.push([half, y, o, 1.4, h, 0.45], [-half, y, o, 1.4, h, 0.45])
    }
    return out
  })

  const crownFrame = useSpecs(() => {
    const h = 9
    const y = CROWN_TOP + h / 2
    const c = CROWN_W / 2
    return [
      [c, y, c, 0.8, h, 0.8],
      [-c, y, c, 0.8, h, 0.8],
      [c, y, -c, 0.8, h, 0.8],
      [-c, y, -c, 0.8, h, 0.8],
      [0, CROWN_TOP + h, c, CROWN_W, 0.6, 0.6],
      [0, CROWN_TOP + h, -c, CROWN_W, 0.6, 0.6],
      [c, CROWN_TOP + h, 0, 0.6, 0.6, CROWN_W],
      [-c, CROWN_TOP + h, 0, 0.6, 0.6, CROWN_W],
    ]
  })

  return (
    <group>
      <Block size={[54, PODIUM_H, 54]} material={materials.concreteWarm} shadows={shadows} />
      <Block size={[44, 0.9, 44]} at={[0, PODIUM_H, 0]} material={materials.planting} shadows={shadows} />
      <Block size={[SHAFT_W, SHAFT_TOP - PODIUM_H, SHAFT_W]} at={[0, PODIUM_H, 0]} material={materials.glass} shadows={shadows} />
      <Block size={[CROWN_W, CROWN_TOP - SHAFT_TOP, CROWN_W]} at={[0, SHAFT_TOP, 0]} material={materials.glassDeep} shadows={shadows} />
      <Block size={[SHAFT_W + 1.2, 1, SHAFT_W + 1.2]} at={[0, SHAFT_TOP, 0]} material={materials.concrete} shadows={shadows} />
      <Block size={[0.9, 14, 0.9]} at={[0, CROWN_TOP, 0]} material={materials.frame} shadows={shadows} />
      <Boxes specs={bands} material={materials.concrete} shadows={shadows} />
      <Boxes specs={fins} material={materials.concreteWarm} shadows={shadows} />
      <Boxes specs={crownFrame} material={materials.frame} shadows={shadows} />
    </group>
  )
}
