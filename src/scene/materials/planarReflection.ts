import { HalfFloatType, Matrix4, ShaderMaterial, UniformsUtils, type BufferGeometry, type Object3D, type Scene } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { timeUniforms } from '../timeOfDay'

const vertexShader = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUv;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vUp;
  void main() {
    vUv = textureMatrix * vec4(position, 1.0);
    vLocal = position;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vUp = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** Polished stone: a soft picture of the room that strengthens towards grazing angles. */
const polish = {
  name: 'PolishedFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    varying vec3 vLocal;
    varying vec3 vWorld;
    varying vec3 vUp;
    float strength(vec3 p) { return STRENGTH; }
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      // Nearly sharp close by, softer further off, as on honed marble.
      float r = 0.0016 + 0.0011 * min(distance(cameraPosition, vWorld), 6.0) * 0.4;
      vec3 sum = texture2D(tDiffuse, uv).rgb * 2.0;
      float w = 2.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854 + 0.3;
        float k = i % 2 == 0 ? 1.0 : 2.1;
        sum += min(texture2D(tDiffuse, uv + vec2(cos(a), sin(a) * 1.6) * r * k).rgb, vec3(4.0));
        w += 1.0;
      }
      float facing = clamp(dot(normalize(cameraPosition - vWorld), vUp), 0.0, 1.0);
      float f = (0.13 + 0.72 * pow(1.0 - facing, 3.2)) * strength(vLocal);
      gl_FragColor = vec4(sum / w, f);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

/** Silvered glass: a clean picture, a touch cooler and darker than the room. */
const silver = {
  name: 'SilverMirror',
  uniforms: polish.uniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    void main() {
      gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * vec3(0.90, 0.93, 0.93), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

/** The two mirror surfaces as plain materials, so their shaders can be prepared before anyone meets a mirror. */
export function mirrorSamples(floor: string[]) {
  const make = (s: { name: string; uniforms: typeof polish.uniforms; vertexShader: string; fragmentShader: string }) =>
    new ShaderMaterial({ name: s.name, uniforms: { ...UniformsUtils.clone(s.uniforms), textureMatrix: { value: new Matrix4() } }, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader })
  return [make(silver), ...floor.map((f) => Object.assign(make({ ...polish, fragmentShader: polish.fragmentShader.replace('STRENGTH', f) }), { transparent: true, depthWrite: false }))]
}

const all = new Set<Reflector>()

/**
 * A true planar reflection. Only the room it belongs to is drawn into it: starting from the ancestor
 * marked `userData.storey`, everything outside is skipped, and mirrors do not show each other.
 */
export function createMirror(geometry: BufferGeometry, width: number, height: number, floor?: string) {
  const shader = floor ? { ...polish, fragmentShader: polish.fragmentShader.replace('STRENGTH', floor) } : silver
  const m = new Reflector(geometry, { textureWidth: width, textureHeight: height, clipBias: 0.002, multisample: floor ? 0 : 2, shader })
  m.getRenderTarget().texture.type = HalfFloatType
  m.raycast = () => {}
  if (floor) {
    const material = m.material as ShaderMaterial
    material.transparent = true
    material.depthWrite = false
    material.polygonOffset = true
    material.polygonOffsetFactor = -0.5
    material.polygonOffsetUnits = -2
    m.renderOrder = 1
  }
  const draw = m.onBeforeRender
  // The room itself never moves, so the picture is only redrawn when the view or the light changes
  // (and once a second, for textures that arrive late).
  const seen = new Matrix4()
  let night = -1
  let drawn = -Infinity
  m.onBeforeRender = (gl, scene, camera, ...rest) => {
    const now = performance.now()
    if (now - drawn < 1000 && night === timeUniforms.uNight.value && seen.equals(camera.matrixWorld)) return
    drawn = now
    night = timeUniforms.uNight.value
    seen.copy(camera.matrixWorld)
    const skipped: Object3D[] = []
    const skip = (o: Object3D) => {
      if (!o.visible) return
      skipped.push(o)
      o.visible = false
    }
    let node: Object3D | null = m
    let outside = false
    while (node?.parent) {
      outside ||= node.userData.storey === true
      if (outside) for (const o of node.parent.children) if (o !== node && !(o as { isLight?: boolean }).isLight && !o.userData.sky) skip(o)
      node = node.parent
    }
    for (const o of all) if (o !== m) skip(o)
    draw.call(m, gl, scene as Scene, camera, ...rest)
    for (const o of skipped) o.visible = true
  }
  all.add(m)
  const dispose = m.dispose.bind(m)
  m.dispose = () => {
    all.delete(m)
    m.geometry.dispose()
    dispose()
  }
  return m
}
