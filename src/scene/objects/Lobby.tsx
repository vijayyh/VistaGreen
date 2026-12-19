import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { IcosahedronGeometry, MeshStandardMaterial, type Group } from 'three'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { Boxes, unitBox, type BoxSpec } from './shared'
import { palette } from '../palette'
import { constructionAt } from './TowerConstruction'

const FLOOR_Y = 0.22
const mat = {
  stone: new MeshStandardMaterial({ color: '#ece6da', roughness: 0.35 }),
  desk: new MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.6 }),
  brass: new MeshStandardMaterial({ color: palette.brass, roughness: 0.35, metalness: 0.7 }),
  fabric: new MeshStandardMaterial({ color: '#8a9a88', roughness: 1 }),
  timber: new MeshStandardMaterial({ color: '#b08e6b', roughness: 0.7 }),
  planter: new MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.9 }),
  green: new MeshStandardMaterial({ color: palette.sageDeep, roughness: 0.95, flatShading: true }),
  feature: new MeshStandardMaterial({ color: '#5f7a5d', roughness: 0.8 }),
}
const leaf = new IcosahedronGeometry(1, 1)

const desk: BoxSpec[] = [
  [0, FLOOR_Y + 0.55, 11, 9, 1.1, 1.3],
  [0, FLOOR_Y + 1.13, 11, 9.3, 0.06, 1.5],
]
const lifts: BoxSpec[] = [-3, 0, 3].flatMap((x) => [
  [x, FLOOR_Y + 1.4, 4.78, 1.5, 2.6, 0.08] as BoxSpec,
  [x, FLOOR_Y + 1.4, -4.78, 1.5, 2.6, 0.08] as BoxSpec,
])
const sofas: BoxSpec[] = [
  [-13, FLOOR_Y + 0.3, 15, 5, 0.6, 2],
  [-13, FLOOR_Y + 0.7, 16.1, 5, 0.8, 0.4],
  [13, FLOOR_Y + 0.3, -15, 5, 0.6, 2],
  [13, FLOOR_Y + 0.7, -16.1, 5, 0.8, 0.4],
  [-15, FLOOR_Y + 0.3, -13, 2, 0.6, 5],
]
const tables: BoxSpec[] = [
  [-13, FLOOR_Y + 0.22, 12.2, 2.6, 0.44, 1.3],
  [13, FLOOR_Y + 0.22, -12.2, 2.6, 0.44, 1.3],
  [-12.4, FLOOR_Y + 0.22, -13, 1.3, 0.44, 2.6],
]
const planters: BoxSpec[] = [
  [18, 18],
  [-18, 18],
  [18, -18],
  [-18, -18],
  [7, 19],
  [-7, 19],
].map(([x, z]) => [x!, FLOOR_Y + 0.5, z!, 2.2, 1, 2.2] as BoxSpec)

/**
 * Vista One's ground-floor lobby: stone floor, reception, lifts, lounges and planting.
 * The floor carries userData.walkable so clicking it walks the visitor there.
 */
export default function Lobby() {
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    const s = useStore.getState()
    // Furnish only once the podium is finished (or while exploring).
    g.visible = s.mode !== 'SCROLL_INTRO' || constructionAt(transient.smoothProgress) > 0.95
  })

  return (
    <group ref={group}>
      <mesh
        geometry={unitBox}
        material={mat.stone}
        position={[0, FLOOR_Y, 0]}
        scale={[52, 0.04, 52]}
        receiveShadow
        userData={{ walkable: true }}
      />
      <Boxes specs={desk} material={mat.desk} shadows={false} />
      <Boxes specs={[[0, FLOOR_Y + 1.17, 11, 9.3, 0.02, 0.12]]} material={mat.brass} shadows={false} />
      <Boxes specs={lifts} material={mat.brass} shadows={false} />
      <Boxes specs={sofas} material={mat.fabric} shadows={false} />
      <Boxes specs={tables} material={mat.timber} shadows={false} />
      <Boxes specs={planters} material={mat.planter} shadows={false} />
      {/* Feature wall on the core, facing the entrance */}
      <Boxes specs={[[4.78, FLOOR_Y + 1.8, 0, 0.1, 3.2, 8]]} material={mat.feature} shadows={false} />
      {planters.map(([x, , z], i) => (
        <mesh key={i} geometry={leaf} material={mat.green} position={[x, FLOOR_Y + 2.2, z]} scale={[1.3, 1.5, 1.3]} />
      ))}
    </group>
  )
}
