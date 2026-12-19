/** Scene colours, kept in step with the CSS tokens in src/styles/globals.css. */
/** Where the sun is (unit-ish vector toward it). Drives the sky's sun disc and the shadow light. */
export const SUN_DIRECTION = [-0.8, 0.32, -0.45] as const

export const palette = {
  /** Horizon haze — also the fog colour, so the city fades into the sky. */
  sky: '#eceee8',
  skyZenith: '#79a3cf',
  sunGlow: '#ffe2b0',
  skyFill: '#eef0ef',
  groundBounce: '#cbbfa6',
  skyLight: '#fbf9f4',
  groundLight: '#c9cbb8',
  sun: '#ffe9c9',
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
  brass: '#a88b5c',
  ink: '#1f2a24',
  line: '#3d4a43',
} as const
