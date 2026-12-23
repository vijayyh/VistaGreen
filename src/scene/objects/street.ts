import { BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '@/lib/terrain'

/** Street furniture and tree trunks, each a single small geometry to instance. */
export const plain = (g: BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv')
  return n
}

/** Tapered cylinder between two points. */
export function limb(from: Vector3, to: Vector3, r0: number, r1: number, sides = 7) {
  const along = to.clone().sub(from)
  const g = new CylinderGeometry(r1, r0, along.length(), sides, 1, true)
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize())
  g.applyMatrix4(new Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new Vector3(1, 1, 1)))
  return plain(g)
}

/** Trunk one unit tall that flares at the foot and forks into the crown. */
export function createTrunk() {
  const rand = mulberry32(14)
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
  const parts = [limb(v(0, 0, 0), v(0.01, 0.12, 0), 0.085, 0.055), limb(v(0.01, 0.12, 0), v(0.0, 0.72, 0.02), 0.055, 0.042)]
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + rand()
    const reach = 0.24 + rand() * 0.16
    parts.push(limb(v(0, 0.62 + i * 0.03, 0.02), v(Math.cos(a) * reach, 1.15 + rand() * 0.3, Math.sin(a) * reach), 0.03, 0.012, 5))
  }
  return mergeGeometries(parts)!
}

/** 8 m lamp post: base, tapered pole and a slim curved arm reaching over +z. The head sits at the arm's end. */
export function createLampPost() {
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
  const base = new CylinderGeometry(0.16, 0.2, 0.5, 10)
  base.translate(0, 0.25, 0)
  const head = new BoxGeometry(0.32, 0.09, 0.95)
  head.translate(0, 8.06, 1.75)
  return mergeGeometries([
    plain(base),
    limb(v(0, 0.4, 0), v(0, 7.2, 0), 0.085, 0.055, 9),
    limb(v(0, 7.2, 0), v(0, 7.85, 0.35), 0.055, 0.048, 8),
    limb(v(0, 7.85, 0.35), v(0, 8.08, 1.4), 0.048, 0.04, 8),
    plain(head),
  ])!
}

/** Bark: vertical ridges and patches in object space. */
export function barkMaterial() {
  const m = new MeshStandardMaterial({ color: '#6b5848', roughness: 0.95 })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBark;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBark;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float ridge = sin(atan(vBark.z, vBark.x) * 11.0 + sin(vBark.y * 21.0) * 1.6);
      diffuseColor.rgb *= 0.78 + 0.26 * ridge * 0.5 + 0.18 * sin(vBark.y * 57.0 + ridge * 2.0) * 0.5;`,
    )
  }
  m.customProgramCacheKey = () => 'vg-bark'
  return m
}

/** Soft radial or cone-shaped glow, drawn once. */
export function glowTexture(kind: 'pool' | 'beam') {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  if (kind === 'pool') {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,196,120,0.9)')
    g.addColorStop(0.3, 'rgba(255,178,98,0.46)')
    g.addColorStop(0.65, 'rgba(255,160,80,0.12)')
    g.addColorStop(1, 'rgba(255,150,70,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
  } else {
    // Two overlapping headlight cones, car at the bottom edge.
    const image = x.createImageData(128, 128)
    for (let j = 0; j < 128; j++) {
      for (let i = 0; i < 128; i++) {
        const v = 1 - j / 127
        const u = i / 127 - 0.5
        let s = 0
        for (const o of [-0.09, 0.09]) {
          const w = 0.05 + v * 0.2
          s += Math.exp(-(((u - o) / w) ** 2)) * Math.pow(1 - v, 1.4) * Math.min(1, v * 9)
        }
        const k = (j * 128 + i) * 4
        image.data[k] = 255
        image.data[k + 1] = 236
        image.data[k + 2] = 200
        image.data[k + 3] = Math.min(255, s * 190)
      }
    }
    x.putImageData(image, 0, 0)
  }
  return new CanvasTexture(c)
}
