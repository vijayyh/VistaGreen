import type { Pose, Vec3 } from './types'

/**
 * Vista One homes. PLACEHOLDER layout, sizes and availability until VistaGreen supplies
 * the architect's plans and the real unit list.
 *
 * One home is modelled (blender/build_apartment.py). Four of them, turned by 90° each,
 * fill a typical 28 x 28 m floor around the lift core.
 */
export type HomeId = 'A' | 'B' | 'C' | 'D'
export type HomeStatus = 'Available' | 'Reserved' | 'Sold'

export const homeIds: readonly HomeId[] = ['A', 'B', 'C', 'D']

export const residences = {
  projectId: 'vista-one',
  /** Storey indices in the tower model (F16…F36), all identical 4 m floors. */
  first: 16,
  last: 36,
  storey: 4,
  /** Half width of the tower shaft including its facade. */
  half: 14.5,
  /** Finished ceiling above the storey base: below this the camera is indoors. */
  ceiling: 3.2,
  type: 'Two-bedroom home',
  area: '157 m²',
  bathrooms: '2',
}

/** Levels top-down, the way they read on the tower. */
export const levels: readonly number[] = Array.from({ length: residences.last - residences.first + 1 }, (_, i) => residences.last - i)

export const levelBase = (level: number) => level * residences.storey
export const levelLabel = (level: number) => `Level ${level}`

/** Invented but stable availability, so the interface can be reviewed. */
export function homeStatus(level: number, home: HomeId): HomeStatus {
  const n = (level * 7 + homeIds.indexOf(home) * 5 + ((level * level) % 11)) % 10
  return n < 6 ? 'Available' : n < 8 ? 'Reserved' : 'Sold'
}

export const availableOn = (level: number) => homeIds.filter((h) => homeStatus(level, h) === 'Available').length

/** The home to show first on a floor: one that can still be bought, if any. */
export const firstHome = (level: number): HomeId => homeIds.find((h) => homeStatus(level, h) === 'Available') ?? 'A'

export interface Room {
  id: string
  name: string
  size: string
  /** Marker in the floor view, home-local metres (x, z). */
  marker: readonly [number, number]
  /** Standing point and look target, home-local (y from the storey base). */
  stand: Vec3
  look: Vec3
  fov: number
  /** Walkable rectangle [minX, minZ, maxX, maxZ]. */
  bounds: readonly [number, number, number, number]
  /** Points to pass through between this room and the hall, room side first. */
  toHall: ReadonlyArray<readonly [number, number]>
}

const eye = 1.6

export const rooms: readonly Room[] = [
  {
    id: 'living',
    name: 'Living & dining',
    size: '49 m²',
    marker: [-7.6, 11.2],
    stand: [-5.9, eye, 8.3],
    look: [-10.2, 1.15, 12.2],
    fov: 60,
    bounds: [-13, 7.9, -5.6, 12.9],
    toHall: [[-5.8, 6.6], [-4.4, 5.5]],
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    size: '24 m²',
    marker: [-10.1, 6.6],
    stand: [-6.3, eye, 9.3],
    look: [-10.4, 1.1, 5.6],
    fov: 58,
    bounds: [-13, 5.6, -5.4, 8.6],
    toHall: [[-6, 6.8], [-4.4, 5.5]],
  },
  {
    id: 'main-bedroom',
    name: 'Main bedroom',
    size: '22 m²',
    marker: [-2.9, 11.3],
    stand: [-0.5, eye, 10.1],
    look: [-4, 0.9, 11.9],
    fov: 60,
    bounds: [-4.5, 9.9, -0.5, 12.9],
    toHall: [[-0.6, 9], [0, 7.6], [0, 5.6]],
  },
  {
    id: 'ensuite',
    name: 'Ensuite',
    size: '10 m²',
    marker: [-3, 7.8],
    stand: [-4.25, eye, 8.5],
    look: [-2.3, 0.95, 6.7],
    fov: 64,
    bounds: [-4.6, 7.2, -1.7, 8.5],
    toHall: [[-4.2, 9.3], [-2.4, 10.1], [-0.6, 9.7], [-0.6, 9], [0, 7.6], [0, 5.6]],
  },
  {
    id: 'second-bedroom',
    name: 'Second bedroom',
    size: '21 m²',
    marker: [2.6, 11.4],
    stand: [0.5, eye, 10.1],
    look: [4, 0.9, 11.9],
    fov: 60,
    bounds: [0.5, 9.9, 4.2, 12.9],
    toHall: [[0.6, 9], [0, 7.6], [0, 5.6]],
  },
  {
    id: 'shower-room',
    name: 'Shower room',
    size: '9 m²',
    marker: [2.7, 7.6],
    stand: [1.5, eye, 7.6],
    look: [4.1, 1, 7.35],
    fov: 66,
    bounds: [1.6, 7.1, 3.3, 8.3],
    toHall: [[0.2, 7.55], [0, 5.6]],
  },
  {
    id: 'hall',
    name: 'Entrance hall',
    size: '22 m²',
    marker: [1.2, 5.5],
    stand: [4.1, eye, 5.5],
    look: [-4, 1.3, 5.5],
    fov: 56,
    bounds: [-4.6, 5.2, 4.2, 5.9],
    toHall: [],
  },
]

export const getRoom = (id: string | null | undefined) => rooms.find((r) => r.id === id)

/** Which room a home-local point is in (used while walking). */
export const roomAt = (x: number, z: number) =>
  x < -5
    ? z < 8
      ? getRoom('kitchen')!
      : getRoom('living')!
    : z < 6.3 || (z < 8.9 && Math.abs(x) < 1.2)
      ? getRoom('hall')!
      : z < 8.9
        ? getRoom(x < 0 ? 'ensuite' : 'shower-room')!
        : getRoom(x < 0 ? 'main-bedroom' : 'second-bedroom')!

/** Rotation of a home about the tower axis. */
export const homeTurn = (home: HomeId) => homeIds.indexOf(home) * (Math.PI / 2)

/** Home-local → world. */
export function toWorld(level: number, home: HomeId, [x, y, z]: Vec3): Vec3 {
  const a = homeTurn(home)
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [x * c + z * s, levelBase(level) + y, -x * s + z * c]
}

/** World x/z → home-local x/z. */
export function toLocal(home: HomeId, x: number, z: number): [number, number] {
  const a = -homeTurn(home)
  return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]
}

/** Framing for choosing a floor: the residential part of the shaft fills the view. */
export const pickerPose: Pose = { position: [-80, 92, 142], target: [0, 105, 0], fov: 40 }

export const floorPose = (level: number, home: HomeId): Pose => ({
  position: toWorld(level, home, [-4.35, 21.5, 24.2]),
  target: toWorld(level, home, [-4.35, 0, 9.6]),
  fov: 40,
})

/**
 * Standing in a room. From the floor view the camera drops in from above;
 * between rooms it follows the doors through the hall.
 */
export function roomPose(level: number, home: HomeId, room: Room, from: Room | null): Pose {
  const w = (p: Vec3) => toWorld(level, home, p)
  const at = ([x, z]: readonly [number, number]) => w([x, eye, z])
  let via: Vec3[]
  if (!from) via = [w([room.stand[0], 9, room.stand[2] + 5])]
  else {
    const out = [...from.toHall]
    const back = [...room.toHall]
    // Skip the shared part of both routes (e.g. two bedrooms side by side).
    while (out.length > 1 && back.length > 1 && out[out.length - 2]!.join() === back[back.length - 2]!.join()) {
      out.pop()
      back.pop()
    }
    if (out.length && back.length && out[out.length - 1]!.join() === back[back.length - 1]!.join()) back.pop()
    const open = (r: Room) => r.id === 'living' || r.id === 'kitchen'
    via = open(from) && open(room) ? [] : [...out, ...back.reverse()].map(at)
  }
  return { position: w(room.stand), target: w(room.look), fov: room.fov, look: 'first-person', via }
}
