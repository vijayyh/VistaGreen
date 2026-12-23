import type { MeshStandardMaterial } from 'three'
import { timeUniforms } from '../timeOfDay'

/** Light lines in the lobby ceiling: centre x, z and half length along x, z (world metres). */
export const lines: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 9.2, 9.2, 0.07],
  [0, -9.2, 9.2, 0.07],
  [9.2, 0, 0.07, 9.2],
  [-9.2, 0, 0.07, 9.2],
  [0, 17.5, 17.5, 0.07],
  [0, -17.5, 17.5, 0.07],
  [17.5, 0, 0.07, 17.5],
  [-17.5, 0, 0.07, 17.5],
]
export const CEILING_Y = 3.6

const N = lines.length
const list = lines.map((l) => `vec4(${l.map((v) => v.toFixed(2)).join(', ')})`).join(', ')

const glsl = /* glsl */ `
  varying vec3 vLlPos;
  varying vec3 vLlNormal;
  const vec4 LL[${N}] = vec4[${N}](${list});
  /** Light arriving from the ceiling lines: the nearest point of each acts as its lamp. */
  vec3 llLight(vec3 p, vec3 n) {
    float sum = 0.0;
    for (int i = 0; i < ${N}; i++) {
      vec2 q = clamp(p.xz, LL[i].xy - LL[i].zw, LL[i].xy + LL[i].zw);
      vec3 l = vec3(q.x, ${(CEILING_Y - 0.05).toFixed(2)}, q.y) - p;
      float d2 = dot(l, l);
      sum += max(dot(n, l) / sqrt(d2 + 0.02) * 0.85 + 0.15, 0.0) / (0.9 + d2 * 0.55);
    }
    // Light bounced off the pale floor lifts everything that faces down.
    float bounce = 0.09 + 0.1 * max(-n.y, 0.0);
    return (vec3(1.0, 0.91, 0.79) * sum * 1.05 + vec3(1.0, 0.97, 0.93) * bounce * 2.5) * mix(0.85, 1.0, uNight);
  }
`

/** Lights a material from the lobby's ceiling lines, on top of whatever daylight reaches it. */
export function withLampLight<T extends MeshStandardMaterial>(mat: T): T {
  const before = mat.onBeforeCompile
  const key = mat.customProgramCacheKey?.bind(mat)
  mat.onBeforeCompile = (shader, gl) => {
    before.call(mat, shader, gl)
    shader.uniforms.uNight = timeUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLlPos;\nvarying vec3 vLlNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vLlPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLlNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      )
    // Some materials declare uNight themselves; the lamp code has to follow it.
    const night = 'uniform float uNight;'
    if (!shader.fragmentShader.includes(night)) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${night}`)
    shader.fragmentShader = shader.fragmentShader.replace(night, `uniform float uNight;\n${glsl}`).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * llLight(vLlPos, normalize(vLlNormal));
`,
    )
  }
  const own = key?.() ?? ''
  mat.customProgramCacheKey = () => `vg-lamp-v7-${own}`
  return mat
}
