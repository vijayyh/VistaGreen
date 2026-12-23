import { AdditiveBlending, MeshBasicMaterial, PlaneGeometry } from 'three'
import { glowTexture } from '../objects/street'
import { onNight } from '../timeOfDay'

/** Warm pool of light on the ground under a lamp, to be instanced. */
export const lampPool = {
  geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  material: new MeshBasicMaterial({ map: glowTexture('pool'), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }),
}
onNight((n) => {
  lampPool.material.opacity = 0.12 + n * 0.8
  lampPool.material.color.setRGB(1 + n * 0.5, 0.86, 0.72 - n * 0.36)
})
