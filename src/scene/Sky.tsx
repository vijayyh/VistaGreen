import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { palette, SUN_DIRECTION } from './palette'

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
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uCloudCover;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(17.3, 9.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);

    // Haze at the horizon (matches the scene fog) into soft blue overhead.
    vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.32, h), 0.55));

    // Sun: hard disc, warm glow, broad halo.
    float s = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (smoothstep(0.9993, 0.9997, s) * 3.0 + pow(s, 64.0) * 0.55 + pow(s, 6.0) * 0.12);

    // Cloud deck: noise projected onto a plane above the camera, drifting slowly.
    if (d.y > 0.0) {
      vec2 uv = d.xz / (d.y + 0.12);
      vec2 drift = vec2(uTime * 0.006, uTime * 0.0025);
      float n = fbm(uv * 1.1 + drift);
      float detail = fbm(uv * 3.4 - drift * 1.7);
      float c = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.28, n * 0.8 + detail * 0.3);
      c *= smoothstep(0.015, 0.22, d.y); // thin out toward the horizon
      // Lit edges toward the sun, soft grey bellies away from it.
      float lit = 0.75 + 0.25 * pow(s, 4.0);
      float body = smoothstep(0.0, 1.0, c);
      vec3 cloud = mix(vec3(0.86, 0.89, 0.92), vec3(1.0, 0.99, 0.97), lit * (0.6 + 0.4 * body)) + uSunColor * pow(s, 18.0) * 0.35;
      col = mix(col, cloud, c * 0.95);
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const ENV_INTENSITY = 0.7

/** Sky dome with sun and drifting clouds. Follows the camera so it is always at infinity. */
export default function Sky({ clouds = 0.36 }: { clouds?: number }) {
  const mesh = useRef<Mesh>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        uniforms: {
          uZenith: { value: new Color(palette.skyZenith) },
          uHorizon: { value: new Color(palette.sky) },
          uSunColor: { value: new Color(palette.sunGlow) },
          uSunDir: { value: new Vector3(...SUN_DIRECTION).normalize() },
          uTime: { value: 0 },
          uCloudCover: { value: clouds },
        },
      }),
    [clouds],
  )
  const geometry = useMemo(() => new SphereGeometry(1000, 48, 24), [])
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)

  // Bake this same sky (sun included) into the reflection environment once:
  // glass and metal then mirror the real sky instead of a studio light.
  useEffect(() => {
    const envScene = new Scene()
    envScene.add(new Mesh(geometry, material))
    const pmrem = new PMREMGenerator(gl)
    const rt = pmrem.fromScene(envScene, 0, 1, 2000)
    pmrem.dispose()
    scene.environment = rt.texture
    scene.environmentIntensity = ENV_INTENSITY
    return () => {
      if (scene.environment === rt.texture) scene.environment = null
      rt.dispose()
    }
  }, [gl, scene, geometry, material])

  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    m.position.copy(state.camera.position)
    material.uniforms.uTime!.value = state.clock.elapsedTime
  })

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-1} frustumCulled={false} />
}
