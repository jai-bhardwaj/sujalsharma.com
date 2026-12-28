import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Shared pieces for the 3D world: the track, seeded randomness, materials and geometry helpers.

export const GAP = 160
export const LAST = 7
export const STRAIGHT = 22
// Distance between two rail joints
export const JOINT = 9
type Stretch = { swing: number; bends: number; rise: number; humps: number }
// One entry for each stretch between two stations. `bends` is how many times the track swings from
// side to side, `swing` how far, and `rise` how high the hills are. No hills means a viaduct.
const LINE: readonly Stretch[] = [
  { swing: 19, bends: 2, rise: 2, humps: 1 },
  { swing: -10.5, bends: 3, rise: 1.6, humps: 1 },
  { swing: 17, bends: 2, rise: 5, humps: 0 },
  { swing: -17, bends: 2, rise: 1.5, humps: 1 },
  { swing: 10.5, bends: 3, rise: 2, humps: 2 },
  { swing: -17, bends: 2, rise: 5, humps: 0 },
  { swing: -17, bends: 2, rise: 1.5, humps: 1 },
]
export const VIADUCTS: readonly (readonly [number, number])[] = [[2.32 * GAP, 2.68 * GAP], [5.32 * GAP, 5.68 * GAP]]
export const TUNNELS: readonly number[] = [3.5 * GAP, 6.5 * GAP]

const part = (s: number) => {
  const k = Math.floor(s / GAP)
  // The line stays dead straight for this far on each side of a station, so the platform always fits beside it.
  return { line: k < 0 || k >= LAST ? undefined : LINE[k], f: clamp((s - k * GAP - STRAIGHT) / (GAP - 2 * STRAIGHT)) }
}
// The line is level and straight at every station. In between it bends, climbs and drops.
export const trackZ = (s: number) => {
  const { line, f } = part(s)
  if (!line) return 0
  const a = Math.sin(Math.PI * f)
  return line.swing * Math.sin(line.bends * Math.PI * f) * a * a
}
export const trackY = (s: number) => {
  const { line, f } = part(s)
  if (!line) return 0
  const u = clamp((f - 0.17) / 0.66)
  if (!line.humps) return line.rise * ramp(0, 0.4, u) * (1 - ramp(0.6, 1, u))
  const w = Math.sin(Math.PI * line.humps * u)
  return line.rise * w * w
}
export const slope = (s: number) => trackZ(s + 0.5) - trackZ(s - 0.5)
export const grade = (s: number) => trackY(s + 0.5) - trackY(s - 0.5)
const bend = (s: number) => trackZ(s + 1) - 2 * trackZ(s) + trackZ(s - 1)
export const curve = bend
// The track leans into its bends, so the inner rail sits lower.
export const cant = (s: number) => clamp(bend(s) * 6, -0.2, 0.2)
export const back = (s: number, dist: number) => {
  let p = s
  for (let i = 0; i < 6; i++) p -= dist / 6 / Math.hypot(1, slope(p), grade(p))
  return p
}

let seed = 7
export const reseed = () => { seed = 7 }
export const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
export const between = (a: number, b: number) => a + (b - a) * rand()
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const ramp = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

// 1 where snow lies: the mountain country around Sourced
export const SNOWLINE = [4.3, 4.62, 5.34, 5.56].map((t) => t * GAP)
export const snowy = (x: number) => ramp(SNOWLINE[0], SNOWLINE[1], x) * (1 - ramp(SNOWLINE[2], SNOWLINE[3], x))
// 1 in Japan, around Lanternhex
export const japan = (x: number) => ramp(GAP * 5.52, GAP * 5.72, x) * (1 - ramp(GAP * 6.34, GAP * 6.46, x))

// The land asks for the same grid corners again and again, so the last value for each slot is kept.
const SLOTS = 1 << 15
const slotX = new Int32Array(SLOTS)
const slotY = new Int32Array(SLOTS)
const slotV = new Float64Array(SLOTS).fill(-1)
const hash = (x: number, y: number) => {
  const i = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & (SLOTS - 1)
  if (slotV[i] >= 0 && slotX[i] === x && slotY[i] === y) return slotV[i]
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  slotX[i] = x
  slotY[i] = y
  return (slotV[i] = n - Math.floor(n))
}
export function noise(x: number, y: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 5) * 0.17

// What the camera sees in this frame. Things that move by the dozen are left out while they are off the screen.
export const seen = new THREE.Frustum()

export type V3 = readonly [number, number, number]

const mats = new Map<string, THREE.MeshStandardMaterial>()
export const resetMats = () => { mats.clear(); pictures.length = 0 }
export const mat = (color: string, roughness = 0.8, metalness = 0) => {
  const key = `${color}${roughness}${metalness}`
  const found = mats.get(key)
  if (found) return found
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness })
  mats.set(key, m)
  return m
}

// Turns a point beside the track into a place in the world: `s` along the line, `o` to the side, `y` above the ground level.
export const beside = (s: number, o: number, y: number): V3 => {
  const n = Math.hypot(1, slope(s))
  return [s - (slope(s) / n) * o, y, trackZ(s) + o / n]
}

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(...at)
  o.rotation.set(...rot)
  return o
}
type Paint = string | THREE.Material
const paint = (p: Paint) => (typeof p === 'string' ? mat(p) : p)
export const box = (w: number, h: number, d: number, p: Paint, at: V3, rot?: V3) => mesh(new THREE.BoxGeometry(w, h, d), paint(p), at, rot)
export const cyl = (r1: number, r2: number, h: number, n: number, p: Paint, at: V3, rot?: V3) => mesh(new THREE.CylinderGeometry(r1, r2, h, n), paint(p), at, rot)
export const lathe = (points: readonly (readonly [number, number])[], p: Paint, at: V3, n = 24) =>
  mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n), paint(p), at)

// Static scenery becomes one mesh per material, which keeps phones happy.
export function bake(group: THREE.Object3D, shadows = true): THREE.Group {
  group.updateMatrixWorld(true)
  const inverse = group.matrixWorld.clone().invert()
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
    const source: THREE.BufferGeometry = o.geometry
    const g = source.index ? source.toNonIndexed() : source.clone()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
    parts.set(o.material, [...(parts.get(o.material) ?? []), g])
  })
  const out = new THREE.Group()
  for (const [material, list] of parts) {
    const m = new THREE.Mesh(mergeGeometries(list), material)
    m.castShadow = shadows
    m.receiveShadow = true
    out.add(m)
  }
  out.position.copy(group.position)
  out.rotation.copy(group.rotation)
  return out
}

// How finely the walls, coaches and pages are painted. A phone screen shows no more than half, and memory is what a phone runs out of.
let fine = 1
export const paintAt = (share: number) => { fine = share }
export const finely = () => fine
// Every painted canvas. Once the graphics card has its own copy, the original only takes up memory.
const pictures: THREE.CanvasTexture[] = []
export const dropPictures = (sent: (t: THREE.Texture) => boolean) => {
  for (const t of pictures.splice(0)) if (sent(t)) t.image.width = t.image.height = 0
}

// `byPixel` is for pictures worked out pixel by pixel. They stay in ordinary memory, because fetching them back from the graphics card holds the page up.
// `share` makes the picture smaller than it is drawn: 0.5 is half as wide and half as high.
export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true, share = 1, byPixel = false) {
  const el = document.createElement('canvas')
  el.width = Math.round(w * share)
  el.height = Math.round(h * share)
  const ctx = el.getContext('2d', { willReadFrequently: byPixel })
  if (ctx) { ctx.scale(share, share); draw(ctx) }
  const t = new THREE.CanvasTexture(el)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  pictures.push(t)
  return t
}
