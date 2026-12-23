import { useContext, useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposerContext } from '@react-three/postprocessing'
import { Pass, type EffectComposer } from 'postprocessing'
import { DataTexture, HalfFloatType, LinearFilter, Matrix4, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer } from 'three'
import { transient } from '@/state/transient'

/**
 * Full-resolution picture from a smaller drawing. Every frame the scene is drawn a fraction of a pixel to the side;
 * the last frames are laid over each other (following the camera) into a picture as fine as the screen. It smooths edges
 * as well, so no other edge smoothing is needed. `transient.renderScale` is the size of the drawing against the screen.
 */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }
`

const blend = () =>
  new ShaderMaterial({
    name: 'SharpBlend',
    vertexShader,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
    toneMapped: false,
    uniforms: {
      tNow: { value: null }, tPast: { value: null }, tDepth: { value: null },
      uLow: { value: new Vector2() }, uHigh: { value: new Vector2() }, uShift: { value: new Vector2() },
      uMove: { value: new Matrix4() }, uStill: { value: 0 }, uFresh: { value: 1 },
    },
    fragmentShader: /* glsl */ `
      uniform sampler2D tNow, tPast;
      uniform highp sampler2D tDepth;
      uniform vec2 uLow, uHigh, uShift;
      uniform mat4 uMove;
      uniform float uStill, uFresh;
      varying vec2 vUv;
      // Smooth curve through the old picture: plain sampling would soften it a little more every frame.
      vec4 past(vec2 uv) {
        vec2 p = uv * uHigh, c = floor(p - 0.5) + 0.5, f = p - c;
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
        vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
        vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
        vec2 w3 = f * f * (-0.5 + 0.5 * f);
        vec2 w12 = w1 + w2;
        vec2 a = (c - 1.0) / uHigh, b = (c + w2 / w12) / uHigh, d = (c + 2.0) / uHigh;
        vec4 s = texture2D(tPast, vec2(b.x, a.y)) * w12.x * w0.y + texture2D(tPast, vec2(a.x, b.y)) * w0.x * w12.y
          + texture2D(tPast, b) * w12.x * w12.y + texture2D(tPast, vec2(d.x, b.y)) * w3.x * w12.y + texture2D(tPast, vec2(b.x, d.y)) * w12.x * w3.y;
        float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
        return max(s / w, 0.0);
      }
      void main() {
        vec2 at = (vUv + uShift) * uLow - 0.5;
        ivec2 near = ivec2(floor(at + 0.5)), last = ivec2(uLow) - 1;
        vec3 sum = vec3(0.0), wide = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0);
        float weight = 0.0, all9 = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          ivec2 q = near + ivec2(x, y);
          vec3 c = sqrt(clamp(texelFetch(tNow, clamp(q, ivec2(0), last), 0).rgb, 0.0, 4.0));
          vec2 d = at - vec2(q);
          float w = exp(-dot(d, d) * 5.0);
          sum += c * w; weight += w;
          w = exp(-dot(d, d) * 1.7);
          wide += c * w; all9 += w;
          m1 += c; m2 += c * c;
        }
        vec3 now = sum / weight;
        wide /= all9;
        vec2 uv = vUv;
        if (uStill < 0.5) {
          float z = texelFetch(tDepth, clamp(near, ivec2(0), last), 0).r;
          for (int i = 0; i < 4; i++) z = min(z, texelFetch(tDepth, clamp(near + ivec2(i % 2 * 2 - 1, i / 2 * 2 - 1), ivec2(0), last), 0).r);
          vec4 was = uMove * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0);
          uv = was.xy / was.w * 0.5 + 0.5;
        }
        float count = 0.0;
        vec3 old = now;
        if (uFresh < 0.5 && all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
          vec4 h = uStill > 0.5 ? texelFetch(tPast, ivec2(gl_FragCoord.xy), 0) : past(uv);
          m1 /= 9.0;
          vec3 spread = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)) * mix(1.3, 2.6, uStill) + 0.004;
          // Whatever the new frame cannot explain (something moved, a lamp went on) is let go.
          old = clamp(h.rgb, m1 - spread, m1 + spread);
          float gone = clamp(length(h.rgb - old) * 5.0, 0.0, 1.0);
          count = min(h.a, mix(9.0, 28.0, uStill)) * (1.0 - 0.75 * gone);
        }
        float hit = min(weight, 1.0);
        // Freshly uncovered spots have no older frames to lean on: start them soft instead of blocky.
        now = mix(wide, now, clamp(count / 5.0, 0.0, 1.0));
        gl_FragColor = vec4(mix(old, now, hit / (count + hit)), count + hit);
      }`,
  })

const finish = () =>
  new ShaderMaterial({
    name: 'SharpFinish',
    vertexShader,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
    toneMapped: false,
    uniforms: { tPast: { value: null }, uSharp: { value: 0.35 } },
    fragmentShader: /* glsl */ `
      uniform sampler2D tPast;
      uniform float uSharp;
      vec3 px(ivec2 o) { return texelFetch(tPast, clamp(ivec2(gl_FragCoord.xy) + o, ivec2(0), textureSize(tPast, 0) - 1), 0).rgb; }
      void main() {
        vec3 c = px(ivec2(0)), n = px(ivec2(0, 1)), s = px(ivec2(0, -1)), e = px(ivec2(1, 0)), w = px(ivec2(-1, 0));
        vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
        // Crisper, but never beyond what the neighbours show: no bright or dark outlines.
        c = clamp(c + (c - (n + s + e + w) * 0.25) * uSharp * 2.0, lo, hi);
        c *= c;
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        gl_FragColor = vec4(c + grain / 255.0, 1.0);
      }`,
  })

/** Evenly spread offsets inside a pixel (Halton 2, 3). */
const halton = (i: number, base: number) => {
  let f = 1
  let r = 0
  for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base)
  return r - 0.5
}
const offsets = Array.from({ length: 32 }, (_, i) => [halton(i + 1, 2), halton(i + 1, 3)] as const)

class SharpenedPass extends Pass {
  private blend = blend()
  private finish = finish()
  private past: WebGLRenderTarget[] = []
  private turn = 0
  private tick = 0
  private size = new Vector2()
  private low = new Vector2()
  private view = new Matrix4()
  private lastView = new Matrix4()
  private kept = new Matrix4()
  private none = new DataTexture(new Uint8Array(4), 1, 1)
  private composer: EffectComposer | null = null
  private dirty = true
  private fresh = true

  constructor(private eye: PerspectiveCamera) {
    super('SharpenedPass')
    this.needsSwap = false
    this.needsDepthTexture = true
  }

  setDepthTexture(texture: Texture | null) {
    this.blend.uniforms.tDepth!.value = texture ?? this.none
  }
  getDepthTexture() {
    const t = this.blend.uniforms.tDepth!.value as Texture | null
    return (t === this.none ? null : t) as never
  }

  /** The composer sizes everything like the screen; the drawing itself is kept smaller. */
  private adopt(composer: EffectComposer) {
    if (this.composer === composer) return
    this.composer = composer
    this.dirty = true
    const { addPass, setSize } = composer
    composer.addPass = (...a) => {
      addPass.apply(composer, a)
      this.dirty = true
    }
    composer.setSize = (...a) => {
      setSize.apply(composer, a)
      this.dirty = true
    }
  }

  before(gl: WebGLRenderer, composer: EffectComposer) {
    this.adopt(composer)
    gl.getDrawingBufferSize(this.size)
    const w = Math.max(2, Math.round(this.size.x * transient.renderScale))
    const h = Math.max(2, Math.round(this.size.y * transient.renderScale))
    if (this.dirty || this.low.x !== w || this.low.y !== h) {
      this.dirty = false
      this.low.set(w, h)
      const c = composer as unknown as { inputBuffer: WebGLRenderTarget; outputBuffer: WebGLRenderTarget; depthRenderTarget: WebGLRenderTarget | null; passes: Pass[] }
      c.inputBuffer.setSize(w, h)
      c.outputBuffer.setSize(w, h)
      c.depthRenderTarget?.setSize(w, h)
      for (const p of c.passes) if (p !== this) p.setSize(w, h)
    }
    if (this.past[0]?.width !== this.size.x || this.past[0]?.height !== this.size.y) {
      for (const t of this.past) t.dispose()
      this.past = [0, 1].map(() => new WebGLRenderTarget(this.size.x, this.size.y, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }))
      this.fresh = true
    }
    const cam = this.eye
    cam.updateMatrixWorld()
    this.kept.copy(cam.projectionMatrix)
    this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const [x, y] = offsets[this.tick++ % offsets.length]!
    // uShift: how far this frame's picture sits from the true one, in picture widths.
    ;(this.blend.uniforms.uShift!.value as Vector2).set(x / w, y / h)
    cam.projectionMatrix.elements[8]! -= (2 * x) / w
    cam.projectionMatrix.elements[9]! -= (2 * y) / h
  }

  after() {
    this.eye.projectionMatrix.copy(this.kept)
  }

  render(gl: WebGLRenderer, input: WebGLRenderTarget | null) {
    const [to, from] = [this.past[this.turn], this.past[1 - this.turn]]
    if (!to || !from || !input) return
    this.turn = 1 - this.turn
    const u = this.blend.uniforms
    u.tNow!.value = input.texture
    u.tPast!.value = from.texture
    ;(u.uLow!.value as Vector2).copy(this.low)
    ;(u.uHigh!.value as Vector2).copy(this.size)
    u.uStill!.value = this.view.equals(this.lastView) ? 1 : 0
    u.uFresh!.value = this.fresh ? 1 : 0
    // From where a point is on screen now to where it was a frame ago.
    ;(u.uMove!.value as Matrix4).copy(this.view).invert().premultiply(this.lastView)
    this.fullscreenMaterial = this.blend
    gl.setRenderTarget(to)
    gl.render(this.scene, this.camera)
    this.fullscreenMaterial = this.finish
    this.finish.uniforms.tPast!.value = to.texture
    gl.setRenderTarget(null)
    gl.render(this.scene, this.camera)
    this.lastView.copy(this.view)
    this.fresh = false
  }

  dispose() {
    for (const t of this.past) t.dispose()
    this.past = []
    this.blend.dispose()
    this.finish.dispose()
    this.none.dispose()
  }
}

/** Last step of the effects chain (Effects.tsx). */
export default function SharpPass() {
  const { composer } = useContext(EffectComposerContext)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const pass = useMemo(() => new SharpenedPass(camera), [camera])
  useEffect(() => () => pass.dispose(), [pass])
  // Around the composer's own frame (priority 1), after the camera has moved (0).
  useFrame(({ gl }) => pass.before(gl, composer), 0.9)
  useFrame(() => pass.after(), 1.1)
  return <primitive object={pass} dispose={null} />
}
