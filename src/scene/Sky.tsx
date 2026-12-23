import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { palette, SUN_DIRECTION } from './palette'
import { transient } from '@/state/transient'
import { onNight, timeUniforms } from './timeOfDay'

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    // Direction from the dome centre (which follows the camera) to this vertex.
    vDir = normalize(position);
    // Drawn first with no depth write, so everything else paints over it.
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uHaze;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uMirror;
  uniform float uVeil;
  uniform float uNight;
  uniform vec3 uMoonDir;

  float skHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  vec3 nightSky(vec3 d) {
    float up = max(d.y, 0.0);
    vec3 col = mix(vec3(0.030, 0.042, 0.085), vec3(0.004, 0.007, 0.022), pow(up, 0.45));
    // The city's own glow on the haze.
    col += vec3(0.115, 0.066, 0.034) * exp(-up * 9.0);
    // Stars: one candidate per cell of a fine grid, fading out near the horizon.
    vec3 g = d * 190.0;
    vec3 id = floor(g);
    float h = skHash(id);
    if (h > 0.985) {
      vec3 c = id + 0.5 + (vec3(skHash(id + 3.1), skHash(id + 5.7), skHash(id + 9.2)) - 0.5) * 0.5;
      float dist = length(g - c);
      col += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.7), skHash(id + 1.3)) * smoothstep(0.32, 0.0, dist) * (h - 0.985) * 66.0 * smoothstep(0.03, 0.3, d.y);
    }
    // Moon with a soft halo.
    float m = max(dot(d, uMoonDir), 0.0);
    float disc = smoothstep(0.99986, 0.99992, m);
    col += vec3(0.55, 0.66, 0.95) * (pow(m, 420.0) * 0.16 + pow(m, 24.0) * 0.022) + vec3(1.0, 0.97, 0.9) * disc * 2.2;
    return col;
  }
  varying vec3 vDir;

  float skNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    #define H2(q) skHash(vec3(q, 1.7))
    return mix(mix(H2(i), H2(i + vec2(1.0, 0.0)), u.x), mix(H2(i + vec2(0.0, 1.0)), H2(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float skFbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * skNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return v;
  }
  /** Clear late-afternoon air: deep blue overhead, pale at the horizon, warm around the sun. */
  vec3 daySky(vec3 d, float s) {
    float up = max(d.y, 0.0);
    vec3 col = mix(vec3(0.62, 0.77, 0.94), vec3(0.20, 0.42, 0.82), smoothstep(0.0, 0.32, up));
    col = mix(col, vec3(0.055, 0.17, 0.50), smoothstep(0.2, 0.95, up));
    float low = exp(-up * 6.0);
    col = mix(col, vec3(1.15, 0.90, 0.66), low * pow(s, 3.0) * 0.75);
    col += uSunColor * (pow(s, 8.0) * 0.14 + pow(s, 90.0) * 0.5 + pow(s, 900.0) * 1.6);
    // High ice clouds, combed out by the wind.
    vec2 p = d.xz / (up + 0.12);
    vec2 w = vec2(p.x * 0.5 + p.y * 0.2, p.y * 1.5 - p.x * 0.5);
    float wisps = smoothstep(0.42, 0.95, skFbm(w * 1.3 + skFbm(w * 0.7) * 1.4)) * smoothstep(0.04, 0.3, up);
    return mix(col, vec3(1.15, 1.10, 1.06), wisps * 0.55);
  }
  /** What facades mirror besides the sky: clouds, the skyline across the street and the ground. */
  vec3 surroundings(vec3 col, vec3 d) {
    vec2 p = d.xz / (max(d.y, 0.0) + 0.25);
    float c = smoothstep(0.5, 0.68, skFbm(p * 1.7 + 4.0)) * smoothstep(0.05, 0.2, d.y);
    col = mix(col, mix(vec3(1.5, 1.42, 1.3), vec3(0.09, 0.1, 0.14), uNight), c * 0.8);
    float az = atan(d.z, d.x) * 14.0;
    float cell = floor(az);
    float h = 0.03 + 0.26 * skHash(vec3(cell, 2.0, 5.0)) * skHash(vec3(cell, 7.0, 1.0));
    float f = fract(az);
    if (d.y < h && d.y > -0.02 && f > 0.06) {
      vec2 g = vec2(f * 7.0, d.y * 90.0);
      float pane = step(0.25, fract(g.x)) * step(0.3, fract(g.y));
      float lit = step(0.6, skHash(vec3(floor(g), cell)));
      vec3 wall = mix(vec3(0.34, 0.33, 0.32), vec3(0.72, 0.66, 0.58), skHash(vec3(cell, 3.0, 3.0))) * mix(0.5, 1.1, step(0.5, f));
      vec3 town = mix(wall, vec3(0.16, 0.21, 0.27), pane);
      vec3 dark = mix(vec3(0.015), vec3(1.3, 0.85, 0.45) * lit, pane);
      col = mix(town, dark, uNight);
    }
    vec3 ground = mix(vec3(0.17, 0.18, 0.15), vec3(0.035, 0.03, 0.028), uNight);
    return mix(col, ground, smoothstep(0.0, -0.05, d.y));
  }

  void main() {
    vec3 d = normalize(vDir);
    float s = max(dot(d, uSunDir), 0.0);
    vec3 col = daySky(d, s);
    if (uNight > 0.001) col = mix(col, nightSky(d), uNight);
    if (uMirror > 0.5) col = surroundings(col, d);
    else col = mix(col, uHaze, smoothstep(0.05, -0.02, d.y) * 0.9);
    // The sun itself.
    col += (1.0 - uNight) * uSunColor * smoothstep(0.99972, 0.99988, dot(d, uSunDir)) * 18.0;
    // Cloud vapour around the camera.
    col = mix(col, mix(vec3(1.25, 1.24, 1.24), vec3(0.08, 0.09, 0.13), uNight), uVeil);

    // A touch of noise hides banding in the gradients.
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.008;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const hazeNight = new Color(palette.nightHaze)
const ENV_INTENSITY = 0.5

/** Clear sky with high wisps (the big clouds are in worlds/Clouds.tsx). Follows the camera so it is always at infinity. */
export default function Sky() {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(() => {
    const sun = new Vector3(...SUN_DIRECTION).normalize()
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        uHaze: { value: new Color(palette.sky) },
        uSunColor: { value: new Color(palette.sunGlow) },
        uSunDir: { value: sun },
        uNight: timeUniforms.uNight,
        uMoonDir: { value: new Vector3(-0.42, 0.5, -0.76).normalize() },
        uMirror: { value: 0 },
        uVeil: { value: 0 },
      },
    })
  }, [])
  const geometry = useMemo(() => new SphereGeometry(1000, 48, 24), [])
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)

  // Bake this same sky into the reflection environment once:
  // glass and metal then mirror the real sky instead of a studio light.
  useEffect(() => {
    const envScene = new Scene()
    envScene.add(new Mesh(geometry, material))
    const pmrem = new PMREMGenerator(gl)
    const now = timeUniforms.uNight.value
    const haze = material.uniforms.uHaze!.value as Color
    const picture = (night: number) => {
      timeUniforms.uNight.value = night
      haze.set(night ? palette.nightHaze : palette.sky)
      return pmrem.fromScene(envScene, 0, 1, 2000, { size: 512 })
    }
    material.uniforms.uMirror!.value = 1
    material.uniforms.uVeil!.value = 0
    const day = picture(0)
    const night = picture(1)
    material.uniforms.uMirror!.value = 0
    timeUniforms.uNight.value = now
    pmrem.dispose()
    // Reflections cross over at dusk: the old ones fade down, the new ones fade up.
    const off = onNight((n) => {
      scene.environment = n > 0.5 ? night.texture : day.texture
      scene.environmentIntensity = n > 0.5 ? 1.5 * Math.min(1, (n - 0.5) * 2 + 0.25) : ENV_INTENSITY * Math.max(0.25, 1 - n * 1.5)
      haze.set(palette.sky).lerp(hazeNight, n)
    })
    return () => {
      off()
      scene.environment = null
      day.dispose()
      night.dispose()
    }
  }, [gl, scene, geometry, material])

  useFrame((state) => {
    mesh.current?.position.copy(state.camera.position)
    material.uniforms.uVeil!.value = transient.veil
  })

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-1} userData={{ sky: true }} frustumCulled={false} />
}
