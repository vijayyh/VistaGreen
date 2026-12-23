import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { MathUtils, PCFShadowMap } from 'three'
import Experience, { type Quality } from '@/scene/Experience'
import { isModestGpu } from '@/lib/device'
import { transient } from '@/state/transient'
import { useStore, selectCanExplore } from '@/state/useStore'

/** What built-in laptop graphics can draw smoothly, whatever the window size. SharpPass.tsx makes the full picture from it. */
const MODEST_PIXELS = 390_000

/** The fixed WebGL layer. Lazy-loaded so three.js ships in its own chunk. */
export default function Stage() {
  const isMobile = useStore((s) => s.isMobile)
  const gpuTier = useStore((s) => s.gpuTier)
  const mode = useStore((s) => s.mode)
  const stageVisible = useStore((s) => s.stageVisible)
  const exploring = mode !== 'SCROLL_INTRO'
  // The finishing pass (AO, bloom) is the most expensive layer: drop it first on GPUs that can't hold the frame rate.
  const [fullPost, setFullPost] = useState(true)
  const lite = isMobile || gpuTier === 'low'
  const maxDpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, isMobile ? 2 : 1.75)
  // Phones draw straight to the screen and adapt its sharpness. Elsewhere the screen stays at full sharpness and only the
  // drawing behind it changes size (SharpPass.tsx), which costs no stall.
  const [dpr, setDpr] = useState(Math.min(maxDpr, 1.5))
  const [modest, setModest] = useState(false)

  const quality = useMemo<Quality>(() => {
    return {
      shadows: !lite,
      post: lite ? false : fullPost ? 'full' : 'light',
      shadowMapSize: 2048,
      terrainSegments: lite ? 90 : 180,
      trees: lite ? 500 : 3600,
      cars: lite ? 70 : 240,
      streetTrees: !lite,
      explore: selectCanExplore({ isMobile, gpuTier }),
    }
  }, [isMobile, gpuTier, lite, fullPost])

  return (
    <div
      className="fixed inset-0 transition-[z-index] duration-0"
      style={{ zIndex: exploring ? 30 : 0, pointerEvents: exploring ? 'auto' : 'none' }}
      aria-hidden="true"
    >
      <Canvas
        frameloop={stageVisible || exploring ? 'always' : 'never'}
        dpr={lite ? dpr : maxDpr}
        shadows={quality.shadows ? { type: PCFShadowMap } : false}
        // Tone mapping is switched between the renderer and the effects pass in Experience.
        // The effects pass smooths edges itself; asking the canvas to do it too costs a third of each frame.
        gl={{ antialias: lite, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          if (lite || !isModestGpu(gl.getContext())) return
          setFullPost(false)
          setModest(true)
          transient.renderScale = MathUtils.clamp(Math.sqrt(MODEST_PIXELS / (window.innerWidth * window.innerHeight)) / maxDpr, 0.42, 1)
        }}
        camera={{ near: 0.5, far: 9500, fov: 42 }}
        onPointerMissed={() => useStore.getState().setHovered(null)}
      >
        <PerformanceMonitor
          // Modest graphics keep the size they start with unless they truly struggle.
          bounds={() => (modest ? [38, 1000] : [50, 58])}
          flipflops={4}
          onIncline={() => {
            if (lite) setDpr((d) => Math.min(maxDpr, +(d + 0.25).toFixed(2)))
            else transient.renderScale = Math.min(1, transient.renderScale + 0.1)
          }}
          onDecline={() => {
            // First lose the effects pass, then sharpness.
            if (fullPost && !lite) setFullPost(false)
            else if (lite) setDpr((d) => Math.max(0.75, +(d - 0.25).toFixed(2)))
            else transient.renderScale = Math.max(Math.min(0.5, transient.renderScale), transient.renderScale - 0.1)
          }}
        />
        <Experience quality={quality} />
      </Canvas>
    </div>
  )
}
