/**
 * Phones get the scroll-only story. A narrow window with a mouse (split screen, side pane)
 * keeps the full 3D city: only touch screens count as phones between 560 and 767px.
 */
export const MOBILE_QUERY = '(max-width: 559px), (max-width: 767px) and (pointer: coarse)'

export type GpuTier = 'low' | 'high'

/** Rough capability guess. Low tier gets the simplified, scroll-only experience. */
export function detectGpuTier(): GpuTier {
  if (typeof navigator === 'undefined') return 'high'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 4
  const lowMemory = (nav.deviceMemory ?? 8) <= 4
  return coarse && (fewCores || lowMemory) ? 'low' : 'high'
}

/**
 * Graphics built into the processor (most office laptops) or software drawing: these start on the
 * light finishing pass instead of discovering mid-visit that the full one is too much.
 */
export function isModestGpu(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return /intel(?!.*\barc\b)|swiftshader|llvmpipe|basic render|mali|adreno|powervr|radeon\(tm\) graphics|vega \d\b/i.test(name)
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia(MOBILE_QUERY).matches
}

export function isDebug(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('debug') === 'true'
}
