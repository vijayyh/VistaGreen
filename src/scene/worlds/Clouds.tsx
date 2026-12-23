import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { mulberry32 } from '@/lib/terrain'
import { transient } from '@/state/transient'
import { palette, SUN_DIRECTION } from '../palette'
import { timeUniforms } from '../timeOfDay'

/** The cloud layer the camera rises and dives through, metres. */
export const cloudDeck = { low: 500, high: 660 }
const WIND = 5
const REACH = 3400

const vertexShader = /* glsl */ `
  attribute vec4 aPlace; // centre, width
  attribute vec3 aLook;  // picture 0…3, mirrored, tone
  varying vec2 vUv;
  varying float vFade;
  varying float vTone;
  varying vec3 vWorld;
  void main() {
    vec2 cell = vec2(mod(aLook.x, 2.0), 1.0 - floor(aLook.x / 2.0));
    vec2 q = uv;
    if (aLook.y > 0.5) q.x = 1.0 - q.x;
    vUv = (q * 0.996 + 0.002 + cell) * 0.5;
    vTone = aLook.z;
    // Faces the camera, but stays upright.
    vec3 centre = aPlace.xyz;
    vec3 view = normalize(cameraPosition - centre);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), view + vec3(1e-4, 0.0, 0.0)));
    vec3 up = cross(view, side);
    vWorld = centre + (side * position.x + up * position.y * 0.6) * aPlace.w;
    // Dissolves softly as the camera flies into it.
    vFade = smoothstep(aPlace.w * 0.10, aPlace.w * 0.75, distance(cameraPosition, centre));
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`
const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uNight;
  uniform vec3 uHazeDay;
  uniform vec3 uHazeNight;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying float vFade;
  varying float vTone;
  varying vec3 vWorld;
  void main() {
    vec3 t = texture2D(uMap, vUv).rgb;
    float cover = smoothstep(0.06, 1.0, t.g) * vFade;
    // Looking down, the flat base thins out so no cut edge shows.
    float down = smoothstep(0.1, 0.6, -normalize(vWorld - cameraPosition).y);
    cover *= mix(1.0, smoothstep(0.26, 0.55, fract(vUv.y * 2.0)), down);
    if (cover < 0.004) discard;
    vec3 ray = normalize(vWorld - cameraPosition);
    float facing = max(dot(ray, uSunDir), 0.0);
    // Sunlit heads, blue-grey undersides, bright rims when the sun stands behind.
    vec3 shade = mix(vec3(0.40, 0.48, 0.62), vec3(0.72, 0.80, 0.93), t.b);
    vec3 day = mix(shade, vec3(1.75, 1.60, 1.42), smoothstep(0.05, 0.85, t.r)) * vTone;
    day += vec3(1.5, 1.1, 0.7) * pow(facing, 7.0) * (1.0 - t.g * 0.85);
    vec3 night = mix(vec3(0.075, 0.060, 0.055), vec3(0.075, 0.095, 0.15), t.b) * (0.5 + t.r * 0.7);
    vec3 col = mix(day, night, uNight);
    float far = 1.0 - exp(-distance(cameraPosition, vWorld) * 0.00011);
    col = mix(col, mix(uHazeDay, uHazeNight, uNight), far);
    gl_FragColor = vec4(col, cover * (1.0 - far * 0.35) * mix(0.97, 0.75, uNight));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

interface Cloud {
  x: number
  y: number
  z: number
  w: number
  look: [number, number, number]
  far: boolean
  /** Stays put instead of drifting. */
  still?: boolean
}

/** Cumulus clouds over the city and along the horizon (pictures from blender/make_clouds.mjs). */
export default function Clouds() {
  const map = useTexture('/textures/clouds.jpg')
  const clouds = useMemo(() => {
    const rand = mulberry32(4)
    const out: Cloud[] = []
    const look = (): Cloud['look'] => [Math.floor(rand() * 4), rand() > 0.5 ? 1 : 0, 0.92 + rand() * 0.12]
    // The deck: loose groups of two or three, so gaps open onto the city.
    for (let i = 0; i < 30; i++) {
      const x = (rand() * 2 - 1) * REACH * 0.8
      const z = (rand() * 2 - 1) * REACH * 0.8
      const y = cloudDeck.low + rand() * (cloudDeck.high - cloudDeck.low)
      const w = 260 + rand() * 330
      for (let k = 0; k < 2 + Math.floor(rand() * 2); k++)
        out.push({ x: x + (rand() - 0.5) * w * 1.5, y: y + (rand() - 0.5) * 50, z: z + (rand() - 0.5) * w * 1.2, w: w * (k ? 0.45 + rand() * 0.4 : 1), look: look(), far: false })
    }
    // A ring around the scroll story's climb (waypoints.ts, 0.65–0.8), so it always passes between clouds.
    for (const [x, y, z, w] of [
      [-390, 590, 330, 300], [20, 560, 420, 290], [-330, 540, 120, 330], [90, 600, 180, 260],
      [-120, 620, 560, 280], [60, 470, 330, 200], [-60, 520, -60, 240], [250, 540, 60, 300],
      // Framing the look down.
      [-256, 553, 161, 250], [-25, 488, 385, 240], [-58, 623, 311, 170], [-280, 547, 312, 190], [-80, 595, 191, 210],
    ] as const)
      out.push({ x, y, z, w, look: look(), far: false, still: true })
    // Towers of cloud behind the mountains.
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rand() * 0.16
      const r = 5200 + rand() * 1800
      out.push({ x: Math.cos(a) * r, y: 720 + rand() * 560, z: Math.sin(a) * r, w: 1100 + rand() * 1300, look: look(), far: true })
    }
    return out
  }, [])

  const { geometry, place, looks } = useMemo(() => {
    const plane = new PlaneGeometry(1, 1)
    const g = new InstancedBufferGeometry()
    g.index = plane.index
    g.setAttribute('position', plane.attributes.position!)
    g.setAttribute('uv', plane.attributes.uv!)
    const place = new InstancedBufferAttribute(new Float32Array(clouds.length * 4), 4).setUsage(DynamicDrawUsage)
    const looks = new InstancedBufferAttribute(new Float32Array(clouds.length * 3), 3).setUsage(DynamicDrawUsage)
    g.setAttribute('aPlace', place)
    g.setAttribute('aLook', looks)
    g.instanceCount = clouds.length
    return { geometry: g, place, looks }
  }, [clouds])

  const material = useMemo(() => {
    map.colorSpace = NoColorSpace
    map.minFilter = LinearMipmapLinearFilter
    map.magFilter = LinearFilter
    map.anisotropy = 4
    map.needsUpdate = true
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uMap: { value: map },
        uNight: timeUniforms.uNight,
        uHazeDay: { value: new Color(palette.sky) },
        uHazeNight: { value: new Color(palette.nightHaze) },
        uSunDir: { value: new Vector3(...SUN_DIRECTION).normalize() },
      },
    })
  }, [map])

  const order = useRef(clouds.map((c) => ({ c, d: 0 })))
  const veil = useRef({ last: new Vector3(), speed: 0 })
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1)
    const eye = camera.position
    let inside = 0
    for (const o of order.current) {
      const c = o.c
      if (!c.far && !c.still) {
        c.x += WIND * dt
        if (c.x > REACH) c.x -= REACH * 2
      }
      o.d = (c.x - eye.x) ** 2 + (c.y - eye.y) ** 2 + (c.z - eye.z) ** 2
      if (!c.far) inside = Math.max(inside, 1 - Math.sqrt(o.d) / (c.w * 0.55))
    }
    order.current.sort((a, b) => b.d - a.d)
    order.current.forEach(({ c }, i) => {
      place.setXYZW(i, c.x, c.y, c.z, c.w)
      looks.setXYZ(i, ...c.look)
    })
    place.needsUpdate = true
    looks.needsUpdate = true

    // Moving through the deck, white vapour rushes past; it clears again when the camera rests.
    const v = veil.current
    const speed = Math.abs(eye.y - v.last.y) / Math.max(dt, 1e-3)
    v.last.copy(eye)
    v.speed += (Math.min(1, speed / 90) - v.speed) * Math.min(1, dt * 6)
    const mid = (cloudDeck.low + cloudDeck.high) / 2
    const layer = Math.exp(-(((eye.y - mid) / 85) ** 2))
    transient.veil = Math.min(0.9, v.speed * (layer * 0.62 + Math.max(0, inside) * 0.5))
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={1} raycast={() => null} />
}
