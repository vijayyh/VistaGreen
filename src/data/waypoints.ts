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
  // Arc around the +x/+z side so the camera circles the tower instead of cutting past it.
  { at: 0.6, position: [320, 170, 60], target: [0, 100, 0], fov: 40 },
  { at: 0.66, position: [150, 195, 320], target: [0, 116, 0], fov: 40 },
  { at: 0.72, position: [-210, 215, 290], target: [0, 128, 0], fov: 40 },
  { at: 0.86, position: [150, 150, 270], target: [0, 118, 0], fov: 40 },
  { at: 1.0, position: [255, 110, 365], target: [-30, 90, 0], fov: 38 },
]

/** Scroll progress at which the Blender construction animation reaches its last frame. */
export const constructionEnd = 0.8

/** Explore overview: the whole city in frame. */
export const explorePose: Pose = { position: [520, 430, 620], target: [0, 30, 0], fov: 40 }

/** Inspect framings, keyed by hotspot id. */
export const inspectPoses: Record<string, Pose> = {
  'vista-one': { position: [205, 112, 335], target: [0, 104, 0], fov: 40 },
  lobby: { position: [15, 1.9, 21], target: [-3, 1.9, 5], fov: 58, look: 'first-person' },
  'green-court': { position: [-80, 62, 300], target: [-180, 24, 180], fov: 40 },
  'vista-exchange': { position: [280, 56, 300], target: [180, 9, 180], fov: 40 },
  'site-04': { position: [-62, 72, -80], target: [-180, 26, -180], fov: 40 },
  hq: { position: [265, 44, -92], target: [180, 6, -180], fov: 40 },
  partners: { position: [62, 30, 272], target: [0, 12, 180], fov: 40 },
}

/** Lobby walkable area (metres, tower-local) for click-to-walk. */
export const lobbyBounds = { half: 24, coreHalf: 6, eye: 1.9 }
