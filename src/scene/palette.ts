/** Scene colours, kept in step with the CSS tokens in src/styles/globals.css. */
/** Where the sun is (unit-ish vector toward it): low, front-left of every camera, and the same as in the baked rooms.
 * Drives the sky's sun disc and the shadow light. */
export const SUN_DIRECTION = [-0.62, 0.27, 0.74] as const

export const palette = {
  /** Horizon haze: also the fog colour, so far hills turn blue with distance as they do in clear air. */
  sky: '#c3d5e6',
  /** Night: moonlight, deep blue fill, haze lit by the city. */
  moon: '#9fb6e6',
  nightFill: '#33436b',
  nightBounce: '#2a2118',
  nightHaze: '#141b2b',
  skyZenith: '#5f7fb0',
  sunGlow: '#ffdcae',
  skyFill: '#bfd2ea',
  groundBounce: '#a59b8b',
  skyLight: '#fbf9f4',
  groundLight: '#c9cbb8',
  sun: '#ffe2c2',
  ground: '#dcdccb',
  groundHigh: '#b7c2a6',
  plaza: '#ece8de',
  road: '#d6d1c5',
  concrete: '#e9e5dc',
  concreteWarm: '#e2d9c8',
  glass: '#a9b9b3',
  glassDeep: '#8d9f99',
  frame: '#cfc8ba',
  sage: '#8fa58c',
  sageDeep: '#6f8a6c',
  brass: '#d2b988',
  ink: '#1f2a24',
  line: '#3d4a43',
} as const
