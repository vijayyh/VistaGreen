import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '@/state/useStore'
import SharpPass from './SharpPass'

/**
 * Desktop finishing pass:
 * - N8AO: ambient occlusion — soft contact shadow where walls meet ground, under trees, between buildings.
 * - Bloom: only the brightest highlights (sun glints on glass, the sun itself) glow.
 * - AgX tone mapping (as in Blender): lamps and sunlit clouds roll off like film. The grade itself is in materials/grade.ts.
 * - SharpPass: smooth edges and a full-resolution picture, built from several frames.
 *
 * `light` leaves out the ambient occlusion. The scene is drawn into the same kind of buffer either
 * way, so switching between the two never rebuilds the scene's shaders (which would freeze the page).
 */
export default function Effects({ light }: { light: boolean }) {
  // Indoors the scale changes from streets to skirting boards (soft shading there is already baked).
  const indoors = useStore((s) => s.level !== null || (s.activeId === 'lobby' && s.mode === 'INSPECT'))
  if (light)
    return (
      <EffectComposer key="light" multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur levels={4} luminanceThreshold={1.1} luminanceSmoothing={0.4} intensity={0.5} radius={0.72} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        <Vignette offset={0.22} darkness={0.42} />
        <SharpPass />
      </EffectComposer>
    )
  return (
    <EffectComposer key="full" multisampling={0} enableNormalPass={false}>
      <N8AO halfRes aoRadius={indoors ? 0.45 : 5} distanceFalloff={indoors ? 0.6 : 1.2} intensity={indoors ? 1.1 : 2.2} quality="performance" color="#1a1310" />
      <Bloom mipmapBlur levels={5} luminanceThreshold={1.1} luminanceSmoothing={0.4} intensity={0.5} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.22} darkness={0.42} />
      <SharpPass />
    </EffectComposer>
  )
}
