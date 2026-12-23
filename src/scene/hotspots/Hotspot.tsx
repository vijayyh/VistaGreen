import { useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CircleGeometry, Color, MathUtils, MeshBasicMaterial, RingGeometry, type Group, type Mesh } from 'three'
import type { Hotspot as HotspotData } from '@/data/types'
import { useStore } from '@/state/useStore'
import { palette } from '../palette'

const ringGeo = new RingGeometry(0.78, 1, 48)
const dotGeo = new CircleGeometry(0.32, 32)
const hitGeo = new CircleGeometry(1.8, 16)
const ink = new Color(palette.ink)
const brass = new Color(palette.brass)
const paper = new Color(palette.sky)

/** Constant on-screen size: world scale per metre of camera distance. */
const SCREEN_SCALE = 0.0125

/**
 * Billboard marker: ring + dot + expanding pulse. All animation mutates refs in useFrame;
 * hover/click go through store actions from pointer events.
 */
export default function Hotspot({ data }: { data: HotspotData }) {
  const group = useRef<Group>(null)
  const pulse = useRef<Mesh>(null)
  const visibility = useRef(0)
  const hover = useRef(0)

  const mats = useRef({
    ring: new MeshBasicMaterial({ color: ink.clone(), transparent: true, depthTest: false, fog: false }),
    disc: new MeshBasicMaterial({ color: paper.clone(), transparent: true, depthTest: false, fog: false }),
    dot: new MeshBasicMaterial({ color: ink.clone(), transparent: true, depthTest: false, fog: false }),
    pulse: new MeshBasicMaterial({ color: ink.clone(), transparent: true, depthTest: false, fog: false }),
    hit: new MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false }),
  }).current

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const s = useStore.getState()
    const dt = Math.min(delta, 0.1)
    const next = s.flight?.next ?? s.mode
    const show = (next === 'EXPLORE' || next === 'INSPECT') && !s.pickerOpen && s.level === null
    const isActive = s.activeId === data.id
    const isHover = s.hoveredId === data.id
    visibility.current = MathUtils.damp(visibility.current, show ? (isActive && s.mode === 'INSPECT' ? 0.35 : 1) : 0, 5, dt)
    hover.current = MathUtils.damp(hover.current, isHover || isActive ? 1 : 0, 8, dt)
    g.visible = visibility.current > 0.01

    if (!g.visible) return
    g.quaternion.copy(state.camera.quaternion)
    const d = state.camera.position.distanceTo(g.position)
    g.scale.setScalar(d * SCREEN_SCALE * (1 + hover.current * 0.25))

    const v = visibility.current
    const accent = mats.ring.color.copy(ink).lerp(brass, hover.current)
    mats.dot.color.copy(accent)
    mats.pulse.color.copy(accent)
    mats.ring.opacity = v
    mats.disc.opacity = v * 0.92
    mats.dot.opacity = v

    const t = (state.clock.elapsedTime * 0.6 + data.position[0] * 0.01) % 1
    if (pulse.current) {
      pulse.current.scale.setScalar(1 + t * 1.4)
      mats.pulse.opacity = v * (1 - t) * 0.5
    }
  })

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (!group.current?.visible) return
    useStore.getState().setHovered(data.id)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    useStore.getState().setHovered(null)
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (!group.current?.visible) return
    useStore.getState().inspect(data.id)
  }

  return (
    <group ref={group} position={data.position as [number, number, number]} renderOrder={10}>
      <mesh geometry={dotGeo} material={mats.disc} scale={3.05} renderOrder={10} />
      <mesh geometry={ringGeo} material={mats.ring} renderOrder={11} />
      <mesh geometry={dotGeo} material={mats.dot} renderOrder={12} />
      <mesh ref={pulse} geometry={ringGeo} material={mats.pulse} renderOrder={11} />
      <mesh geometry={hitGeo} material={mats.hit} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} />
    </group>
  )
}
