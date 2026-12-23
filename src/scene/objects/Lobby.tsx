import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, CanvasTexture, CylinderGeometry, Matrix4, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, type BufferGeometry, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { brand } from '@/data/copy'
import { mulberry32 } from '@/lib/terrain'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { shine } from './VanityMirror'
import { createMirror, mirrorSamples } from '../materials/planarReflection'
import { CEILING_Y, lines, withLampLight } from '../materials/lampLight'
import { withSurfaceDetail } from '../materials/surfaceDetail'
import { onNight } from '../timeOfDay'
import { createCrown, makeFoliageMaterial } from './foliage'
import { plain } from './street'
import { unitBox } from './shared'
import { constructionAt } from './TowerConstruction'

/** Just above the lawn and garden paths, which run underneath. */
const FLOOR_Y = 0.32
const std = (color: string, roughness: number, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.9 })

const mat = {
  floor: withLampLight(withSurfaceDetail(std('#f6f5f3', 0.2), 'marble')),
  stone: withLampLight(withSurfaceDetail(std('#ffffff', 0.12), 'marble')),
  timber: withLampLight(withSurfaceDetail(std('#ffffff', 0.5), 'timber')),
  slats: withLampLight(withSurfaceDetail(std('#ffffff', 0.55), 'veneer')),
  ceiling: withLampLight(std('#fbfaf7', 0.6)),
  brass: withLampLight(std('#d9bf90', 0.14, 0.95)),
  boucle: withLampLight(withSurfaceDetail(std('#f3efe8', 1), 'fabric')),
  // The colours of the homes upstairs: deep teal, ink navy and graphite on white marble.
  teal: withLampLight(withSurfaceDetail(std('#1c4d52', 0.9), 'fabric')),
  navy: withLampLight(withSurfaceDetail(std('#2b3442', 0.9), 'fabric')),
  gold: withLampLight(withSurfaceDetail(std('#a88f62', 0.9), 'fabric')),
  dark: withLampLight(std('#2c3436', 0.35, 0.3)),
  rug: withLampLight(withSurfaceDetail(std('#77868a', 1), 'fabric')),
  light: new MeshStandardMaterial({ color: '#fff8ee', emissive: '#ffecd2' }),
}
onNight((n) => (mat.light.emissiveIntensity = 2.6 + n * 1.6))
type Finish = Exclude<keyof typeof mat, 'floor'>

/** Collects parts per finish; each finish becomes one mesh. */
function furnish() {
  const parts: Partial<Record<Finish, BufferGeometry[]>> = {}
  const m = new Matrix4()
  const put = (finish: Finish, g: BufferGeometry) => (parts[finish] ??= []).push(plain(g))
  /** Box standing on the floor: centre x, height of its foot, centre z. */
  const box = (f: Finish, x: number, y: number, z: number, sx: number, sy: number, sz: number, round = 0) =>
    put(f, (round ? new RoundedBoxGeometry(sx, sy, sz, 3, round) : new BoxGeometry(sx, sy, sz)).translate(x, FLOOR_Y + y + sy / 2, z))
  const cyl = (f: Finish, x: number, y: number, z: number, r: number, h: number, r2 = r) => put(f, new CylinderGeometry(r2, r, h, 32).translate(x, FLOOR_Y + y + h / 2, z))
  /** Furniture group: parts placed around (0, 0), then turned and moved. */
  const at = (x: number, z: number, turn: number, build: () => void) => {
    const before = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length]))
    build()
    m.makeRotationY(turn).setPosition(x, 0, z)
    for (const [k, v] of Object.entries(parts)) for (let i = before[k] ?? 0; i < v.length; i++) v[i]!.applyMatrix4(m)
  }

  // Ceiling: plaster field, timber slats between the two rings of light, recessed light lines.
  box('ceiling', 0, CEILING_Y - FLOOR_Y, 0, 50, 0.05, 50)
  for (let s = 10.4; s < 16.6; s += 0.36) {
    for (const k of [-1, 1]) {
      box('slats', 0, 3.14, k * s, s * 2, 0.13, 0.07)
      box('slats', k * s, 3.14, 0, 0.07, 0.13, s * 2)
    }
  }
  for (const [x, z, hx, hz] of lines) {
    box('light', x, CEILING_Y - FLOOR_Y - 0.03, z, hx * 2, 0.03, hz * 2)
    box('dark', x, CEILING_Y - FLOOR_Y - 0.02, z, hx * 2 + 0.1, 0.03, hz * 2 + 0.1)
  }

  // The lift core: stone on all sides, timber portals, brass doors with a light above each.
  for (const s of [-1, 1]) {
    box('stone', 0, 0, s * 4.86, 9.9, 3.28, 0.12)
    box('timber', s * 4.86, 0, 0, 0.12, 3.28, 9.8)
    box('brass', 0, 0, s * 4.95, 9.92, 0.12, 0.03)
    // Brass surround of the big wall mirror (glass: Mirrors below).
    box('brass', s * 4.93, 0.24, 0, 0.06, 2.72, 7.12)
    for (const x of [-3, 0, 3]) {
      box('timber', x, 0, s * 4.95, 2.1, 2.75, 0.14)
      box('dark', x, 0, s * 5.01, 1.62, 2.5, 0.08)
      for (const d of [-0.385, 0.385]) box('brass', x + d, 0.02, s * 5.05, 0.75, 2.42, 0.04)
      box('light', x, 2.6, s * 5.04, 0.9, 0.03, 0.03)
      box('dark', x + 1.28, 1.05, s * 4.94, 0.12, 0.26, 0.05)
    }
  }

  // Reception: a stone wall with the logo, a fluted timber desk under a marble top.
  box('stone', 0, 0, 8.3, 8.6, 2.95, 0.3)
  box('brass', 0, 2.95, 8.3, 8.64, 0.03, 0.34)
  box('light', 0, 0.03, 8.5, 8.4, 0.03, 0.04)
  box('timber', 0, 0.12, 11.4, 6.4, 0.94, 1.0, 0.12)
  box('stone', 0, 1.06, 11.4, 6.8, 0.07, 1.2, 0.03)
  box('dark', 0, 0, 11.4, 6.1, 0.12, 0.8)
  box('light', 0, 0.09, 11.88, 6, 0.025, 0.03)
  for (let x = -3; x <= 3.01; x += 0.2) cyl('timber', x, 0.14, 11.9, 0.075, 0.9)
  for (const x of [-1.6, 1.5]) {
    box('dark', x, 1.13, 11.2, 0.24, 0.02, 0.2)
    box('dark', x, 1.2, 11.2, 0.6, 0.36, 0.03, 0.012)
  }

  // Columns by the facade.
  for (const [x, z] of [[-9, 21.6], [9, 21.6], [-9, -21.6], [9, -21.6], [21.6, -9], [21.6, 9], [-21.6, -9], [-21.6, 9]] as const) {
    cyl('stone', x, 0, z, 0.42, 3.28)
    cyl('brass', x, 0, z, 0.45, 0.1)
    cyl('brass', x, 3.18, z, 0.45, 0.1)
  }

  const sofa = (f: Finish, w: number) => {
    box('dark', 0, 0, 0, w - 0.3, 0.12, 0.8)
    box(f, 0, 0.12, 0, w, 0.24, 1.0, 0.08)
    const n = Math.round(w / 0.95)
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.22 + ((w - 0.44) / n) * (i + 0.5)
      box(f, x, 0.35, 0.08, (w - 0.44) / n - 0.02, 0.17, 0.8, 0.07)
      box(f, x, 0.46, -0.32, (w - 0.44) / n - 0.03, 0.42, 0.24, 0.1)
    }
    box(f, 0, 0.12, -0.44, w, 0.62, 0.2, 0.09)
    for (const s of [-1, 1]) box(f, s * (w / 2 - 0.11), 0.12, 0, 0.22, 0.5, 1.0, 0.09)
  }
  const chair = (f: Finish) => {
    cyl('dark', 0, 0, 0, 0.28, 0.03)
    cyl('brass', 0, 0.03, 0, 0.04, 0.24)
    box(f, 0, 0.26, 0.03, 0.72, 0.2, 0.7, 0.09)
    box(f, 0, 0.34, -0.3, 0.76, 0.46, 0.18, 0.08)
    for (const s of [-1, 1]) box(f, s * 0.36, 0.3, -0.02, 0.14, 0.32, 0.66, 0.065)
  }
  const table = (r: number, h: number) => {
    cyl('stone', 0, h - 0.05, 0, r, 0.05)
    cyl('brass', 0, 0, 0, r * 0.55, h - 0.05, r * 0.2)
  }
  const floorLamp = () => {
    cyl('brass', 0, 0, 0, 0.17, 0.03)
    cyl('brass', 0, 0, 0, 0.014, 1.5)
    cyl('light', 0, 1.42, 0, 0.2, 0.26, 0.15)
  }
  const lounge = (f: Finish, seat: Finish) => {
    box('rug', 0, 0.005, 0.2, 5.4, 0.045, 4.2)
    at(0, -1.35, 0, () => sofa(f, 3))
    for (const [x, c, t] of [[-1.0, 'gold', 0.12], [0.98, 'boucle', -0.1]] as const) at(x, -1.32, t, () => box(c, 0, 0.55, 0, 0.44, 0.38, 0.16, 0.07))
    at(-1.1, 1.65, Math.PI - 0.25, () => chair(seat))
    at(0.95, 1.7, Math.PI + 0.25, () => chair(seat))
    at(-0.3, 0.2, 0, () => table(0.55, 0.38))
    at(0.55, 0.45, 0, () => table(0.34, 0.48))
    at(2.05, -1.4, 0, floorLamp)
    box('dark', -0.4, 0.38, 0.15, 0.3, 0.03, 0.22)
    cyl('teal', 0.55, 0.48, 0.45, 0.06, 0.2, 0.045)
  }
  at(-6.5, 16, 0, () => lounge('teal', 'boucle'))
  at(13.6, 12.2, -Math.PI / 2 - 0.2, () => lounge('navy', 'boucle'))
  at(-13.8, 3, Math.PI / 2, () => lounge('teal', 'navy'))
  at(8, -14.6, Math.PI, () => lounge('navy', 'boucle'))
  at(-9, -14.6, Math.PI, () => lounge('teal', 'boucle'))

  // Chandeliers: three brass hoops each, lit from inside, over the desk and both front lounges.
  const hoop = (x: number, y: number, z: number, r: number) => {
    put('brass', new TorusGeometry(r, 0.035, 10, 72).rotateX(Math.PI / 2).translate(x, y, z))
    put('light', new TorusGeometry(r - 0.01, 0.026, 8, 72).rotateX(Math.PI / 2).translate(x, y - 0.026, z))
    for (let k = 0; k < 3; k++) put('brass', new CylinderGeometry(0.004, 0.004, CEILING_Y - y, 6).translate(x + Math.cos(k * 2.09) * r, (CEILING_Y + y) / 2, z + Math.sin(k * 2.09) * r))
  }
  for (const [x, z, k] of [[0, 14.2, 1.35], [-13, 13, 1.1], [13, 13, 1.1], [-13, -13, 1.1], [13, -13, 1.1]] as const) {
    hoop(x, 2.72, z, 0.95 * k)
    hoop(x, 2.95, z, 0.66 * k)
    hoop(x, 3.15, z, 0.38 * k)
  }
  // White flowers on the desk and the tables.
  const bloom = (x: number, y: number, z: number) => {
    cyl('stone', x, y, z, 0.075, 0.26, 0.055)
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4
      const r = 0.05 + 0.15 * ((i * 7) % 10) / 10
      put('boucle', new SphereGeometry(0.035, 8, 6).translate(x + Math.cos(a) * r, FLOOR_Y + y + 0.36 + 0.16 * ((i * 3) % 7) / 7, z + Math.sin(a) * r))
    }
  }
  bloom(2.75, 1.13, 11.4)
  bloom(-2.75, 1.13, 11.4)

  // Long stone planters.
  for (const [x, z, sx, sz] of planters) {
    box('stone', x, 0, z, sx, 0.55, sz, 0.04)
    box('dark', x, 0.53, z, sx - 0.16, 0.03, sz - 0.16)
  }

  return (Object.keys(parts) as Finish[]).map((f) => ({ finish: f, geometry: mergeGeometries(parts[f]!)! }))
}

const planters: ReadonlyArray<readonly [number, number, number, number]> = [
  [18.8, 19.6, 4.4, 0.9],
  [-15.5, 20.4, 5, 0.9],
  [6.2, 8.3, 2.6, 0.8],
  [-6.2, 8.3, 2.6, 0.8],
  [20.6, -4, 0.9, 5],
  [-20.6, 3, 0.9, 5],
  [0, -20.6, 7, 0.9],
]

/** The SVG carries no pixel size, so it is drawn onto a canvas first. */
function logoTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 874
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const image = new Image()
  image.onload = () => {
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    texture.needsUpdate = true
  }
  image.src = brand.logo
  return texture
}

const leaf = withLampLight(makeFoliageMaterial('#6d8a45'))

function planting() {
  const rand = mulberry32(33)
  const crown = createCrown(40, 12, 1.25)
  const m = new Matrix4()
  const out: BufferGeometry[] = []
  for (const [x, z, sx, sz] of planters) {
    const n = Math.round(Math.max(sx, sz) * 3)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5
      const r = 0.24 + rand() * 0.2
      m.makeRotationY(rand() * 6).scale({ x: r, y: r * 1.3, z: r } as never)
      m.setPosition(x + t * (sx - 0.4) * (sx > sz ? 1 : 0) + (rand() - 0.5) * 0.2, FLOOR_Y + 0.55 + r * 0.8, z + t * (sz - 0.4) * (sz > sx ? 1 : 0) + (rand() - 0.5) * 0.2)
      out.push(crown.clone().applyMatrix4(m))
    }
  }
  crown.dispose()
  return mergeGeometries(out)!
}

/**
 * Vista One's ground-floor lobby (placeholder design): reception, lifts, lounges and planting under two rings of light.
 * The floor carries userData.walkable so clicking it walks the visitor there.
 */
/** The marble floor's polish: a true reflection of the lobby, drawn while someone stands in it. */
function Samples() {
  const list = useMemo(() => mirrorSamples(['0.7', shine]), [])
  return list.map((m, i) => <mesh key={i} geometry={unitBox} material={m} visible={false} raycast={() => null} />)
}

function Polish() {
  const mirror = useMemo(() => createMirror(new PlaneGeometry(52, 52), 640, 360, '0.7'), [])
  useEffect(() => () => mirror.dispose(), [mirror])
  return <primitive object={mirror} position={[0, FLOOR_Y + 0.0215, 0]} rotation={[-Math.PI / 2, 0, 0]} />
}

/** Two wall-sized mirrors on the sides of the lift core, doubling the lounges and the view. */
function Mirrors() {
  const pair = useMemo(() => [-1, 1].map((s) => ({ s, mirror: createMirror(new PlaneGeometry(7, 2.6), 900, 340) })), [])
  useEffect(() => () => pair.forEach((p) => p.mirror.dispose()), [pair])
  return pair.map(({ s, mirror }) => <primitive key={s} object={mirror} position={[s * 4.965, FLOOR_Y + 1.6, 0]} rotation={[0, (s * Math.PI) / 2, 0]} />)
}

export default function Lobby() {
  const inside = useStore((s) => s.activeId === 'lobby')
  const group = useRef<Group>(null)
  const parts = useMemo(furnish, [])
  const green = useMemo(planting, [])
  const logo = useMemo(logoTexture, [])
  useEffect(() => () => logo.dispose(), [logo])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const s = useStore.getState()
    // Furnish only once the podium is finished (or while exploring).
    g.visible = s.mode !== 'SCROLL_INTRO' || constructionAt(transient.smoothProgress) > 0.95
  })

  return (
    <group ref={group} userData={{ storey: true }}>
      <Samples />
      {inside && <Polish />}
      {inside && <Mirrors />}
      <mesh geometry={unitBox} material={mat.floor} position={[0, FLOOR_Y, 0]} scale={[52, 0.04, 52]} receiveShadow userData={{ walkable: true }} />
      {parts.map((p) => (
        <mesh key={p.finish} geometry={p.geometry} material={mat[p.finish]} receiveShadow={p.finish !== 'light'} />
      ))}
      <mesh geometry={green} material={leaf} />
      {/* The logo as supplied, on pale stone behind the desk. */}
      <mesh position={[0, FLOOR_Y + 1.95, 8.47]}>
        <planeGeometry args={[1.64, 1.4]} />
        <meshBasicMaterial map={logo} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}
