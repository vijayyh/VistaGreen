import { MeshStandardMaterial } from 'three'
import { roomGlsl } from './litRooms'
import { timeUniforms } from '../timeOfDay'

/**
 * Facade material for the neighbouring city (one instanced mesh, every building).
 * Everything is derived in the shader from world position + the instance's centre, so no textures load:
 * - ~1/3 of buildings are glass curtain walls (mullion grid, dark spandrel bands),
 *   the rest are masonry with punched, recessed windows (instance colour = wall material).
 * - Rooms are visible behind the glass (litRooms.ts), about a third with their lamps on.
 * - Glass is set to low roughness / high metalness so it mirrors the sky environment.
 * - Ground floors are glazed shopfronts; roofs are gravel; walls carry light weathering.
 */
export function createWindowMaterial() {
  const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = timeUniforms.uNight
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
        ${roomGlsl}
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
        vec2 vgPane = vec2(0.0);
        vec3 vgInside = vec3(0.0);
        float vgStyle = vgHash(floor(vVgCenter.xz * 0.1) + 3.7);
        bool vgCurtain = vgStyle > 0.45;
        // Not one white town: some buildings in limestone, some in slate grey.
        float vgTone = vgHash(floor(vVgCenter.xz * 0.1) + 8.3);
        vec3 vgWall = diffuseColor.rgb * (vgTone < 0.4 ? vec3(1.0) : vgTone < 0.75 ? vec3(0.80, 0.765, 0.71) : vec3(0.5, 0.52, 0.55));

        if (abs(vVgNormal.y) < 0.5) {
          vec2 t = normalize(vec2(-vVgNormal.z, vVgNormal.x));
          float u = dot(vVgWorld.xz, t);
          float y = vVgWorld.y;
          float storey = 3.6;
          float fy = fract(y / storey);
          float floorId = floor(y / storey);

          vec3 vgV = normalize(vVgWorld - cameraPosition);
          vec3 vgD = vec3(dot(vgV.xz, t), vgV.y, -dot(vgV, vVgNormal));
          float vgSeed = floor(vgStyle * 97.0) + floor(t.x * 3.0 + t.y * 5.0);
          float vgU = u + 5000.0;
          vgPane = vec2(floor(u / (vgCurtain ? 1.5 : 3.3)), floorId) + vgSeed;

          if (y < 4.4) {
            vgInside = lrRoom(vgU, y, vgD, vec3(4.8, 4.4, 6.0), vgSeed, 0.8);
            // Shopfront: tall glazing with slim frames, solid band above.
            float fu = fract(u / 2.4);
            vgGlass = vgBand(y, 0.5, 3.7) * vgBand(fu, 0.03, 0.97);
            diffuseColor.rgb = mix(vgWall * 0.72, vec3(0.34, 0.40, 0.43), vgGlass);
          } else if (vgCurtain) {
            // Curtain wall: 1.5 m mullion grid, spandrel band at each slab.
            float bay = 1.5;
            vgInside = lrRoom(vgU, y, vgD, vec3(bay * 3.0, storey, 6.0), vgSeed, 0.3);
            float fu = fract(u / bay);
            float spandrel = 1.0 - vgBand(fy, 0.24, 0.97);
            float mullion = 1.0 - vgBand(fu, 0.035, 0.965);
            vgGlass = (1.0 - spandrel) * (1.0 - mullion);
            float tint = vgHash(vec2(floor(u / bay), floorId));
            vec3 glassCol = mix(vec3(0.20, 0.30, 0.38), vec3(0.42, 0.55, 0.64), tint);
            vec3 frameCol = vec3(0.30, 0.31, 0.32);
            vec3 spandrelCol = mix(vec3(0.30, 0.36, 0.40), vgWall * 0.5, 0.3);
            diffuseColor.rgb = mix(mix(frameCol, spandrelCol, spandrel), glassCol, vgGlass);
          } else {
            // Masonry with punched windows, recessed (darkened reveal around each opening).
            // A quarter of them have long ribbon windows between pale bands instead.
            bool ribbon = vgStyle < 0.25;
            float bay = ribbon ? 4.95 : 3.3;
            vec2 jamb = ribbon ? vec2(0.012, 0.988) : vec2(0.16, 0.84);
            vgInside = lrRoom(vgU, y, vgD, vec3(bay, storey, 4.5), vgSeed, 0.36);
            float fu = fract(u / bay);
            float win = vgBand(fy, 0.28, 0.86) * vgBand(fu, jamb.x, jamb.y);
            float reveal = vgBand(fy, 0.25, 0.89) * vgBand(fu, max(jamb.x - 0.03, 0.0), min(jamb.y + 0.03, 1.0)) - win;
            float cell = vgHash(vec2(floor(u / bay), floorId) + vgStyle * 17.0);
            vec3 glassCol = mix(vec3(0.16, 0.23, 0.29), vec3(0.38, 0.48, 0.56), cell);
            vgGlass = win;
            // Weathering: faint vertical streaks and per-building tone drift.
            float streak = vgNoise(vec2(u * 0.6, y * 0.04)) * 0.2 + vgNoise(vVgWorld.xz * 0.05 + y * 0.02) * 0.1;
            // Slab edges, panel joints and the grime below each sill.
            float joint = 1.0 - vgBand(fy, 0.012, 0.988);
            float seam = 1.0 - vgBand(fract(u / (bay * 0.5)), 0.008, 0.992);
            float drip = (1.0 - smoothstep(0.0, 0.26, fy)) * vgBand(fu, 0.12, 0.88) * vgNoise(vec2(u * 7.0, floorId)) * 0.3;
            float grain = vgNoise(vec2(u, y) * 6.0) * 0.07 + vgNoise(vec2(u, y) * 23.0) * 0.05;
            float shade = vgBand(fy, 0.8, 0.9) * vgBand(fu, 0.13, 0.87) * 0.5; // lintel shadow on the glass
            vec3 wall = vgWall * (1.02 - streak - grain - drip) * (1.0 - joint * 0.35) * (1.0 - seam * 0.14);
            vgInside *= 1.0 - shade;
            diffuseColor.rgb = mix(mix(wall, wall * 0.55, reveal), glassCol, win);
          }
        } else if (vVgNormal.y > 0.5) {
          // Roof: gravel, a little darker than the walls, with a parapet edge.
          float g = vgNoise(vVgWorld.xz * 1.7) * 0.1 + vgNoise(vVgWorld.xz * 0.2) * 0.08;
          vec3 cover = vgStyle > 0.8 ? vec3(0.20, 0.27, 0.11) : vgStyle > 0.4 ? vec3(0.52, 0.52, 0.52) : vec3(0.36, 0.37, 0.38);
          diffuseColor.rgb = cover * (0.82 + g * 2.0);
        }
        // By day the sky in the glass outshines the rooms behind it.
        totalEmissiveRadiance += vgInside * vgGlass * mix(0.22, 1.0, uNight);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.045, vgGlass);`,
      )
      // No two panes hang quite flat: the reflection breaks a little from one to the next.
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(normal + (vec3(vgHash(vgPane), vgHash(vgPane + 3.3), vgHash(vgPane + 8.1)) - 0.5) * 0.035 * vgGlass);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.9, vgGlass);`,
      )
  }
  mat.customProgramCacheKey = () => 'vg-facade-v10'
  return mat
}
