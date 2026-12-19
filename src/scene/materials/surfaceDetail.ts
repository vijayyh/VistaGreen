import type { MeshStandardMaterial } from 'three'

export type SurfaceKind = 'asphalt' | 'paving' | 'grass'

const common = /* glsl */ `
  varying vec3 vSdWorld;
  float sdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sdNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(sdHash(i), sdHash(i + vec2(1.0, 0.0)), u.x), mix(sdHash(i + vec2(0.0, 1.0)), sdHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float sdFbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * sdNoise(p); p *= 2.07; a *= 0.5; }
    return v;
  }
`

const detail: Record<SurfaceKind, string> = {
  // Worn asphalt: large repair patches, aggregate grain, lighter tyre-polished lanes.
  asphalt: /* glsl */ `
    vec2 p = vSdWorld.xz;
    float patches = smoothstep(0.55, 0.62, sdFbm(p * 0.035));
    float grain = sdNoise(p * 9.0) * 0.07 + sdNoise(p * 2.3) * 0.05;
    diffuseColor.rgb *= 0.86 + grain - patches * 0.1;
    roughnessFactor = clamp(roughnessFactor - grain * 0.4, 0.6, 1.0);
  `,
  // Stone paving: 0.6 x 0.6 m slabs with dark joints and slight per-slab tone.
  paving: /* glsl */ `
    vec2 p = vSdWorld.xz / 0.6;
    vec2 f = fract(p);
    float w = max(fwidth(p.x), 0.01) * 1.2;
    float joint = 1.0 - smoothstep(0.0, 0.03 + w, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
    float tone = sdHash(floor(p)) * 0.08 + sdNoise(vSdWorld.xz * 0.08) * 0.06;
    diffuseColor.rgb *= (0.94 + tone) * (1.0 - joint * 0.28);
  `,
  // Lawn: broad colour drift (dry/lush patches) plus fine blade-scale grain.
  grass: /* glsl */ `
    vec2 p = vSdWorld.xz;
    float drift = sdFbm(p * 0.045);
    float grain = sdNoise(p * 4.0) * 0.06;
    vec3 lush = diffuseColor.rgb * vec3(0.82, 0.95, 0.80);
    vec3 dry = diffuseColor.rgb * vec3(1.08, 1.04, 0.86);
    diffuseColor.rgb = mix(lush, dry, smoothstep(0.35, 0.7, drift)) * (0.94 + grain);
  `,
}

/** Adds world-space surface detail to a standard material — procedural, so nothing to download. */
export function withSurfaceDetail<T extends MeshStandardMaterial>(mat: T, kind: SurfaceKind): T {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSdWorld;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 sdW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          sdW = instanceMatrix * sdW;
        #endif
        vSdWorld = (modelMatrix * sdW).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${common}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${detail[kind]}`)
  }
  mat.customProgramCacheKey = () => `vg-surface-${kind}`
  return mat
}
