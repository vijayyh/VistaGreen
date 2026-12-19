/**
 * The city around the campus. Road centrelines form a grid; the blocks between
 * them hold VistaGreen projects, parks or generic neighbouring buildings.
 */
export const city = {
  /** Road centrelines, metres, used for both x and z. */
  grid: [-480, -280, -80, 80, 280, 480] as const,
  roadWidth: 14,
  /** Roads run to ±extent. */
  extent: 500,
  /** Raised pavement height of each block. */
  curb: 0.2,
  /** Block centres that hold VistaGreen projects (x, z). */
  projectBlocks: [
    [0, 0],
    [-180, 180],
    [180, 180],
    [-180, -180],
    [180, -180],
    [0, 180],
  ] as ReadonlyArray<readonly [number, number]>,
  parkBlocks: [
    [-380, 0],
    [380, -180],
    [0, -380],
  ] as ReadonlyArray<readonly [number, number]>,
} as const
