import { ShaderChunk } from 'three'

/**
 * The picture's film look: AgX with a "punchy" grade (deeper shadows, richer colour).
 * Written into three's own AgX function, so the renderer and the effects pass give the
 * same picture and nothing shifts when a slower GPU drops the effects.
 */
const CONTRAST = 1.18
const SATURATION = 1.2

// A line of code, not a comment: three's packaged build strips the comments.
const slot = 'color = agxDefaultContrastApprox( color );'
if (ShaderChunk.tonemapping_pars_fragment.includes(slot)) {
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
    slot,
    /* glsl */ `${slot}
	color = pow( max( color, vec3( 0.0 ) ), vec3( ${CONTRAST} ) );
	color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, ${SATURATION} );`,
  )
} else if (import.meta.env.DEV) {
  console.warn('[grade] three.js changed its AgX shader; the film grade is off')
}

// The picture is put together from several smaller frames (SharpPass.tsx), so surfaces may use finer versions of their photos.
for (const [chunk, map, uv] of [['map_fragment', 'map', 'vMapUv'], ['normal_fragment_maps', 'normalMap', 'vNormalMapUv']] as const)
  ShaderChunk[chunk] = ShaderChunk[chunk].replaceAll(`texture2D( ${map}, ${uv} )`, `texture2D( ${map}, ${uv}, -0.7 )`)

export const EXPOSURE = 1.25
