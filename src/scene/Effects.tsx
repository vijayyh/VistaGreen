import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/**
 * Desktop finishing pass:
 * - N8AO: ambient occlusion — soft contact shadow where walls meet ground, under trees, between buildings.
 * - Bloom: only the brightest highlights (sun glints on glass, the sun itself) glow.
 * - Neutral (Khronos PBR) tone mapping: true-to-material colour with soft highlight roll-off.
 * - SMAA edge smoothing (far cheaper than multisampling every pass).
 */
export default function Effects() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes aoRadius={5} distanceFalloff={1.2} intensity={2.2} quality="performance" color="#1c2420" />
      <Bloom mipmapBlur levels={5} luminanceThreshold={1.0} luminanceSmoothing={0.2} intensity={0.35} radius={0.7} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}
