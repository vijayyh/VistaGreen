/**
 * Blender-authored assets (blender/vistagreen.blend → public/models).
 * Exported Y-up, 1 unit = 1 m, Draco-compressed. Set a value to null to fall back to the
 * procedural placeholder.
 */
export const models = {
  /** Vista One built floor by floor; one animation, scrubbed by the scroll intro. */
  towerBuild: '/models/tower_build.glb' as string | null,
  /** Furnished home for a typical Vista One floor (blender/build_apartment.py), loaded on demand. */
  apartment: '/models/apartment.glb',
  /** Its baked light, second UV set. */
  apartmentLight: '/models/apartment_light.jpg',
}

/** Self-hosted Draco decoder (copied from three/examples/jsm/libs/draco/gltf). */
export const dracoPath = '/draco/'
