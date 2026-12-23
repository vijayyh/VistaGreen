import type { Pose } from './types'

/**
 * Scroll intro keyframes, authored with ?debug=true → "Copy camera pose JSON".
 * `at` is scroll progress (0–1) through the intro. The camera circles the tower
 * while it is built from the ground up, then pulls back to reveal the city.
 */
export interface IntroKey extends Pose {
  at: number
}

export const introKeys: readonly IntroKey[] = [
  { at: 0.0, position: [58, 9, 78], target: [0, 5, 0], fov: 44 },
  { at: 0.15, position: [84, 24, 70], target: [0, 16, 0], fov: 42 },
  { at: 0.35, position: [230, 92, 120], target: [0, 46, 0], fov: 40 },
  { at: 0.55, position: [270, 150, -170], target: [0, 84, 0], fov: 40 },
  // Up through the clouds, a look down at the valley, and back into the city.
  // Arc around the +x/+z side so the camera circles the tower instead of cutting past it.
  { at: 0.6, position: [320, 170, 60], target: [0, 100, 0], fov: 40 },
  { at: 0.65, position: [190, 380, 360], target: [0, 100, 0], fov: 40 },
  { at: 0.73, position: [-230, 760, 430], target: [0, 90, 0], fov: 42 },
  { at: 0.86, position: [150, 150, 270], target: [0, 118, 0], fov: 40 },
  { at: 1.0, position: [170, 74, 335], target: [-44, 92, 16], fov: 40 },
]

/** Scroll progress at which the Blender construction animation reaches its last frame. */
export const constructionEnd = 0.8

/** Explore overview: the whole city in frame. */
export const explorePose: Pose = { position: [-330, 235, 610], target: [0, 118, 0], fov: 42 }

/** Inspect framings, keyed by hotspot id. */
export const inspectPoses: Record<string, Pose> = {
  'vista-one': { position: [-124, 56, 296], target: [0, 102, 0], fov: 42 },
  lobby: { position: [15, 1.9, 21], target: [-3, 1.9, 5], fov: 58, look: 'first-person' },
  'green-court': { position: [-232, 30, 286], target: [-180, 23, 180], fov: 42 },
  'vista-exchange': { position: [108, 24, 268], target: [180, 7, 180], fov: 38 },
  'site-04': { position: [-262, 42, -78], target: [-180, 30, -180], fov: 42 },
  hq: { position: [134, 15, -108], target: [180, 5, -180], fov: 40 },
  partners: { position: [62, 30, 272], target: [0, 12, 180], fov: 40 },
}

/** Lobby walkable area (metres, tower-local) for click-to-walk. */
export const lobbyBounds = { half: 24, coreHalf: 6, eye: 1.9 }
