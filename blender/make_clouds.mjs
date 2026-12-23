// Renders the cloud pictures in public/textures/clouds.jpg: four cumulus clouds, traced through a
// noise volume with real self-shadowing. Red = sunlight reaching the eye, green = cover, blue = sky light.
// Run: node blender/make_clouds.mjs out.ppm   then   ffmpeg -i out.ppm -q:v 3 public/textures/clouds.jpg
import fs from 'fs'
const W = 640, H = 384, GX = 160, GY = 96, GZ = 96
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const P = new Uint8Array(512); { const r = rnd(11); for (let i = 0; i < 512; i++) P[i] = i < 256 ? r() * 256 : P[i - 256] }
const fade = (t) => t * t * (3 - 2 * t)
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
  const u = fade(x - X), v = fade(y - Y), w = fade(z - Z)
  const h = (i, j, k) => P[P[P[(X + i) & 255] + ((Y + j) & 255) & 255] + ((Z + k) & 255) & 255] / 255
  const m = (a, b, t) => a + (b - a) * t
  return m(m(m(h(0,0,0),h(1,0,0),u),m(h(0,1,0),h(1,1,0),u),v),m(m(h(0,0,1),h(1,0,1),u),m(h(0,1,1),h(1,1,1),u),v),w)
}
const fbm = (x, y, z, n) => { let v = 0, a = 0.5, s = 0; for (let i = 0; i < n; i++) { v += a * noise(x, y, z); s += a; x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5; a *= 0.52 } return v / s }
const out = Buffer.alloc(W * 2 * H * 2 * 3)
const L = (() => { const v = [-0.5, 0.72, 0.48]; const l = Math.hypot(...v); return v.map((c) => c / l) })()
for (let n = 0; n < 4; n++) {
  const r = rnd(101 + n * 37)
  // Cauliflower heads on a common flat base; the tallest near the middle.
  const balls = Array.from({ length: 26 }, () => { const x = (r() + r() + r()) / 1.5 - 1; const k = 1 - Math.abs(x) * 0.72; const s = (0.13 + 0.17 * r()) * (0.5 + 0.6 * k); return [x * 1.12, -0.42 + s * 0.6 + r() * (n === 3 ? 0.3 : 0.72) * k * k, (r() - 0.5) * 0.7, s] })
  const g = new Float32Array(GX * GY * GZ)
  const at = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= GX || j >= GY || k >= GZ ? 0 : g[i + GX * (j + GY * k)])
  const shape = (x, y, z) => {
    let d = 9
    for (const b of balls) { const q = Math.hypot(x - b[0], (y - b[1]) * 1.05, z - b[2]) - b[3]; const h = Math.max(0.09 - Math.abs(d - q), 0) / 0.09; d = Math.min(d, q) - h * h * 0.0225 }
    return d
  }
  for (let k = 0; k < GZ; k++) for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const x = (i / GX - 0.5) * 3.333, y = (0.5 - j / GY) * 2, z = (k / GZ - 0.5) * 2
    const base = Math.min(1, Math.max(0, (y + 0.52) / 0.16))
    g[i + GX * (j + GY * k)] = -shape(x, y, z) + (fbm(x * 3.2 + n * 9, y * 3.2, z * 3.2, 4) - 0.5) * 0.44 - (1 - base) * 0.16
  }
  const tri = (F, x, y, z) => {
    const fx = (x / 3.333 + 0.5) * GX, fy = (0.5 - y / 2) * GY, fz = (z / 2 + 0.5) * GZ
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), u = fx - i, v = fy - j, w = fz - k
    const m = (a, b, t) => a + (b - a) * t
    return m(m(m(F(i,j,k),F(i+1,j,k),u),m(F(i,j+1,k),F(i+1,j+1,k),u),v),m(m(F(i,j,k+1),F(i+1,j,k+1),u),m(F(i,j+1,k+1),F(i+1,j+1,k+1),u),v),w)
  }
  const dens = (v) => Math.min(1, Math.max(0, v * 9))
  const sh = new Float32Array(g.length)
  for (let k = 0; k < GZ; k += 1) for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const id = i + GX * (j + GY * k); if (g[id] < -0.12) { sh[id] = 1; continue }
    let x = (i / GX - 0.5) * 3.333, y = (0.5 - j / GY) * 2, z = (k / GZ - 0.5) * 2, t = 0
    for (let s = 0; s < 18; s++) { const st = 0.022 + s * 0.004; x += L[0] * st; y += L[1] * st; z += L[2] * st; t += dens(at(Math.round((x / 3.333 + 0.5) * GX), Math.round((0.5 - y / 2) * GY), Math.round((z / 2 + 0.5) * GZ))) * st }
    // Beer's law plus the light scattered around inside.
    sh[id] = 0.72 * Math.exp(-t * 13) + 0.28 * Math.exp(-t * 2.6)
  }
  const shAt = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= GX || j >= GY || k >= GZ ? 1 : sh[i + GX * (j + GY * k)])
  const cx = n % 2, cy = n >> 1
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = (px / W - 0.5) * 3.333, y = (0.5 - py / H) * 2
    let T = 1, light = 0, sky = 0
    for (let s = 0; s < 80 && T > 0.01; s++) {
      const z = 0.95 - s * 0.0237 - noise(px * 0.9, py * 0.9, 3) * 0.02
      let d = tri(at, x, y, z)
      if (d < -0.05) continue
      d -= (fbm(x * 15 + 40, y * 15, z * 15, 3) - 0.42) * 0.13
      const a = 1 - Math.exp(-dens(d) * 0.0237 * 34)
      if (a <= 0) continue
      light += T * a * tri(shAt, x, y, z)
      sky += T * a * Math.min(1, Math.max(0, 0.45 + y * 0.7))
      T *= 1 - a
    }
    const cover = 1 - T, o = ((cy * H + py) * W * 2 + cx * W + px) * 3
    // Fade out before the picture's edge.
    const e = Math.min(1, Math.min(px, W - 1 - px, py, H - 1 - py) / 26)
    out[o] = cover > 0.004 ? 255 * light / cover : 235; out[o + 1] = 255 * cover * e * e * (3 - 2 * e); out[o + 2] = cover > 0.004 ? 255 * sky / cover : 128
  }
  console.log('cloud', n)
}
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6\n${W * 2} ${H * 2}\n255\n`), out]))
