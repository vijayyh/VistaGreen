import { MeshStandardMaterial } from 'three'

/**
 * Facade material for the neighbouring city (one instanced mesh, every building).
 * Everything is derived in the shader from world position + the instance's centre, so no textures load:
 * - ~1/3 of buildings are glass curtain walls (mullion grid, dark spandrel bands),
 *   the rest are masonry with punched, recessed windows (instance colour = wall material).
 * - Glass is set to low roughness / high metalness so it mirrors the sky environment.
 * - Ground floors are glazed shopfronts; roofs are gravel; walls carry light weathering.
 */
export function createWindowMaterial() {
  const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vVgWorld;
        varying vec3 vVgNormal;
        varying vec3 vVgCenter;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 vgWorld = vec4(transformed, 1.0);
        vec3 vgN = objectNormal;
        vec3 vgC = vec3(0.0);
        #ifdef USE_INSTANCING
          vgWorld = instanceMatrix * vgWorld;
          vgN = mat3(instanceMatrix) * vgN;
          vgC = instanceMatrix[3].xyz;
        #endif
        vgWorld = modelMatrix * vgWorld;
        vVgWorld = vgWorld.xyz;
        vVgNormal = normalize(mat3(modelMatrix) * vgN);
        vVgCenter = (modelMatrix * vec4(vgC, 1.0)).xyz;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vVgWorld;
        varying vec3 vVgNormal;
        varying vec3 vVgCenter;
        float vgHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vgNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(vgHash(i), vgHash(i + vec2(1.0, 0.0)), u.x), mix(vgHash(i + vec2(0.0, 1.0)), vgHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        // 1 inside [a,b] with a soft ~2cm edge (anti-aliased-ish at distance via fwidth).
        float vgBand(float x, float a, float b) {
          float w = max(fwidth(x) * 0.75, 0.002);
          return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float vgGlass = 0.0;
        float vgStyle = vgHash(floor(vVgCenter.xz * 0.1) + 3.7);
        bool vgCurtain = vgStyle > 0.66;
        vec3 vgWall = diffuseColor.rgb;

        if (abs(vVgNormal.y) < 0.5) {
          vec2 t = normalize(vec2(-vVgNormal.z, vVgNormal.x));
          float u = dot(vVgWorld.xz, t);
          float y = vVgWorld.y;
          float storey = 3.6;
          float fy = fract(y / storey);
          float floorId = floor(y / storey);

          if (y < 4.4) {
            // Shopfront: tall glazing with slim frames, solid band above.
            float fu = fract(u / 2.4);
            vgGlass = vgBand(y, 0.5, 3.7) * vgBand(fu, 0.03, 0.97);
            diffuseColor.rgb = mix(vgWall * 0.72, vec3(0.09, 0.11, 0.12), vgGlass);
          } else if (vgCurtain) {
            // Curtain wall: 1.5 m mullion grid, spandrel band at each slab.
            float bay = 1.5;
            float fu = fract(u / bay);
            float spandrel = 1.0 - vgBand(fy, 0.24, 0.97);
            float mullion = 1.0 - vgBand(fu, 0.035, 0.965);
            vgGlass = (1.0 - spandrel) * (1.0 - mullion);
            float tint = vgHash(vec2(floor(u / bay), floorId));
            vec3 glassCol = mix(vec3(0.07, 0.10, 0.12), vec3(0.12, 0.16, 0.18), tint);
            vec3 frameCol = vec3(0.10, 0.10, 0.10);
            vec3 spandrelCol = mix(vec3(0.16, 0.18, 0.19), vgWall * 0.35, 0.3);
            diffuseColor.rgb = mix(mix(frameCol, spandrelCol, spandrel), glassCol, vgGlass);
          } else {
            // Masonry with punched windows, recessed (darkened reveal around each opening).
            float bay = 3.3;
            float fu = fract(u / bay);
            float win = vgBand(fy, 0.28, 0.86) * vgBand(fu, 0.16, 0.84);
            float reveal = vgBand(fy, 0.25, 0.89) * vgBand(fu, 0.13, 0.87) - win;
            float cell = vgHash(vec2(floor(u / bay), floorId) + vgStyle * 17.0);
            // Some windows show a lit or blinded interior instead of a pure reflection.
            vec3 glassCol = cell > 0.85 ? vec3(0.55, 0.50, 0.42) : mix(vec3(0.08, 0.10, 0.11), vec3(0.16, 0.18, 0.19), cell);
            vgGlass = win * (cell > 0.85 ? 0.35 : 1.0);
            // Weathering: faint vertical streaks and per-building tone drift.
            float streak = vgNoise(vec2(u * 0.6, y * 0.04)) * 0.08 + vgNoise(vVgWorld.xz * 0.05 + y * 0.02) * 0.05;
            vec3 wall = vgWall * (0.95 - streak);
            diffuseColor.rgb = mix(mix(wall, wall * 0.55, reveal), glassCol, win);
          }
        } else if (vVgNormal.y > 0.5) {
          // Roof: gravel, a little darker than the walls, with a parapet edge.
          float g = vgNoise(vVgWorld.xz * 1.7) * 0.1 + vgNoise(vVgWorld.xz * 0.2) * 0.08;
          diffuseColor.rgb = vec3(0.56, 0.55, 0.52) * (0.92 + g);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.06, vgGlass);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.9, vgGlass);`,
      )
  }
  mat.customProgramCacheKey = () => 'vg-facade-v2'
  return mat
}
