import type { MeshStandardMaterial } from 'three'
import { timeUniforms } from '../timeOfDay'

/**
 * Rooms behind glass, without modelling them: each window traces the view ray into an
 * imaginary box (back wall, sides, floor, ceiling) and shades what it hits. Some rooms have
 * their lamps on. Shared by the city facades and VistaGreen's own buildings.
 */
export const roomGlsl = /* glsl */ `
  uniform float uNight;
  float lrHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  /** u, y: metres along / up the facade. d: view ray as (along, up, inward). size: room (w, h, depth). */
  vec3 lrRoom(float u, float y, vec3 d, vec3 size, float seed, float litShare) {
    vec2 id = vec2(floor(u / size.x), floor(y / size.y));
    float h = lrHash(id + seed);
    float h2 = lrHash(id * 1.7 + seed + 9.0);
    vec3 p = vec3(u - id.x * size.x, y - id.y * size.y, 0.0);
    d.z = max(d.z, 0.02);
    vec3 dir = d + vec3(1e-4);
    vec3 t3 = (step(vec3(0.0), dir) * size - p) / dir;
    float t = min(min(t3.x, t3.y), t3.z);
    vec3 q = p + dir * t;
    // More lamps on after dark; in daylight the rooms read much dimmer than the street.
    float lit = smoothstep(0.0, 0.03, h - (1.0 - litShare * mix(0.62, 1.12, uNight)));
    // Lamp near the ceiling, a little off centre.
    vec3 lamp = vec3(size.x * (0.35 + 0.3 * h2), size.y * 0.8, size.z * 0.55);
    float fall = 1.0 / (0.5 + dot(q - lamp, q - lamp) * 0.32);
    vec3 surf = t == t3.y ? (dir.y > 0.0 ? vec3(0.8, 0.76, 0.7) : vec3(0.3, 0.2, 0.13)) : mix(vec3(0.62, 0.52, 0.42), vec3(0.42, 0.36, 0.33), step(0.5, h2));
    // Furniture-height darkening and a picture on the back wall.
    if (t == t3.z) {
      surf *= mix(0.45, 1.0, smoothstep(0.7, 0.8, q.y));
      vec2 a = abs(vec2(q.x - size.x * (0.3 + 0.4 * h), q.y - size.y * 0.52));
      surf = mix(surf, vec3(0.12, 0.1, 0.09), step(a.x, 0.42) * step(a.y, 0.3));
    }
    vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.8, 0.56), h2);
    vec3 room = surf * warm * fall * 2.6 * (0.55 + 0.9 * h2) * lit + surf * vec3(0.03, 0.035, 0.05);
    // Some have the curtains drawn: a soft even glow.
    float curtain = step(0.8, lrHash(id + seed * 2.3)) ;
    vec3 cloth = warm * vec3(0.55, 0.5, 0.42) * (0.8 + 0.2 * sin(u * 26.0)) * mix(0.06, 0.95, lit);
    return mix(room, cloth, curtain) * mix(vec3(0.8), vec3(1.25, 1.12, 0.98), uNight);
  }
`

interface Options {
  bay: number
  storey: number
  /** Offset of the first bay, metres. */
  shift?: number
  lit?: number
  depth?: number
}

/** Adds lit rooms to a plain glass material (local coordinates of the building). */
export function withLitRooms<T extends MeshStandardMaterial>(mat: T, { bay, storey, shift = 0, lit = 0.5, depth = 5 }: Options): T {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = timeUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLrPos;\nvarying vec3 vLrNormal;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vLrPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLrNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLrPos;\nvarying vec3 vLrNormal;\n${roomGlsl}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (abs(vLrNormal.y) < 0.5) {
          vec2 pane = floor(vec2(dot(vLrPos.xz, vec2(-vLrNormal.z, vLrNormal.x)) + ${shift.toFixed(3)}, vLrPos.y) / vec2(${(bay / 2).toFixed(4)}, ${storey.toFixed(2)}));
          normal = normalize(normal + (vec3(lrHash(pane), lrHash(pane + 3.3), lrHash(pane + 8.1)) - 0.5) * 0.03);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (abs(vLrNormal.y) < 0.5) {
          vec3 n = normalize(vLrNormal);
          vec2 tan2 = normalize(vec2(-n.z, n.x));
          vec3 v = normalize(vLrPos - cameraPosition);
          vec3 d = vec3(dot(v.xz, tan2), v.y, -dot(v, n));
          float side = floor(atan(n.z, n.x) * 2.0 + 0.5) * 7.0;
          totalEmissiveRadiance += mix(0.4, 1.0, uNight) * lrRoom(dot(vLrPos.xz, tan2) + ${shift.toFixed(3)} + 400.0 * ${bay.toFixed(4)}, vLrPos.y, d, vec3(${bay.toFixed(4)}, ${storey.toFixed(2)}, ${depth.toFixed(1)}), side, ${lit.toFixed(2)});
        }`,
      )
  }
  mat.customProgramCacheKey = () => `vg-rooms-v4-${bay}-${storey}-${shift}-${lit}-${depth}`
  return mat
}
