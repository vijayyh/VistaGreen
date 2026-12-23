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
  /** 0…1: cloud vapour in front of the camera while it moves through the cloud layer (Clouds.tsx). */
  veil: 0,
  /** 0 = tower closed, 1 = the floors above the opened storey have lifted away. */
  lift: 0,
  /** The home interior has loaded, so the tower may open its storey. */
  interiorReady: false,
  /** Something that casts shadows moved: re-render the (otherwise static) shadow map once. */
  shadowsDirty: true,
  /** Size of the 3D drawing against the screen, 0.5…1 (SharpPass.tsx builds the full-resolution picture from it). */
  renderScale: 1,
}
