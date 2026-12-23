import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { Color, FogExp2, MathUtils, type DirectionalLight, type HemisphereLight } from 'three'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { palette, SUN_DIRECTION } from './palette'
import { advanceTime, mixColor, onNight } from './timeOfDay'
import { EXPOSURE } from './materials/grade'

const SUN_DISTANCE = 450
const sunPosition = SUN_DIRECTION.map((v) => v * SUN_DISTANCE) as [number, number, number]

/** Fog along the intro: a trace of haze for depth, never a veil over the buildings. */
function fogFor(p: number) {
  return MathUtils.lerp(0.00032, 0.00018, MathUtils.smoothstep(p, 0.1, 0.9))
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

  // Sun ↔ moon. The light keeps its direction, so the shadow map stays valid.
  const sun = useRef<DirectionalLight>(null)
  const fill = useRef<HemisphereLight>(null)
  useLayoutEffect(
    () =>
      onNight((n) => {
        const s = sun.current
        const h = fill.current
        if (!s || !h) return
        mixColor(s.color, palette.sun, palette.moon, n)
        s.intensity = MathUtils.lerp(6.6, 1.05, n)
        mixColor(h.color, palette.skyFill, palette.nightFill, n)
        mixColor(h.groundColor, palette.groundBounce, palette.nightBounce, n)
        h.intensity = MathUtils.lerp(0.22, 0.62, n)
        if (scene.fog) mixColor((scene.fog as FogExp2).color, palette.sky, palette.nightHaze, n)
        if (gl.toneMappingExposure) gl.toneMappingExposure = MathUtils.lerp(EXPOSURE, EXPOSURE * 1.25, n)
      }),
    [scene, gl],
  )

  // Shadows are baked once and refreshed only when a caster changes (the tower being built),
  // at most ~12 times a second — the city itself never moves.
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  const lastShadow = useRef({ t: -1, air: fogFor(0) }).current

  useFrame((state, delta) => {
    advanceTime(useStore.getState().time === 'night' ? 1 : 0, Math.min(delta, 0.1))
    if (transient.shadowsDirty && state.clock.elapsedTime - lastShadow.t > 0.08) {
      transient.shadowsDirty = false
      lastShadow.t = state.clock.elapsedTime
      gl.shadowMap.needsUpdate = true
    }
    const fog = scene.fog as FogExp2 | null
    if (!fog) return
    const exploring = useStore.getState().mode !== 'SCROLL_INTRO'
    const goal = exploring ? 0.00016 : fogFor(transient.smoothProgress)
    lastShadow.air = MathUtils.damp(lastShadow.air, goal, 3, Math.min(delta, 0.1))
    fog.density = lastShadow.air + transient.veil * 0.0035
  })

  return (
    <>
      {/* Sky fill (cool from above, warm bounce from the ground) — the sun does the modelling. */}
      <hemisphereLight ref={fill} args={[palette.skyFill, palette.groundBounce, 0.3]} />
      <directionalLight
        ref={sun}
        position={sunPosition}
        intensity={7.6}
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
