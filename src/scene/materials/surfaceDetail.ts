import { RepeatWrapping, SRGBColorSpace, TextureLoader, type MeshStandardMaterial, type Texture } from 'three'

export type SurfaceKind = 'asphalt' | 'paving' | 'grass' | 'concrete' | 'stone' | 'timber' | 'veneer' | 'marble' | 'fabric'

/** Photographed surfaces (Poly Haven, CC0), prepared by blender/prepare_textures.py. */
const loader = new TextureLoader()
const cache = new Map<string, Texture>()
function tex(name: string, colour: boolean) {
  let t = cache.get(name)
  if (!t) {
    t = loader.load(`/textures/${name}.jpg`)
    t.wrapS = t.wrapT = RepeatWrapping
    t.anisotropy = 8
    if (colour) t.colorSpace = SRGBColorSpace
    cache.set(name, t)
  }
  return t
}

const common = /* glsl */ `
  varying vec3 vSdWorld;
  varying vec3 vSdNormal;
  uniform sampler2D sdMap;
  uniform sampler2D sdNormal;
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
  /** Two sizes, turned against each other, so the photo's repeat never shows. */
  vec3 sdPhoto(vec2 p, float size) {
    vec3 a = texture2D(sdMap, p / size).rgb;
    vec3 b = texture2D(sdMap, mat2(0.82, -0.57, 0.57, 0.82) * p / (size * 3.7)).rgb;
    return mix(a, b, 0.25 + 0.5 * smoothstep(0.35, 0.65, sdNoise(p * 0.11)));
  }
  vec3 sdUp(vec3 n, vec2 uv, float k) {
    vec3 m = texture2D(sdNormal, uv).xyz * 2.0 - 1.0;
    float near = k / (1.0 + length(cameraPosition - vSdWorld) * 0.02);
    return vSdNormal.y > 0.7 ? normalize((viewMatrix * vec4(m.x * near, 1.0, -m.y * near, 0.0)).xyz) : n;
  }
`

const detail: Record<SurfaceKind, { size: number; bump: number; colour: string; map?: string }> = {
  // Worn tarmac: photo grain, darker repair patches, polished wheel tracks.
  asphalt: {
    size: 6,
    bump: 0.8,
    colour: /* glsl */ `
      vec2 p = vSdWorld.xz;
      vec3 photo = sdPhoto(p, 6.0);
      float patches = smoothstep(0.55, 0.6, sdFbm(p * 0.035));
      float wear = sdFbm(p * vec2(0.3, 0.3)) ;
      diffuseColor.rgb = photo * (0.72 + wear * 0.3 - patches * 0.16);
      roughnessFactor = 0.78 - wear * 0.22;`,
  },
  paving: {
    size: 3.2,
    bump: 0.9,
    colour: /* glsl */ `
      vec2 p = vSdWorld.xz;
      vec3 photo = texture2D(sdMap, p / 3.2).rgb;
      photo = mix(vec3(dot(photo, vec3(0.33))), photo, 0.3) * vec3(1.08, 1.09, 1.11);
      // Large slabs set into the small pavers, plus stains and footfall.
      float w = max(fwidth(p.x), 0.02);
      vec2 g = abs(fract(p / 9.6 + 0.5) - 0.5) * 9.6;
      float band = 1.0 - smoothstep(0.3, 0.3 + w, min(g.x, g.y));
      diffuseColor.rgb = mix(photo, vec3(0.42, 0.42, 0.42), band * 0.45) * (0.82 + sdFbm(p * 0.13) * 0.34);
      roughnessFactor = 0.82;`,
  },
  grass: {
    size: 5,
    bump: 1.1,
    colour: /* glsl */ `
      vec2 p = vSdWorld.xz;
      vec3 photo = sdPhoto(p, 5.0);
      float drift = sdFbm(p * 0.035);
      // Mown stripes, lush and dry patches.
      float mow = 0.96 + 0.08 * smoothstep(-0.2, 0.2, sin(p.x * 0.9 + p.y * 0.25));
      float gone = smoothstep(70.0, 260.0, length(cameraPosition - vSdWorld));
      mow = mix(mow, 0.9 + 0.22 * sdNoise(p * 0.02), gone);
      diffuseColor.rgb = photo * mix(vec3(0.72, 0.95, 0.62), vec3(1.12, 1.0, 0.74), smoothstep(0.3, 0.72, drift)) * mow;`,
  },
  stone: {
    size: 3.4,
    bump: 0,
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.zy : vSdWorld.xy;
      diffuseColor.rgb *= texture2D(sdMap, p / 3.4).rgb * 1.5;`,
  },
  timber: {
    size: 1.4,
    bump: 0,
    map: 'oak_pale',
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.yz : vSdWorld.yx;
      // Narrow upright boards with a shadow gap.
      float board = fract(p.y / 0.16);
      diffuseColor.rgb *= texture2D(sdMap, p / 1.4 + floor(p.y / 0.16) * 0.37).rgb * (an.y > 0.6 ? 1.0 : 1.0 * mix(0.35, 1.0, step(0.07, board)));`,
  },
  // Timber without board joints: slats, thin parts. The grain follows the longer horizontal run.
  veneer: {
    size: 1.4,
    bump: 0,
    map: 'oak_pale',
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.zy : vSdWorld.xy;
      diffuseColor.rgb *= texture2D(sdMap, p / 1.4).rgb;`,
  },
  // Polished white marble in large slabs, any direction.
  marble: {
    size: 2.8,
    bump: 0,
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.zy : vSdWorld.xy;
      diffuseColor.rgb *= texture2D(sdMap, p / 2.8).rgb;`,
  },
  // Woven upholstery in the material's own colour: threads, soft folds, fibres lit from the side.
  fabric: {
    size: 0.4,
    bump: 0,
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.zy : vSdWorld.xy;
      float thread = texture2D(sdMap, p / 0.4, -0.7).g / 0.6;
      float fold = sdFbm(p * 3.1 + vSdWorld.y);
      diffuseColor.rgb *= pow(thread, 2.6) * (0.78 + fold * 0.42);
      float rim = pow(1.0 - abs(dot(normalize(vSdNormal), normalize(cameraPosition - vSdWorld))), 3.0);
      diffuseColor.rgb += (diffuseColor.rgb * 0.8 + 0.02) * rim * 0.6;`,
  },
  // Any direction: walls, slabs, columns. Keeps the material's own colour.
  concrete: {
    size: 4,
    bump: 0,
    colour: /* glsl */ `
      vec3 an = abs(vSdNormal);
      vec2 p = an.y > 0.6 ? vSdWorld.xz : an.x > an.z ? vSdWorld.zy : vSdWorld.xy;
      vec3 photo = texture2D(sdMap, p / 4.0).rgb / vec3(0.52, 0.48, 0.41);
      float stain = sdFbm(vec2(p.x * 0.5, p.y * 0.06));
      diffuseColor.rgb *= mix(vec3(1.0), photo, 0.75) * (0.86 + stain * 0.26);`,
  },
}

/** Adds photographed, world-space surface detail to a standard material. */
export function withSurfaceDetail<T extends MeshStandardMaterial>(mat: T, kind: SurfaceKind): T {
  const { colour, bump, size, map = kind } = detail[kind]
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.sdMap = { value: tex(map, true) }
    shader.uniforms.sdNormal = { value: bump ? tex(`${kind}_n`, false) : null }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSdWorld;\nvarying vec3 vSdNormal;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 sdW = vec4(transformed, 1.0);
        vec3 sdN = objectNormal;
        #ifdef USE_INSTANCING
          sdW = instanceMatrix * sdW;
          sdN = mat3(instanceMatrix) * sdN;
        #endif
        vSdWorld = (modelMatrix * sdW).xyz;
        vSdNormal = normalize(mat3(modelMatrix) * sdN);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${common}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{${colour}\n}`)
    if (bump)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\nnormal = sdUp(normal, vSdWorld.xz / ${size.toFixed(1)}, ${bump.toFixed(2)});`,
      )
  }
  mat.customProgramCacheKey = () => `vg-surface-v6-${kind}`
  return mat
}
