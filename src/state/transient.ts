import type { PerspectiveCamera, Vector3 } from 'three'

/**
 * Per-frame values that must never go through React state.
 * Written by scroll handlers / CameraRig, read inside useFrame.
 */
export const transient = {
  /** Raw scroll progress through the intro section, 0–1 (from ScrollTrigger). */
  introProgress: 0,
  /** Damped intro progress, written by CameraRig each frame. */
  smoothProgress: 0,
  /** Pointer in normalised device coords, -1..1. */
  pointer: { x: 0, y: 0 },
  /** Pointer in CSS pixels, for the 2D hover label. */
  pointerPx: { x: 0, y: 0 },
  /** Live camera + look target, for the debug pose copier. */
  camera: null as PerspectiveCamera | null,
  target: null as Vector3 | null,
  /** True while the rig is in first-person (interior) look mode. */
  firstPerson: false,
  /** Something that casts shadows moved: re-render the (otherwise static) shadow map once. */
  shadowsDirty: true,
}
