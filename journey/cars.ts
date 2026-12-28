import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rand, seen, type V3 } from './kit'

// Road vehicles built from smooth sections: three kinds of car, the auto rickshaw and a motorbike with its rider.
// Every corner of a model carries its colour and a `look`: how much of the vehicle's own paint it takes, how rough it is, and how much it shines.

export type Kind = 'hatch' | 'sedan' | 'suv' | 'auto' | 'green' | 'bike'
type Look = readonly [string, number, number, number] // colour, paint, roughness, glow
const PAINT: Look = ['#ffffff', 1, 0.24, 0]
const GLASS: Look = ['#0d141b', 0, 0.06, 0]
const TYRE: Look = ['#101114', 0, 0.92, 0]
const DARK: Look = ['#17181b', 0, 0.7, 0]
const RIM: Look = ['#a9afb6', 0, 0.3, 0]
const CHROME: Look = ['#cfd4d8', 0, 0.15, 0]
const HEAD: Look = ['#f4f6ee', 0, 0.12, 0.35]
const TAIL: Look = ['#a3140f', 0, 0.2, 0.35]
const SKIN: Look = ['#8a5a3c', 0, 0.8, 0]

const dress = (g: THREE.BufferGeometry, [color, paint, rough, glow]: Look) => {
  const o = g.index ? g.toNonIndexed() : g
  const n = o.attributes.position.count
  const c = new THREE.Color(color)
  const [col, look] = [new Float32Array(n * 3), new Float32Array(n * 3)]
  for (let i = 0; i < n; i++) { c.toArray(col, i * 3); look.set([paint, rough, glow], i * 3) }
  o.setAttribute('color', new THREE.BufferAttribute(col, 3))
  o.setAttribute('look', new THREE.BufferAttribute(look, 3))
  o.deleteAttribute('uv')
  return o
}
// One slice across a body: where it is, its lowest and highest point, and its half width at the bottom and at the top
type Slice = readonly [x: number, low: number, high: number, wide: number, top: number]
const AROUND = 20
const loft = (slices: readonly Slice[], look: Look, square = 0.42) => {
  const pos: number[] = []
  const index: number[] = []
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** square
  slices.forEach(([x, low, high, wide, top]) => {
    for (let i = 0; i < AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2
      const up = bend(Math.sin(a))
      pos.push(x, (low + high) / 2 + (up * (high - low)) / 2, bend(Math.cos(a)) * (wide + (top - wide) * (up * 0.5 + 0.5)))
    }
  })
  for (let s = 0; s + 1 < slices.length; s++) for (let i = 0; i < AROUND; i++) {
    const [a, b] = [s * AROUND + i, s * AROUND + ((i + 1) % AROUND)]
    index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND)
  }
  for (const [s, flip] of [[0, true], [slices.length - 1, false]] as const) {
    const [x, low, high] = slices[s]
    const mid = pos.length / 3
    pos.push(x, (low + high) / 2, 0)
    for (let i = 0; i < AROUND; i++) {
      const [a, b] = [s * AROUND + i, s * AROUND + ((i + 1) % AROUND)]
      if (flip) index.push(mid, a, b)
      else index.push(mid, b, a)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return dress(g, look)
}
const UP = new THREE.Vector3(0, 1, 0)
const bar = (a: V3, b: V3, r: number, look: Look, flat = 1) => {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6).scale(1, 1, flat)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, q.clone().sub(p).normalize()))
  return dress(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), look)
}
const brick = (w: number, h: number, d: number, at: V3, look: Look, tilt = 0) => dress(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(...at), look)
const ball = (r: number, at: V3, look: Look, sx = 1, sy = 1, sz = 1) => dress(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(...at), look)
const wheel = (x: number, z: number, r: number, w: number, spokes = 5) => {
  const side = Math.sign(z) || 1
  const out = [dress(new THREE.CylinderGeometry(r, r, w, 22).rotateX(Math.PI / 2).translate(x, r, z), TYRE), dress(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.03, 18).rotateX(Math.PI / 2).translate(x, r, z + side * (w / 2 + 0.005)), DARK)]
  for (let i = 0; i < spokes; i++) out.push(dress(new THREE.BoxGeometry(r * 0.62, r * 0.2, 0.04).translate(r * 0.33, 0, 0).rotateZ((i / spokes) * Math.PI * 2).translate(x, r, z + side * (w / 2 + 0.02)), RIM))
  out.push(dress(new THREE.TorusGeometry(r * 0.65, r * 0.055, 5, 20).translate(x, r, z + side * (w / 2 + 0.02)), RIM))
  return out
}

type Car = { body: readonly Slice[]; cabin: readonly Slice[]; axles: readonly [number, number]; r: number; pillars: readonly (readonly [number, number])[]; roof: readonly [number, number] }
const CARS: Record<'hatch' | 'sedan' | 'suv', Car> = {
  hatch: {
    body: [[-1.88, 0.46, 0.76, 0.6, 0.56], [-1.83, 0.32, 0.92, 0.74, 0.68], [-1.6, 0.25, 0.97, 0.81, 0.74], [-0.6, 0.22, 0.96, 0.83, 0.77], [0.7, 0.22, 0.94, 0.83, 0.76], [1.15, 0.23, 0.9, 0.82, 0.73], [1.6, 0.27, 0.8, 0.78, 0.66], [1.82, 0.32, 0.68, 0.68, 0.56], [1.9, 0.4, 0.58, 0.55, 0.48]],
    cabin: [[-1.76, 0.86, 0.98, 0.72, 0.68], [-1.6, 0.86, 1.3, 0.74, 0.58], [-1.3, 0.86, 1.45, 0.75, 0.58], [-0.5, 0.86, 1.51, 0.76, 0.6], [0.1, 0.86, 1.49, 0.76, 0.59], [0.42, 0.86, 1.41, 0.75, 0.57], [1.12, 0.8, 0.9, 0.7, 0.62]],
    axles: [-1.16, 1.18], r: 0.31, pillars: [[-1.5, -1.38], [-0.42, -0.38], [0.98, 0.42]], roof: [-1.55, 0.4],
  },
  sedan: {
    body: [[-2.12, 0.46, 0.8, 0.6, 0.56], [-2.06, 0.33, 0.93, 0.74, 0.68], [-1.75, 0.25, 0.99, 0.81, 0.72], [-0.9, 0.22, 0.97, 0.84, 0.77], [0.7, 0.22, 0.93, 0.84, 0.77], [1.2, 0.23, 0.88, 0.82, 0.73], [1.75, 0.27, 0.77, 0.77, 0.65], [2, 0.33, 0.65, 0.67, 0.55], [2.07, 0.4, 0.56, 0.54, 0.48]],
    cabin: [[-1.62, 0.86, 0.98, 0.7, 0.64], [-1.05, 0.86, 1.38, 0.74, 0.56], [-0.72, 0.86, 1.44, 0.76, 0.58], [-0.1, 0.86, 1.46, 0.77, 0.59], [0.3, 0.86, 1.42, 0.76, 0.58], [0.5, 0.86, 1.35, 0.75, 0.56], [1.25, 0.78, 0.88, 0.7, 0.62]],
    axles: [-1.3, 1.3], r: 0.31, pillars: [[-1.42, -1], [-0.3, -0.26], [1.1, 0.48]], roof: [-1.02, 0.46],
  },
  suv: {
    body: [[-2, 0.5, 0.95, 0.68, 0.64], [-1.95, 0.4, 1.08, 0.82, 0.76], [-1.7, 0.33, 1.12, 0.87, 0.8], [-0.6, 0.3, 1.11, 0.89, 0.83], [0.8, 0.3, 1.09, 0.89, 0.82], [1.3, 0.31, 1.05, 0.88, 0.8], [1.75, 0.35, 0.98, 0.85, 0.74], [1.93, 0.4, 0.86, 0.76, 0.66], [2, 0.48, 0.74, 0.62, 0.56]],
    cabin: [[-1.92, 1, 1.12, 0.78, 0.74], [-1.78, 1, 1.6, 0.8, 0.66], [-1.5, 1, 1.7, 0.81, 0.67], [-0.5, 1, 1.74, 0.82, 0.68], [0.25, 1, 1.72, 0.82, 0.67], [0.52, 1, 1.64, 0.81, 0.65], [1.15, 0.95, 1.06, 0.76, 0.7]],
    axles: [-1.22, 1.24], r: 0.37, pillars: [[-1.72, -1.64], [-0.45, -0.42], [1, 0.52]], roof: [-1.72, 0.5],
  },
}
const heightOn = (cabin: readonly Slice[], x: number) => {
  for (let i = 0; i + 1 < cabin.length; i++) {
    const [a, b] = [cabin[i], cabin[i + 1]]
    if (x >= a[0] && x <= b[0]) { const k = (x - a[0]) / (b[0] - a[0]); return { y: a[2] + (b[2] - a[2]) * k, top: a[4] + (b[4] - a[4]) * k, wide: a[3] + (b[3] - a[3]) * k, low: a[1] } }
  }
  return { y: cabin[0][2], top: cabin[0][4], wide: cabin[0][3], low: cabin[0][1] }
}
function car(kind: 'hatch' | 'sedan' | 'suv') {
  const { body, cabin, axles, r, pillars, roof } = CARS[kind]
  const out = [loft(body, PAINT), loft(cabin, GLASS, 0.36)]
  // The painted roof sits like a lid on the glass, held by pillars.
  const lid: Slice[] = []
  for (let i = 0; i <= 8; i++) {
    const x = roof[0] + ((roof[1] - roof[0]) * i) / 8
    const h = heightOn(cabin, x)
    lid.push([x, h.y - (i % 8 ? 0.1 : 0.06), h.y + 0.022, h.top + 0.03, h.top - 0.03])
  }
  out.push(loft(lid, PAINT, 0.5))
  const belt = heightOn(body, 0).y
  for (const [lowX, highX] of pillars) for (const k of [-1, 1]) {
    const h = heightOn(cabin, highX)
    out.push(bar([lowX, belt - 0.04, k * (h.wide + 0.012)], [highX, h.y - 0.05, k * (h.top + 0.012)], 0.05, PAINT, 0.6))
  }
  const [rear, nose] = [body[0][0], body[body.length - 1][0]]
  for (const x of axles) for (const k of [-1, 1]) {
    const w = heightOn(body, x).wide
    out.push(dress(new THREE.CylinderGeometry(r + 0.075, r + 0.075, 0.04, 24).rotateX(Math.PI / 2).translate(x, r + 0.01, k * (w - 0.005)), DARK), ...wheel(x, k * (w - 0.07), r, 0.2))
  }
  for (const k of [-1, 1]) {
    out.push(ball(0.15, [nose - 0.17, heightOn(body, nose - 0.17).y - 0.13, k * 0.55], HEAD, 1.05, 0.55, 1), ball(0.13, [rear + 0.09, belt - 0.16, k * 0.62], TAIL, 0.6, 1.1, 0.95))
    // Door seams, handles, sill and mirrors
    const w = heightOn(body, 0).wide
    for (const x of [pillars[1][0], pillars[2][0] - 0.12, pillars[0][0] + 0.28]) out.push(brick(0.018, belt - 0.42, 0.02, [x, (belt + 0.36) / 2, k * (w - 0.004)], DARK))
    for (const x of [pillars[1][0] - 0.2, pillars[1][0] + 0.95]) out.push(brick(0.17, 0.035, 0.03, [x - 0.1, belt - 0.2, k * (w + 0.002)], CHROME))
    out.push(brick(axles[1] - axles[0] - r * 2.6, 0.09, 0.05, [(axles[0] + axles[1]) / 2, body[3][1] + 0.05, k * (w - 0.02)], DARK), ball(0.1, [pillars[2][0] - 0.22, belt + 0.1, k * (w + 0.06)], PAINT, 0.7, 0.75, 1.1))
  }
  const low = body[body.length - 1][1]
  out.push(brick(0.05, 0.13, 0.86, [nose - 0.02, low + 0.02, 0], DARK), brick(0.05, 0.05, 0.7, [nose + 0.005, low + 0.17, 0], CHROME), brick(0.03, 0.1, 0.42, [nose + 0.03, low + 0.0, 0], ['#f3f3ee', 0, 0.6, 0]), brick(0.04, 0.12, 0.46, [rear - 0.005, belt - 0.3, 0], ['#f3f3ee', 0, 0.6, 0]), brick(0.08, 0.12, 1.2, [rear + 0.03, 0.4, 0], DARK))
  if (kind === 'suv') for (const k of [-1, 1]) out.push(bar([-1.4, 1.79, k * 0.56], [0.1, 1.79, k * 0.56], 0.025, CHROME))
  return mergeGeometries(out)
}

const person = (x: number, y: number, z: number, shirt: string, helmet = false) => {
  const cloth: Look = [shirt, 0, 0.9, 0]
  const out = [loft([[x - 0.15, y, y + 0.52, 0.19, 0.24], [x, y - 0.02, y + 0.58, 0.21, 0.26], [x + 0.13, y, y + 0.5, 0.18, 0.22]], cloth, 0.7), ball(0.125, [x + 0.03, y + 0.73, z], SKIN, 1, 1.15, 0.95), ball(0.135, [x + 0.005, y + 0.78, z], helmet ? ['#c4262a', 0, 0.2, 0] : ['#17130f', 0, 0.9, 0], helmet ? 1.18 : 1, helmet ? 1.15 : 0.95, helmet ? 1.1 : 1)]
  out[0].translate(0, 0, z)
  for (const k of [-1, 1]) out.push(bar([x, y + 0.46, z + k * 0.25], [x + 0.2, y + 0.22, z + k * 0.29], 0.055, cloth), bar([x + 0.2, y + 0.22, z + k * 0.29], [x + 0.46, y + 0.3, z + k * 0.24], 0.042, SKIN))
  return out
}

// The three-wheeler: a round nose with one headlight, a tall windscreen, open sides and a cloth hood
function rickshaw(hood: Look, trim: Look) {
  const out = [
    loft([[-1.28, 0.42, 0.95, 0.56, 0.54], [-1.22, 0.32, 1.06, 0.64, 0.62], [-0.95, 0.28, 1.08, 0.67, 0.64], [-0.62, 0.28, 1.02, 0.67, 0.64], [-0.5, 0.28, 0.62, 0.67, 0.66]], PAINT, 0.4),
    loft([[-0.62, 0.26, 0.42, 0.66, 0.66], [0.55, 0.26, 0.42, 0.6, 0.6], [0.8, 0.28, 0.46, 0.5, 0.5]], trim, 0.35),
    loft([[0.62, 0.4, 1.06, 0.58, 0.55], [0.74, 0.34, 1.08, 0.58, 0.54], [0.95, 0.36, 1.04, 0.5, 0.46], [1.12, 0.42, 0.94, 0.38, 0.33], [1.2, 0.5, 0.82, 0.24, 0.2]], PAINT, 0.6),
    // The hood, with a rounded back and a small window in it
    loft([[-1.24, 1.02, 1.5, 0.6, 0.5], [-1.16, 1.02, 1.74, 0.63, 0.54], [-0.92, 1.02, 1.83, 0.65, 0.57], [-0.74, 1.04, 1.84, 0.65, 0.57]], hood, 0.4),
    loft([[-0.76, 1.68, 1.84, 0.63, 0.57], [0.1, 1.7, 1.86, 0.62, 0.56], [0.62, 1.66, 1.8, 0.58, 0.52], [0.76, 1.66, 1.73, 0.54, 0.5]], hood, 0.45),
    brick(0.03, 0.3, 0.6, [-1.245, 1.32, 0], GLASS),
    brick(0.03, 0.62, 1.04, [0.79, 1.37, 0], GLASS, 0.22),
    brick(0.5, 0.14, 1.16, [-0.42, 0.72, 0], ['#3a1d1a', 0, 0.8, 0]), brick(0.14, 0.62, 1.16, [-0.7, 1.02, 0], ['#3a1d1a', 0, 0.8, 0], 0.12), brick(0.3, 0.12, 0.62, [0.18, 0.74, 0], ['#241312', 0, 0.8, 0]), brick(0.24, 0.34, 0.5, [0.18, 0.55, 0], trim),
    ball(0.12, [1.17, 0.78, 0], HEAD, 0.6, 1, 1), dress(new THREE.TorusGeometry(0.12, 0.02, 6, 16).rotateY(Math.PI / 2).translate(1.2, 0.78, 0), CHROME),
    loft([[0.72, 0.24, 0.5, 0.13, 0.1], [0.95, 0.36, 0.57, 0.14, 0.1], [1.2, 0.3, 0.5, 0.13, 0.1], [1.28, 0.24, 0.34, 0.1, 0.08]], trim, 0.7),
    ...wheel(0.98, 0.001, 0.235, 0.12), ...person(0.12, 0.78, 0, '#8d7a4e'),
    bar([0.55, 1.12, -0.3], [0.55, 1.12, 0.3], 0.025, DARK), bar([0.55, 1.12, 0], [0.86, 0.6, 0], 0.03, DARK),
    brick(0.03, 0.1, 0.34, [-1.29, 0.72, 0], ['#e9c92e', 0, 0.6, 0]), brick(0.03, 0.08, 1.24, [-1.29, 0.5, 0], DARK),
  ]
  for (const k of [-1, 1]) {
    out.push(...wheel(-0.86, k * 0.6, 0.235, 0.13), dress(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 20).rotateX(Math.PI / 2).translate(-0.86, 0.26, k * 0.645), DARK))
    out.push(bar([0.86, 1.06, k * 0.54], [0.72, 1.7, k * 0.52], 0.03, DARK), bar([-0.05, 0.42, k * 0.62], [-0.05, 1.72, k * 0.6], 0.022, CHROME), bar([-0.62, 1, k * 0.65], [0, 1, k * 0.62], 0.02, CHROME))
    out.push(ball(0.07, [-1.28, 0.86, k * 0.5], TAIL, 0.5, 1.2, 1), ball(0.035, [1.03, 0.9, k * 0.4], ['#ff9a1f', 0, 0.3, 0.3]), bar([0.8, 1.22, k * 0.54], [0.9, 1.28, k * 0.72], 0.012, DARK), brick(0.03, 0.15, 0.1, [0.9, 1.3, k * 0.74], DARK))
  }
  return mergeGeometries(out)
}

function motorbike() {
  const out = [
    loft([[-0.12, 0.7, 0.86, 0.08, 0.1], [0.1, 0.66, 0.94, 0.13, 0.12], [0.34, 0.68, 0.92, 0.11, 0.09], [0.42, 0.74, 0.86, 0.06, 0.05]], PAINT, 0.8),
    loft([[-0.78, 0.76, 0.86, 0.07, 0.06], [-0.5, 0.72, 0.84, 0.12, 0.12], [-0.08, 0.7, 0.82, 0.1, 0.1]], DARK, 0.7),
    loft([[-0.76, 0.6, 0.76, 0.05, 0.05], [-0.4, 0.5, 0.74, 0.1, 0.09], [-0.1, 0.52, 0.72, 0.09, 0.08]], PAINT, 0.8),
    loft([[-0.12, 0.28, 0.6, 0.12, 0.1], [0.12, 0.26, 0.62, 0.14, 0.1], [0.28, 0.34, 0.6, 0.1, 0.08]], ['#54585e', 0, 0.45, 0], 0.7),
    bar([0.42, 0.98, 0], [0.68, 0.3, 0], 0.035, CHROME), bar([0.36, 1.02, -0.32], [0.36, 1.02, 0.32], 0.02, DARK), ball(0.1, [0.52, 0.88, 0], HEAD, 0.7, 1, 1), ball(0.05, [-0.8, 0.72, 0], TAIL),
    bar([-0.75, 0.3, 0.14], [0.1, 0.32, 0.14], 0.045, CHROME), bar([-0.62, 0.3, 0], [0.1, 0.4, 0], 0.03, DARK), brick(0.02, 0.1, 0.2, [-0.86, 0.6, 0], ['#f3f3ee', 0, 0.6, 0]),
    ...person(-0.22, 0.84, 0, '#4a6f96', true),
  ]
  for (const x of [-0.62, 0.68]) {
    out.push(dress(new THREE.TorusGeometry(0.255, 0.05, 8, 24).translate(x, 0.3, 0), TYRE), dress(new THREE.TorusGeometry(0.2, 0.014, 5, 20).translate(x, 0.3, 0), CHROME), dress(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10).rotateX(Math.PI / 2).translate(x, 0.3, 0), CHROME))
    for (let i = 0; i < 5; i++) out.push(dress(new THREE.BoxGeometry(0.4, 0.014, 0.014).rotateZ((i * Math.PI) / 5).translate(x, 0.3, 0), CHROME))
  }
  for (const k of [-1, 1]) out.push(bar([-0.2, 0.84, k * 0.11], [0.16, 0.74, k * 0.17], 0.075, ['#23272f', 0, 0.9, 0]), bar([0.16, 0.74, k * 0.17], [0.02, 0.36, k * 0.16], 0.06, ['#23272f', 0, 0.9, 0]), brick(0.22, 0.07, 0.08, [0.07, 0.32, k * 0.17], DARK))
  return mergeGeometries(out)
}

const MODELS: Record<Kind, () => THREE.BufferGeometry> = {
  hatch: () => car('hatch'), sedan: () => car('sedan'), suv: () => car('suv'),
  auto: () => rickshaw(['#15161a', 0, 0.75, 0], ['#15161a', 0, 0.6, 0]),
  green: () => rickshaw(['#e6b31c', 0, 0.75, 0], ['#17392a', 0, 0.6, 0]),
  bike: motorbike,
}
const COATS: Record<Kind, readonly string[]> = {
  hatch: ['#e9e9e6', '#a02a24', '#aeb3b8', '#2f4d78', '#e4e2da'],
  sedan: ['#f1f0ec', '#23262c', '#8d9299', '#e9e8e3', '#5b2024'],
  suv: ['#ecebe7', '#2a2d31', '#5d646b', '#39443c'],
  auto: ['#eab31a', '#e6ad18', '#f0bc26'], green: ['#1f6a3c', '#23713f', '#1b6236'], bike: ['#16181c', '#8f1f1d', '#1f3f74', '#16181c'],
}
// Paint, glass, rubber and lamps in one material, so a whole street of cars is drawn in a few calls
const finish = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0.1, envMapIntensity: 1.25 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 look; varying vec3 vLook;\n${s.vertexShader}`.replace('#include <color_vertex>', `
      vLook = look;
      vColor = vec4(color, 1.);
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix(vec3(1.), instanceColor.rgb, look.x);
      #endif`)
    s.fragmentShader = `varying vec3 vLook;\n${s.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vLook.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vLook.z * 1.4;')
  }
  return m
}
const haze = () => {
  const el = document.createElement('canvas')
  el.width = el.height = 64
  const c = el.getContext('2d')
  if (c) {
    const g = c.createRadialGradient(32, 32, 6, 32, 32, 32)
    g.addColorStop(0, 'rgba(0,0,0,.72)')
    g.addColorStop(0.55, 'rgba(0,0,0,.5)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  }
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(el), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}

export type Lane = { off: number; speed: number; kinds: readonly Kind[]; at: (u: number, off: number) => readonly [number, number, number]; long: number; y: number }
// Everything in one lane keeps the same pace and its own place in the queue, so nothing ever drives through anything else.
export function traffic(scene: THREE.Scene, lanes: readonly Lane[]) {
  const all = lanes.flatMap((l) => l.kinds.map((kind, i) => ({ l, kind, at: (i + rand() * 0.3) / l.kinds.length })))
  const paint = finish()
  const d = new THREE.Object3D()
  const ball = new THREE.Sphere(new THREE.Vector3(), 3.4)
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haze(), all.length)
  shadow.frustumCulled = false
  const fleets = (Object.keys(MODELS) as Kind[]).flatMap((kind) => {
    const mine = all.filter((v) => v.kind === kind)
    if (!mine.length) return []
    const m = new THREE.InstancedMesh(MODELS[kind](), paint, mine.length)
    m.frustumCulled = false
    m.receiveShadow = true
    const coats = mine.map((_, i) => new THREE.Color(COATS[kind][(i * 3 + mine.length) % COATS[kind].length]))
    coats.forEach((c, i) => m.setColorAt(i, c))
    m.instanceColor?.setUsage(THREE.DynamicDrawUsage)
    scene.add(m)
    return [{ m, mine, coats, size: kind === 'bike' ? [2, 0.7] : kind === 'auto' || kind === 'green' ? [3, 1.75] : [4.7, 2.3] }]
  })
  scene.add(shadow)
  return (time: number, on: boolean) => {
    shadow.visible = on
    let marks = 0
    for (const { m, mine, coats, size } of fleets) {
      m.visible = on
      if (!on) continue
      let count = 0
      mine.forEach(({ l, at }, i) => {
        const [x, z, a] = l.at(at + (time * l.speed) / l.long, l.off)
        ball.center.set(x, l.y + 0.8, z)
        if (!seen.intersectsSphere(ball)) return
        d.position.set(x, l.y, z)
        d.rotation.y = l.speed < 0 ? a + Math.PI : a
        d.scale.setScalar(1)
        d.updateMatrix()
        m.setMatrixAt(count, d.matrix)
        m.setColorAt(count++, coats[i])
        d.position.y += 0.035
        d.scale.set(size[0], 1, size[1])
        d.updateMatrix()
        shadow.setMatrixAt(marks++, d.matrix)
      })
      m.count = count
      m.visible = count > 0
      if (!count) continue
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    shadow.count = marks
    shadow.visible = marks > 0
    if (marks) shadow.instanceMatrix.needsUpdate = true
  }
}
