import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PlaneGeometry, type Group } from 'three'
import { useStore } from '@/state/useStore'
import { createMirror } from '../materials/planarReflection'

/** Mirror glass per room, home-local metres (blender/build_apartment.py): centre, width, height, turn. */
type Place = readonly [x: number, y: number, z: number, w: number, h: number, turn: number]
const wall: Place = [-5.08, 1.08, 7.6, 1.7, 1.92, -Math.PI / 2]
const mirrors: Record<string, Place> = {
  living: wall,
  kitchen: wall,
  hall: [2.75, 1.08, 6.221, 1.9, 1.92, Math.PI],
  'main-bedroom': [-2.4, 1.085, 9.625, 1.13, 1.89, 0],
  'second-bedroom': [3.4, 1.085, 9.625, 1.08, 1.89, 0],
  ensuite: [-4.1, 1.6, 6.41, 0.96, 0.88, 0],
  'shower-room': [2.3, 1.6, 6.4, 0.86, 0.88, 0],
}

/** Polished floors: marble mirrors strongly, the pale oak in the bedrooms only shines. Plane x, y = home x, -z. */
export const shine = 'p.x > -5.0 && p.y < -8.9 ? 0.42 : 1.0'

/** The room's mirror and its polished floor. Only drawn while someone stands inside. */
export default function RoomMirrors() {
  const roomId = useStore((s) => (s.level === null ? null : s.roomId))
  const place = roomId ? mirrors[roomId] : undefined
  const holder = useRef<Group>(null)
  // Wait until the camera is on its way in: from the floor view the mirrors face nobody.
  useFrame(() => {
    const s = useStore.getState()
    if (holder.current) holder.current.visible = s.mode === 'ROOM' || s.flight?.next === 'ROOM'
  })
  if (!roomId) return null
  return (
    <group ref={holder}>
      <Floor />
      {place && <Glass key={place.join()} place={place} />}
    </group>
  )
}

function Floor() {
  const mirror = useMemo(() => {
    // Baked in place, so the shader can tell the rooms apart.
    const g = new PlaneGeometry(18.1, 8.7).translate(-4.35, -9.05, 0)
    return createMirror(g, 640, 360, shine)
  }, [])
  useEffect(() => () => mirror.dispose(), [mirror])
  return <primitive object={mirror} position={[0, 0.0535, 0]} rotation={[-Math.PI / 2, 0, 0]} />
}

function Glass({ place: [x, y, z, w, h, turn] }: { place: Place }) {
  const mirror = useMemo(() => createMirror(new PlaneGeometry(w, h), Math.round(680 * Math.min(1.4, w)), Math.round(680 * Math.min(1.5, h))), [w, h])
  useEffect(() => () => mirror.dispose(), [mirror])
  return <primitive object={mirror} position={[x, y, z]} rotation={[0, turn, 0]} />
}
