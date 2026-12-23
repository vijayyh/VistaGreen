import { Color, MathUtils } from 'three'

/**
 * Day ↔ night. One number (0 = golden hour, 1 = night) drives sky, sun, fog, lamps, windows and rooms.
 * Shaders read `timeUniforms`; everything else registers a callback. Never goes through React state.
 */
export const timeUniforms = {
  uNight: { value: 0 },
  uTime: { value: 0 },
}

type Listener = (night: number) => void
const listeners = new Set<Listener>()

/** Runs now and whenever the time of day changes. Returns the unsubscribe function. */
export function onNight(fn: Listener) {
  listeners.add(fn)
  fn(timeUniforms.uNight.value)
  return () => void listeners.delete(fn)
}

/** Called once a frame (Lighting.tsx). `goal` is 0 or 1. */
export function advanceTime(goal: number, dt: number) {
  timeUniforms.uTime.value += dt
  const now = timeUniforms.uNight.value
  if (now === goal) return
  let next = MathUtils.damp(now, goal, 1.7, dt)
  if (Math.abs(next - goal) < 0.003) next = goal
  timeUniforms.uNight.value = next
  for (const fn of listeners) fn(next)
}

const a = new Color()
const b = new Color()
/** Colour between its golden-hour and night value. */
export const mixColor = (out: Color, day: string, night: string, n: number) => out.copy(a.set(day)).lerp(b.set(night), n)
