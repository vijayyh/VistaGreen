export const MOBILE_QUERY = '(max-width: 767px)'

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

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia(MOBILE_QUERY).matches
}

export function isDebug(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('debug') === 'true'
}
