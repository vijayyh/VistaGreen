import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { Color, FogExp2, MathUtils } from 'three'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { palette, SUN_DIRECTION } from './palette'

const SUN_DISTANCE = 450
const sunPosition = SUN_DIRECTION.map((v) => v * SUN_DISTANCE) as [number, number, number]

/** Fog along the intro: close-in haze at the site, clearing as the camera pulls back over the city. */
function fogFor(p: number) {
  return MathUtils.lerp(0.0016, 0.00072, MathUtils.smoothstep(p, 0.1, 0.9))
}

export default function Lighting({ shadows, shadowMapSize = 2048 }: { shadows: boolean; shadowMapSize?: number }) {
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)

  useLayoutEffect(() => {
    scene.background = new Color(palette.sky)
    scene.fog = new FogExp2(palette.sky, fogFor(0))
    return () => {
      scene.fog = null
      scene.background = null
    }
  }, [scene])

  // Shadows are baked once and refreshed only when a caster changes (the tower being built),
  // at most ~12 times a second — the city itself never moves.
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  const lastShadow = useRef({ t: -1 }).current

  useFrame((state, delta) => {
    if (transient.shadowsDirty && state.clock.elapsedTime - lastShadow.t > 0.08) {
      transient.shadowsDirty = false
      lastShadow.t = state.clock.elapsedTime
      gl.shadowMap.needsUpdate = true
    }
    const fog = scene.fog as FogExp2 | null
    if (!fog) return
    const exploring = useStore.getState().mode !== 'SCROLL_INTRO'
    const goal = exploring ? 0.00068 : fogFor(transient.smoothProgress)
    fog.density = MathUtils.damp(fog.density, goal, 3, Math.min(delta, 0.1))
  })

  return (
    <>
      {/* Sky fill (cool from above, warm bounce from the ground) — the sun does the modelling. */}
      <hemisphereLight args={[palette.skyFill, palette.groundBounce, 0.45]} />
      <directionalLight
        position={sunPosition}
        intensity={3.8}
        color={palette.sun}
        castShadow={shadows}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-radius={2.5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-camera-left={-320}
        shadow-camera-right={320}
        shadow-camera-top={320}
        shadow-camera-bottom={-320}
        shadow-camera-near={50}
        shadow-camera-far={1100}
      />
    </>
  )
}
