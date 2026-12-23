import { HalfFloatType, WebGLRenderTarget, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three'

/**
 * Everything a browser does the first time it meets a surface (building its shader, uploading its shape
 * and pictures) freezes the page for a moment. These helpers do it ahead of time, while nobody is waiting.
 */

/** Same kind of buffer the effects pass draws the scene into: shaders depend on it. */
const buffer = () => new WebGLRenderTarget(32, 32, { type: HalfFloatType })

/** Builds the shaders of `what` on the browser's own threads. `scene` supplies lights and sky when `what` is only a part. */
export async function prepareShaders(gl: WebGLRenderer, what: Object3D, camera: Camera, scene: Scene | null = null, direct = false) {
  const target = direct ? null : buffer()
  const before = gl.getRenderTarget()
  gl.setRenderTarget(target)
  const compiled = gl.compileAsync(what, camera, scene)
  gl.setRenderTarget(before)
  // Never hold the page back for a driver that doesn't answer.
  await Promise.race([compiled, new Promise((r) => setTimeout(r, 8000))])
  target?.dispose()
}

/** Draws every part of `what` once, seen or not, into a tiny picture nobody sees. */
export function drawOnce(gl: WebGLRenderer, scene: Scene, camera: Camera, what: Object3D = scene) {
  const hidden: Object3D[] = []
  const culled: Object3D[] = []
  what.traverse((o) => {
    if (!o.visible) {
      hidden.push(o)
      o.visible = true
    }
    if (o.frustumCulled) {
      culled.push(o)
      o.frustumCulled = false
    }
  })
  const target = buffer()
  const before = gl.getRenderTarget()
  try {
    gl.setRenderTarget(target)
    gl.render(scene, camera)
  } catch (error) {
    // Preparation is a bonus: whatever failed here is simply built when it is first seen.
    console.warn('[warm-up]', error)
  } finally {
    gl.setRenderTarget(before)
    target.dispose()
    for (const o of hidden) o.visible = false
    for (const o of culled) o.frustumCulled = true
  }
}

export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
