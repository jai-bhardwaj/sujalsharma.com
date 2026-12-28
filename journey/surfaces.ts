import * as THREE from 'three'
import { canvasTexture, clamp } from './kit'

// Every surface in the scene is drawn here, once, when the page opens: ground, stone, metal, leaves and steam.

const hash = (x: number, y: number, k: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
// Noise that repeats without a seam, for a whole picture at once: `size` pixels square with `n` cells across.
// The corners of the cells and the weights between them are worked out once instead of for every pixel.
const sheet = (size: number, n: number, k: number) => {
  const out = new Float64Array(size * size)
  const cells = new Float64Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cells[j * n + i] = hash(i, j, k)
  const cell = new Int32Array(size)
  const ease = new Float64Array(size)
  for (let x = 0; x < size; x++) {
    const at = (x / size) * n
    cell[x] = Math.floor(at)
    const a = at - cell[x]
    ease[x] = a * a * (3 - 2 * a)
  }
  for (let y = 0, o = 0; y < size; y++) {
    const [low, high, q] = [cell[y] * n, ((cell[y] + 1) % n) * n, ease[y]]
    for (let x = 0; x < size; x++, o++) {
      const i = cell[x]
      const i1 = i + 1 === n ? 0 : i + 1
      const p = ease[x]
      out[o] = (cells[low + i] * (1 - p) + cells[low + i1] * p) * (1 - q) + (cells[high + i] * (1 - p) + cells[high + i1] * p) * q
    }
  }
  return out
}
const sheets = (size: number, n: number, k: number, count: number) => {
  const out = new Float64Array(size * size)
  let [amp, total] = [1, 0]
  for (let i = 0; i < count; i++) {
    const one = sheet(size, n << i, k + i)
    for (let o = 0; o < out.length; o++) out[o] += one[o] * amp
    total += amp
    amp *= 0.55
  }
  for (let o = 0; o < out.length; o++) out[o] /= total
  return out
}
// The same noise at a single point. `u` and `v` run from 0 to 1.
const tiled = (u: number, v: number, n: number, k: number) => {
  const [x, y] = [u * n, v * n]
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - i, y - j]
  const [p, q] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)]
  const [i1, j1] = [(i + 1) % n, (j + 1) % n]
  const top = hash(i % n, j % n, k) * (1 - p) + hash(i1, j % n, k) * p
  return top * (1 - q) + (hash(i % n, j1, k) * (1 - p) + hash(i1, j1, k) * p) * q
}
const layers = (u: number, v: number, n: number, k: number, count: number) => {
  let [sum, amp, total] = [0, 1, 0]
  for (let i = 0; i < count; i++) {
    sum += tiled(u, v, n << i, k + i) * amp
    total += amp
    amp *= 0.55
  }
  return sum / total
}

const pixels = (size: number, at: (o: number) => readonly [number, number, number]) => {
  const dots = new Uint8ClampedArray(size * size * 4)
  const t = canvasTexture(size, size, (c) => {
    const img = c.createImageData(size, size)
    for (let o = 0, i = 0; o < size * size; o++, i += 4) {
      const [r, g, b] = at(o)
      img.data[i] = r * 255
      img.data[i + 1] = g * 255
      img.data[i + 2] = b * 255
      img.data[i + 3] = 255
    }
    c.putImageData(img, 0, 0)
    dots.set(img.data)
  }, false, 1, true)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return { t, dots }
}

// The slope of the ground picture, worked out once: turf in the first two numbers, rock in the other two
const slopes = (from: Uint8ClampedArray) => {
  const n = Math.sqrt(from.length / 4)
  const out = new Uint8Array(n * n * 4)
  const at = (x: number, y: number, k: number) => from[(((y + n) % n) * n + ((x + n) % n)) * 4 + k]
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) for (const k of [0, 1]) {
    out[i + k * 2] = clamp(128 + (at(x + 1, y, k) - at(x - 1, y, k)) * 1.1, 0, 255)
    out[i + k * 2 + 1] = clamp(128 - (at(x, y + 1, k) - at(x, y - 1, k)) * 1.1, 0, 255)
  }
  const d = new THREE.DataTexture(out, n, n)
  // Canvas pictures are stored top row first, so this one is turned over to match.
  const row = n * 4
  for (let y = 0; y < n / 2; y++) { const a = out.slice(y * row, (y + 1) * row); out.copyWithin(y * row, (n - 1 - y) * row, (n - y) * row); out.set(a, (n - 1 - y) * row) }
  d.wrapS = d.wrapT = THREE.RepeatWrapping
  d.magFilter = THREE.LinearFilter
  d.minFilter = THREE.LinearMipmapLinearFilter
  d.generateMipmaps = true
  d.anisotropy = 4
  d.needsUpdate = true
  return d
}

let kept: ReturnType<typeof make> | null = null
const make = () => { const { ground, ...set } = draw(); return { ...set, ground: ground.t, relief: slopes(ground.dots) } }
const draw = () => ({
  // Red: turf. Green: cracked rock. Blue: wide, soft patches.
  ground: (() => {
    const [wide, small, turf, rock, soft] = [sheet(512, 7, 31), sheet(512, 17, 32), sheets(512, 48, 3, 3), sheets(512, 40, 11, 2), sheets(512, 6, 21, 4)]
    return pixels(512, (o) => {
      const fold = Math.abs(wide[o] * 2 - 1) * 0.6 + Math.abs(small[o] * 2 - 1) * 0.4
      return [clamp(turf[o] * 1.5 - 0.25), clamp(Math.pow(fold, 0.6) * 0.75 + rock[o] * 0.45 - 0.1), soft[o]]
    })
  })(),
  // Soot and wear on metal: smooth where it has been wiped, dull where it has not
  grime: (() => {
    const [soot, streak] = [sheets(256, 6, 41, 5), sheet(256, 64, 44)]
    return pixels(256, (o) => [1, 0.5 + 0.5 * clamp(clamp(soot[o] * 1.7 - 0.35) + streak[o] * 0.12), 1]).t
  })(),
  // Dressed grey stone in courses
  stone: canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#5c574f'
    c.fillRect(0, 0, 1024, 1024)
    const rows = 12
    const h = 1024 / rows
    for (let j = 0; j < rows; j++) {
      let x = -hash(j, 1, 5) * 90
      const first = x
      for (let i = 0; x < 1024 + first; i++) {
        let w = 90 + hash(i, j, 6) * 105
        if (x + w > 1024 + first - 70) w = 1024 + first - x
        const v = 118 + hash(i, j, 7) * 62
        const warm = hash(i, j, 8) * 16
        for (const o of [0, 1024]) {
          c.fillStyle = `rgb(${v + warm} ${v + warm * 0.55} ${v - 8})`
          c.beginPath()
          c.roundRect(x + o + 2.5, j * h + 2.5, w - 5, h - 5, 7)
          c.fill()
          c.fillStyle = 'rgb(255 255 255 / .1)'
          c.fillRect(x + o + 7, j * h + 4, w - 14, 4)
          c.fillStyle = 'rgb(0 0 0 / .16)'
          c.fillRect(x + o + 7, j * h + h - 9, w - 14, 5)
        }
        x += w
      }
    }
    const img = c.getImageData(0, 0, 1024, 1024)
    const [grain, light, damp] = [sheets(1024, 32, 51, 3), sheet(1024, 4, 55), sheet(1024, 9, 57)]
    for (let o = 0, i = 0; o < 1024 * 1024; o++, i += 4) {
      const k = 0.62 + grain[o] * 0.42 + (light[o] - 0.5) * 0.36
      const moss = clamp(damp[o] * 2.4 - 1.65) * 0.5
      img.data[i] *= k * (1 - moss * 0.35)
      img.data[i + 1] *= k * (1 + moss * 0.05)
      img.data[i + 2] *= k * (1 - moss * 0.45)
    }
    c.putImageData(img, 0, 0)
  }, true, 1, true),
  // Leaves on the left, a fir branch on the right, and a plain corner for bark
  leaves: canvasTexture(1024, 512, (c) => {
    const leaf = (x: number, y: number, r: number, a: number, v: number) => {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      c.fillStyle = `rgb(${v} ${Math.min(255, v + 8)} ${v * 0.78})`
      c.beginPath()
      c.moveTo(-r, 0)
      c.quadraticCurveTo(0, -r * 0.72, r, 0)
      c.quadraticCurveTo(0, r * 0.72, -r, 0)
      c.fill()
      c.restore()
    }
    for (let i = 0; i < 620; i++) {
      const a = hash(i, 1, 9) * 6.283
      const edge = 0.74 + 0.26 * Math.sin(a * 5 + 1) * Math.sin(a * 3)
      const r = Math.sqrt(hash(i, 2, 9)) * 222 * edge
      leaf(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 13 + hash(i, 3, 9) * 12, hash(i, 4, 9) * 6.3, 120 + (i / 620) * 100 + hash(i, 5, 9) * 34)
    }
    const needles = (x0: number, y0: number, x1: number, y1: number, long: number, seed: number) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.6)
      const way = Math.atan2(y1 - y0, x1 - x0)
      c.lineWidth = 2.6
      for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
        const u = i / n
        const v = 105 + hash(i, seed, k + 3) * 110
        const l = long * (1 - u * 0.45) * (0.7 + hash(i, seed, k + 7) * 0.5)
        const a = way + k * (0.75 + hash(i, seed, 4) * 0.35)
        c.strokeStyle = `rgb(${v * 0.9} ${v} ${v * 0.86})`
        c.beginPath()
        c.moveTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)
        c.lineTo(x0 + (x1 - x0) * u + Math.cos(a) * l, y0 + (y1 - y0) * u + Math.sin(a) * l)
        c.stroke()
      }
    }
    for (let i = 0; i < 11; i++) for (const k of [-1, 1]) {
      const u = 0.08 + i / 12.5
      const l = 215 * Math.sin(Math.PI * (0.22 + u * 0.74)) + 10
      needles(530 + u * 440, 256, 530 + u * 440 + l * 0.8, 256 + k * l * 0.92, 17, i * 2 + (k > 0 ? 1 : 0))
    }
    needles(520, 256, 1012, 256, 22, 99)
    c.fillStyle = '#dcdcdc'
    c.fillRect(0, 0, 44, 44)
  }),
  // Four soft puffs of steam. Red is how much light falls on that part of the puff.
  steam: canvasTexture(512, 512, (c) => {
    const n = 256
    const img = c.createImageData(512, 512)
    for (let q = 0; q < 4; q++) {
      // Thickness of the whole puff first, with a margin, because the light on it compares neighbours.
      const [mx, my, w] = [7, 11, n + 14]
      const puff = new Float64Array(w * (n + 2 * my))
      for (let y = -my, o = 0; y < n + my; y++) for (let x = -mx; x < n + mx; x++, o++) {
        const [u, v] = [x / n, y / n]
        const [dx, dy] = [u * 2 - 1, v * 2 - 1]
        const curl = layers(clamp(u, 0, 0.999), clamp(v, 0, 0.999), 5, 71 + q * 9, 5)
        puff[o] = clamp((1 - Math.hypot(dx, dy) * 1.12 + (curl - 0.5) * 1.15) * 1.7)
      }
      const thick = (x: number, y: number) => puff[(y + my) * w + x + mx]
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const rim = clamp((1 - Math.hypot((x / n) * 2 - 1, (y / n) * 2 - 1)) * 5)
        const a = thick(x, y)
        const lit = clamp(0.58 + (thick(x + 7, y + 11) - thick(x - 7, y - 11)) * 0.8 - (y / n - 0.5) * 0.35)
        const i = ((y + (q >> 1) * n) * 512 + x + (q & 1) * n) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = lit * 255
        img.data[i + 3] = a * a * (3 - 2 * a) * rim * 255
      }
    }
    c.putImageData(img, 0, 0)
  }, false, 1, true),
})
export const surfaces = () => (kept ??= make())
export const dropSurfaces = () => { kept = null }

// Stone that keeps its size on any wall: the picture is laid by position, and it also gives the relief.
export const masonry = (tone = '#fff') => {
  const { stone } = surfaces()
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping
  return new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 2.2, roughness: 0.95, color: tone })
}

// Lays a texture flat on every side of a box-like shape, `size` units to one repeat.
export function lay(g: THREE.BufferGeometry, size: number) {
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv]
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]
    uv.setXY(i, (x > y && x > z ? p.getZ(i) : p.getX(i)) / size, (y > x && y > z ? p.getZ(i) : p.getY(i)) / size)
  }
  return g
}
