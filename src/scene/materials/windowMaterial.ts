import { MeshStandardMaterial } from 'three'

/**
 * Facade material for the neighbouring city: draws a grid of glazed windows on
 * vertical faces from world position, so one instanced mesh covers every building.
 * Instance colour tints the wall; windows keep a cool glass tone.
 */
export function createWindowMaterial() {
  const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVgWorld;\nvarying vec3 vVgNormal;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 vgWorld = vec4(transformed, 1.0);
        vec3 vgN = objectNormal;
        #ifdef USE_INSTANCING
          vgWorld = instanceMatrix * vgWorld;
          vgN = mat3(instanceMatrix) * vgN;
        #endif
        vgWorld = modelMatrix * vgWorld;
        vVgWorld = vgWorld.xyz;
        vVgNormal = normalize(mat3(modelMatrix) * vgN);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVgWorld;\nvarying vec3 vVgNormal;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (abs(vVgNormal.y) < 0.5) {
          vec2 t = normalize(vec2(-vVgNormal.z, vVgNormal.x));
          float u = dot(vVgWorld.xz, t);
          float fy = fract(vVgWorld.y / 3.6);
          float fu = fract(u / 3.3);
          float win = step(0.3, fy) * step(fy, 0.86) * step(0.14, fu) * step(fu, 0.86) * step(4.2, vVgWorld.y);
          float lobby = step(0.4, vVgWorld.y) * step(vVgWorld.y, 3.8) * step(0.08, fu) * step(fu, 0.92);
          float glass = max(win, lobby);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.63, 0.65), glass * 0.82);
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'vg-window-v1'
  return mat
}
