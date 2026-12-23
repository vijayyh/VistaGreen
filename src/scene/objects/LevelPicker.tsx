import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three'
import { levelBase, residences } from '@/data/residences'
import { useStore } from '@/state/useStore'
import { palette } from '../palette'
import { unitBox } from './shared'
import { floorBand } from './towerFacade'

const { first, last, storey, half } = residences
const HEIGHT = (last - first + 1) * storey
/** Pointer target: about the middle of the balconies. */
const SIZE = half * 2 + 6

/** One outline per floor (each balcony has its own shape), made when first pointed at. */
const bands = new Map<number, BufferGeometry>()
const bandFor = (level: number) => {
  let g = bands.get(level)
  if (!g) bands.set(level, (g = floorBand(level)))
  return g
}

const picking = () => {
  const s = useStore.getState()
  return s.mode === 'INSPECT' && s.activeId === residences.projectId && s.level === null
}
const levelAt = (y: number) => MathUtils.clamp(Math.floor(y / storey), first, last)

/** Lights up the storey under the pointer on Vista One; a click opens it. */
export default function LevelPicker() {
  const band = useRef<Mesh>(null)
  const mats = useMemo(
    () => ({
      hit: new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
      glow: new MeshBasicMaterial({ color: palette.sunGlow, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }),
    }),
    [],
  )

  useFrame((_, delta) => {
    const g = band.current
    if (!g) return
    const s = useStore.getState()
    const on = picking() && s.hoveredLevel !== null
    const dt = Math.min(delta, 0.1)
    if (on) {
      const y = levelBase(s.hoveredLevel!)
      g.geometry = bandFor(s.hoveredLevel!)
      g.position.y = mats.glow.opacity < 0.02 ? y : MathUtils.damp(g.position.y, y, 18, dt)
    }
    mats.glow.opacity = MathUtils.damp(mats.glow.opacity, on ? 0.6 : 0, 10, dt)
    g.visible = mats.glow.opacity > 0.01
  })

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!picking()) return
    e.stopPropagation()
    useStore.getState().setHoveredLevel(levelAt(e.point.y))
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (useStore.getState().hoveredLevel !== null) useStore.getState().setHoveredLevel(null)
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!picking() || e.delta > 6) return
    e.stopPropagation()
    document.body.style.cursor = ''
    useStore.getState().viewFloor(levelAt(e.point.y))
  }

  return (
    <>
      <mesh
        geometry={unitBox}
        material={mats.hit}
        position={[0, levelBase(first) + HEIGHT / 2, 0]}
        scale={[SIZE, HEIGHT, SIZE]}
        userData={{ levelPicker: true }}
        onPointerMove={onMove}
        onPointerOut={onOut}
        onClick={onClick}
      />
      {/* The tower model is turned 180°, so its outline is too. */}
      <mesh ref={band} geometry={bandFor(first)} material={mats.glow} rotation={[0, Math.PI, 0]} raycast={() => null} visible={false} />
    </>
  )
}
