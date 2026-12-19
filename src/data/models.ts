/**
 * Blender-authored assets (blender/vistagreen.blend → public/models).
 * Exported Y-up, 1 unit = 1 m, Draco-compressed. Set a value to null to fall back to the
 * procedural placeholder.
 */
export const models = {
  /** Vista One built floor by floor; one animation, scrubbed by the scroll intro. */
  towerBuild: '/models/tower_build.glb' as string | null,
  terrain: '/models/terrain.glb' as string | null,
}

/** Self-hosted Draco decoder (copied from three/examples/jsm/libs/draco/gltf). */
export const dracoPath = '/draco/'
