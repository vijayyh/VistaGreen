import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { PCFShadowMap } from 'three'
import Experience, { type Quality } from '@/scene/Experience'
import { useStore, selectCanExplore } from '@/state/useStore'

/** The fixed WebGL layer. Lazy-loaded so three.js ships in its own chunk. */
export default function Stage() {
  const isMobile = useStore((s) => s.isMobile)
  const gpuTier = useStore((s) => s.gpuTier)
  const mode = useStore((s) => s.mode)
  const stageVisible = useStore((s) => s.stageVisible)
  const exploring = mode !== 'SCROLL_INTRO'
  // Resolution adapts to the device: start sharp, step down if frames drop, back up when there is headroom.
  const maxDpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, isMobile ? 1.5 : 1.75)
  const [dpr, setDpr] = useState(Math.min(maxDpr, 1.25))
  // The finishing pass (AO, bloom) is the most expensive layer: drop it first on GPUs that can't hold the frame rate.
  const [postOk, setPostOk] = useState(true)

  const quality = useMemo<Quality>(() => {
    const lite = isMobile || gpuTier === 'low'
    return {
      shadows: !lite,
      post: !lite && postOk,
      shadowMapSize: 2048,
      terrainSegments: lite ? 90 : 180,
      trees: lite ? 240 : 700,
      cars: lite ? 70 : 240,
      streetTrees: !lite,
      explore: selectCanExplore({ isMobile, gpuTier }),
    }
  }, [isMobile, gpuTier, postOk])

  return (
    <div
      className="fixed inset-0 transition-[z-index] duration-0"
      style={{ zIndex: exploring ? 30 : 0, pointerEvents: exploring ? 'auto' : 'none' }}
      aria-hidden="true"
    >
      <Canvas
        frameloop={stageVisible || exploring ? 'always' : 'never'}
        dpr={dpr}
        shadows={quality.shadows ? { type: PCFShadowMap } : false}
        // Tone mapping is switched between the renderer and the effects pass in Experience.
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ near: 0.5, far: 4000, fov: 42 }}
        onPointerMissed={() => useStore.getState().setHovered(null)}
      >
        <PerformanceMonitor
          bounds={() => [50, 58]}
          flipflops={4}
          onIncline={() => setDpr((d) => Math.min(maxDpr, +(d + 0.25).toFixed(2)))}
          onDecline={() => {
            // First lose the effects pass, then sharpness.
            if (postOk) setPostOk(false)
            else setDpr((d) => Math.max(0.75, +(d - 0.25).toFixed(2)))
          }}
        />
        <Experience quality={quality} />
      </Canvas>
    </div>
  )
}
