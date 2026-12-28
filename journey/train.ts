import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { JOINT, back, bake, box, cant, canvasTexture, finely, clamp, curve, cyl, grade, lathe, mat, mesh, slope, trackY, trackZ, TUNNELS, type V3 } from './kit'
import { surfaces } from './surfaces'

// A black mixed-traffic steam engine, its tender and four maroon coaches, in the style of the engines
// that still run in the Scottish Highlands. Sizes follow a real 4-6-0: 0.8 units to a metre.

const RAIL = 0.46
const LEN = 10.4
const FLOOR = 0.98
const TOP = 3.52
const LYING: V3 = [0, 0, Math.PI / 2]
const ACROSS: V3 = [Math.PI / 2, 0, 0]

// Where the lines, windows and doors sit along a coach, from one end (0) to the other (1)
const PANES = [0.115, 0.205, 0.295, 0.385, 0.545, 0.635, 0.725, 0.815]
const DOORS = [0.028, 0.476, 0.932]

function shell() {
  const s = new THREE.Shape()
  s.moveTo(-0.9, FLOOR).lineTo(0.9, FLOOR).bezierCurveTo(1.02, FLOOR + 0.3, 1.05, 1.6, 1.05, 2).lineTo(1.02, 2.72)
  s.bezierCurveTo(0.98, 3.25, 0.6, TOP, 0, TOP).bezierCurveTo(-0.6, TOP, -0.98, 3.25, -1.02, 2.72).lineTo(-1.05, 2).bezierCurveTo(-1.05, 1.6, -1.02, FLOOR + 0.3, -0.9, FLOOR)
  const g = new THREE.ExtrudeGeometry(s, { depth: LEN, steps: 1, bevelEnabled: false, curveSegments: 14 })
  g.rotateY(Math.PI / 2).translate(-LEN / 2, 0, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (p.getX(i) + LEN / 2) / LEN, (p.getY(i) - FLOOR) / (TOP - FLOOR))
  return toCreasedNormals(g, 0.7)
}

// Paint for the coach sides: colour, shine (smooth glass, duller paint, matt roof) or the light inside at night
function livery(kind: 'paint' | 'shine' | 'glow') {
  const [W, H] = [3072, 768]
  const pick = (paint: string, shine: number, glow = '#000') => (kind === 'paint' ? paint : kind === 'shine' ? `rgb(0 ${Math.round(shine * 255)} 0)` : glow)
  return canvasTexture(W, H, (c) => {
    const y = (v: number) => H - v * H
    const band = (low: number, high: number, color: string) => { c.fillStyle = color; c.fillRect(0, y(high), W, (high - low) * H) }
    const pane = (x: number, w: number, low: number, high: number, color: string, round = 14) => {
      c.fillStyle = color
      c.beginPath()
      c.roundRect(W * x, y(high), W * w, y(low) - y(high), round)
      c.fill()
    }
    band(0, 1, pick('#5c1418', 0.36))
    if (kind !== 'glow') {
      // Roof: dull grey, ribbed and darkened by smoke
      band(0.765, 1, pick('#4a4b4e', 0.9))
      for (let i = 0; i < 24; i++) { c.fillStyle = pick('rgb(0 0 0 / .3)', 0.95); c.fillRect((W / 24) * i, y(1), 3, H * 0.235) }
      // Lines: straw, with black beside it
      for (const v of [0.345, 0.752]) { band(v - 0.004, v + 0.02, pick('#1a0d0c', 0.4)); band(v, v + 0.012, pick('#c9a250', 0.34)) }
      // Road dirt, heavier towards the bottom
      if (kind === 'paint') {
        const mud = c.createLinearGradient(0, y(0.2), 0, y(0))
        mud.addColorStop(0, 'rgb(60 46 36 / 0)')
        mud.addColorStop(1, 'rgb(60 46 36 / .75)')
        c.fillStyle = mud
        c.fillRect(0, y(0.2), W, H * 0.2)
        for (let i = 0; i < 150; i++) {
          c.fillStyle = `rgb(20 12 10 / ${0.03 + ((i * 37) % 10) / 160})`
          c.fillRect((i * 7919) % W, y(0.75), 3 + (i % 5) * 2, H * (0.1 + ((i * 53) % 60) / 100))
        }
      }
    }
    PANES.forEach((x, i) => {
      const lit = i % 5 === 3 ? '#7d5c33' : '#ffd089'
      if (kind !== 'glow') pane(x - 0.0045, 0.079, 0.385, 0.735, pick('#2a0c0d', 0.3), 18)
      if (kind !== 'glow') pane(x - 0.002, 0.074, 0.395, 0.728, pick('#a9a9a4', 0.25), 16)
      pane(x, 0.07, 0.405, 0.718, pick('#171c20', 0.04, lit), 12)
      if (kind === 'paint') {
        // Seat backs and curtains, just visible through the glass
        pane(x + 0.004, 0.012, 0.42, 0.7, '#3b2a24', 4)
        pane(x + 0.054, 0.012, 0.42, 0.7, '#3b2a24', 4)
        pane(x + 0.018, 0.034, 0.41, 0.52, '#28282a', 8)
      } else if (kind === 'glow') { pane(x + 0.004, 0.012, 0.42, 0.7, '#8a4a28', 4); pane(x + 0.054, 0.012, 0.42, 0.7, '#8a4a28', 4) }
      // The sliding vents at the top of each window
      if (kind !== 'glow') { c.fillStyle = pick('#a9a9a4', 0.25); c.fillRect(W * x, y(0.635), W * 0.07, 5); c.fillRect(W * (x + 0.035) - 2, y(0.718), 4, H * 0.083) }
    })
    for (const x of DOORS) {
      if (kind !== 'glow') {
        c.strokeStyle = pick('#1c0708', 0.7)
        c.lineWidth = 4
        c.strokeRect(W * x, y(0.742), W * 0.042, H * 0.7)
        pane(x + 0.006, 0.03, 0.43, 0.715, pick('#a9a9a4', 0.25), 12)
        pane(x + 0.034, 0.005, 0.33, 0.35, pick('#d0a85a', 0.2), 4)
      }
      pane(x + 0.008, 0.026, 0.442, 0.703, pick('#171c20', 0.04, '#e8b26c'), 9)
    }
  }, kind !== 'shine', finely())
}

const plate = () => canvasTexture(1024, 176, (c) => {
  c.fillStyle = '#c89a45'
  c.fillRect(0, 0, 1024, 176)
  c.fillStyle = '#7c1712'
  c.fillRect(12, 12, 1000, 152)
  c.fillStyle = '#f0d391'
  c.font = '700 132px "Big Shoulders", sans-serif'
  c.letterSpacing = '34px'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('SUJAL', 529, 96)
})

// A bar between two points
const bar = (a: V3, b: V3, r: number, m: THREE.Material, sides = 8) => {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const o = mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides), m)
  o.position.copy(from).add(to).multiplyScalar(0.5)
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize())
  return o
}
const pipe = (points: readonly V3[], r: number, m: THREE.Material) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 8, r, 8), m)
const rivets = (points: readonly V3[], m: THREE.Material, r = 0.016) => points.map((p) => mesh(new THREE.SphereGeometry(r, 6, 4), m, p))

const DRIVER = 0.73
const AXLES = [-2.9, -0.95, 0.757]
const BOGIE = 2.93
const CRANK = 0.285
const ROD = 2.68
const HUB = RAIL + DRIVER
const MID = 2.72
// One puff for each stroke of the pistons, four to a turn of the wheels
export const STROKE = (Math.PI * DRIVER) / 2

const paints = () => {
  const { grime } = surfaces()
  const worn = (color: string, roughness: number, metalness: number, clearcoat = 0) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, roughnessMap: grime, clearcoat, clearcoatRoughness: 0.32, clearcoatRoughnessMap: grime, bumpMap: grime, bumpScale: 0.25 })
  return {
    black: worn('#16171a', 0.62, 0.2, 0.55),
    soot: worn('#1d1d1e', 0.95, 0.15),
    frame: worn('#151516', 0.85, 0.3),
    red: worn('#8f1a14', 0.6, 0.05, 0.3),
    steel: worn('#a9abac', 0.5, 0.95),
    iron: worn('#5b5a58', 0.7, 0.8),
    brass: worn('#b8893c', 0.42, 0.95),
    copper: worn('#a35f38', 0.5, 0.95),
    line: mat('#a8482f', 0.6),
    cream: mat('#cfc3a0', 0.6),
  }
}
type Paints = ReturnType<typeof paints>

// A thin red line with a cream one inside it, round a panel on the side of the engine
const lining = (g: THREE.Group, p: Paints, x: number, y: number, w: number, h: number, z: number) => {
  for (const [m, d] of [[p.line, 0], [p.cream, 0.035]] as const) {
    const [a, b] = [w - d * 2, h - d * 2]
    for (const k of [-1, 1]) g.add(box(a, 0.016, 0.01, m, [x, y + (k * b) / 2, z]), box(0.016, b, 0.01, m, [x + (k * a) / 2, y, z]))
  }
}

// x runs towards the front, and the middle of the engine is 0.
function engine(p: Paints, lamp: THREE.Material, fire: THREE.Material) {
  const { black, soot, frame, red, steel, iron, brass, copper } = p
  const g = new THREE.Group()
  // Frames, buffer beam and couplings
  for (const z of [-0.47, 0.47]) g.add(box(9, 0.62, 0.05, frame, [-0.05, 1.42, z]))
  for (const x of [-4.2, -1.9, -0.1, 1.85, 4]) g.add(box(0.12, 0.5, 0.94, frame, [x, 1.4, 0]))
  g.add(box(0.1, 0.48, 2.08, red, [4.5, 1.42, 0]), ...rivets([-0.95, -0.55, -0.25, 0.25, 0.55, 0.95].flatMap((z) => [1.25, 1.59].map((y): V3 => [4.56, y, z])), red, 0.022))
  for (const z of [-0.7, 0.7]) g.add(cyl(0.11, 0.15, 0.34, 18, black, [4.7, 1.42, z], LYING), cyl(0.055, 0.055, 0.2, 12, steel, [4.92, 1.42, z], LYING), cyl(0.21, 0.21, 0.05, 28, steel, [5.02, 1.42, z], LYING))
  g.add(cyl(0.05, 0.05, 0.2, 10, iron, [4.62, 1.38, 0], LYING), mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 18), iron, [4.78, 1.3, 0]), mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 18), iron, [4.8, 1.12, 0], [0, Math.PI / 2, 0]))
  for (const z of [-0.36, 0.36]) g.add(pipe([[4.56, 1.62, z], [4.72, 1.6, z], [4.74, 1.35, z], [4.72, 1.02, z * 0.9]], 0.032, soot))
  // Running plate: high over the wheels, curving down to the buffer beam and to the cab
  const deck = new THREE.Shape()
  deck.moveTo(-3.3, 1.78).lineTo(3.55, 1.78).bezierCurveTo(3.85, 1.78, 3.75, 1.64, 4.05, 1.64).lineTo(4.55, 1.64).lineTo(4.55, 1.69).lineTo(4.08, 1.69).bezierCurveTo(3.8, 1.69, 3.9, 1.84, 3.56, 1.84).lineTo(-3.3, 1.84)
  g.add(mesh(new THREE.ExtrudeGeometry(deck, { depth: 2.08, bevelEnabled: false, curveSegments: 10 }), black, [0, 0, -1.04]))
  for (const z of [-1.035, 1.035]) g.add(box(6.8, 0.11, 0.03, black, [0.12, 1.76, z]), box(6.8, 0.014, 0.034, p.line, [0.12, 1.72, z]))
  // Splashers over the driving wheels
  const guard = new THREE.Shape()
  guard.absarc(0, 0, DRIVER + 0.09, Math.PI * 0.18, Math.PI * 0.82, false)
  for (const x of AXLES) for (const z of [-0.98, 0.56]) g.add(mesh(new THREE.ExtrudeGeometry(guard, { depth: 0.42, bevelEnabled: false, curveSegments: 20 }), black, [x, HUB, z]))
  // Taper boiler and smokebox, turned on one line
  const barrel = (r: readonly (readonly [number, number])[], m: THREE.Material) => mesh(new THREE.LatheGeometry(r.map(([a, b]) => new THREE.Vector2(b, a)), 48), m, [0, MID, 0], [0, 0, -Math.PI / 2])
  const wide = (x: number) => 0.7 - 0.1 * clamp((x + 1.7) / 3.5)
  g.add(barrel([[-1.75, 0.7], [1.9, wide(1.9)]], black))
  g.add(barrel([[1.88, 0.6], [1.88, 0.645], [3.42, 0.645], [3.46, 0.62], [3.46, 0.55]], soot))
  for (const x of [-1.7, -0.75, 0.25, 1.2]) { g.add(barrel([[x - 0.035, wide(x) + 0.004], [x - 0.035, wide(x) + 0.012], [x + 0.035, wide(x) + 0.012], [x + 0.035, wide(x) + 0.004]], black)); for (const o of [-0.05, 0.05]) g.add(barrel([[x + o - 0.007, wide(x) + 0.008], [x + o - 0.007, wide(x) + 0.021], [x + o + 0.007, wide(x) + 0.021], [x + o + 0.007, wide(x) + 0.008]], p.line)) }
  const ringOf = (x: number, r: number, n: number) => Array.from({ length: n }, (_, i): V3 => [x, MID + Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r])
  g.add(...rivets(ringOf(1.95, 0.648, 34), soot), ...rivets(ringOf(3.36, 0.648, 34), soot))
  // Square-shouldered firebox, a little wider at the back
  const fb = new THREE.Shape()
  fb.moveTo(-0.62, 1.7).lineTo(0.62, 1.7).lineTo(0.73, 2.6).lineTo(0.72, 3.18).quadraticCurveTo(0.7, 3.42, 0.46, 3.44).quadraticCurveTo(0, 3.5, -0.46, 3.44).quadraticCurveTo(-0.7, 3.42, -0.72, 3.18).lineTo(-0.73, 2.6)
  const box5 = toCreasedNormals(new THREE.ExtrudeGeometry(fb, { depth: 1.5, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 12 }), 0.6)
  g.add(mesh(box5, black, [-3.2, 0, 0], [0, Math.PI / 2, 0]))
  g.add(...rivets([-2.95, -2.6, -2.25, -1.9].flatMap((x) => [2.25, 2.55, 2.85].flatMap((y) => [-0.765, 0.765].map((z): V3 => [x, y, z]))), iron, 0.02))
  // Saddle and smokebox door, with its hinges, two handles, a lamp bracket and a plain number plate
  g.add(box(1.3, 0.6, 0.94, soot, [2.7, 1.95, 0]))
  const door = mesh(new THREE.SphereGeometry(0.52, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), soot, [3.45, MID - 0.02, 0], [0, 0, -Math.PI / 2])
  door.scale.y = 0.26
  g.add(door, mesh(new THREE.TorusGeometry(0.525, 0.022, 8, 48), soot, [3.46, MID - 0.02, 0], [0, Math.PI / 2, 0]))
  for (const y of [2.52, 2.9]) g.add(bar([3.53, y, -0.5], [3.57, y, 0.16], 0.022, iron))
  g.add(bar([3.52, 2.36, -0.5], [3.52, 3.04, -0.5], 0.026, iron), cyl(0.05, 0.05, 0.08, 14, steel, [3.6, MID - 0.02, 0], LYING), bar([3.64, MID, 0], [3.64, 2.5, 0.08], 0.018, steel), bar([3.62, MID, 0], [3.62, 2.62, -0.16], 0.018, steel))
  g.add(...[0.5, 0.65, 0.8, 0.95, 1.1, 1.25, 1.4, 1.55, 1.7, 1.85, 2, 2.15, 2.3].map((a) => bar([3.475, MID + Math.sin(a + 0.17) * 0.578, Math.cos(a + 0.17) * 0.578], [3.475, MID + Math.sin(a + 0.32) * 0.578, Math.cos(a + 0.32) * 0.578], 0.013, steel)))
  // Chimney, dome, top feed, safety valves and whistle
  g.add(lathe([[0.36, -0.02], [0.27, 0.07], [0.215, 0.16], [0.205, 0.3], [0.225, 0.36], [0.25, 0.375], [0.25, 0.42], [0.2, 0.43], [0.17, 0.4], [0.16, 0.1]], soot, [2.62, MID + 0.6, 0], 36))
  g.add(lathe([[0.36, -0.06], [0.29, 0.04], [0.275, 0.14], [0.22, 0.235], [0.1, 0.275], [0, 0.28]], black, [-0.45, MID + 0.64, 0], 32))
  g.add(lathe([[0.27, -0.05], [0.2, 0.03], [0.19, 0.1], [0.12, 0.17], [0, 0.18]], black, [0.72, MID + 0.62, 0], 28))
  for (const k of [-1, 1]) g.add(pipe([[0.72, MID + 0.68, k * 0.12], [0.72, MID + 0.56, k * 0.42], [0.74, MID + 0.1, k * 0.67], [0.76, 1.86, k * 0.7]], 0.035, black))
  for (const z of [-0.15, 0.15]) g.add(cyl(0.05, 0.075, 0.2, 14, brass, [-2.55, 3.53, z]), cyl(0.03, 0.03, 0.06, 10, brass, [-2.55, 3.66, z]))
  g.add(cyl(0.02, 0.025, 0.2, 10, brass, [-3.05, 3.53, 0.3]), cyl(0.055, 0.055, 0.17, 16, brass, [-3.05, 3.69, 0.3]), cyl(0.012, 0.012, 0.06, 8, brass, [-3.05, 3.8, 0.3]))
  // Handrails, the ejector pipe, copper feed pipes and the steam pipes down to the cylinders
  for (const k of [-1, 1]) {
    g.add(bar([-3.1, 2.98, k * 0.8], [3.4, 2.98, k * 0.66], 0.017, steel), ...[-2.6, -1.2, 0.2, 1.6, 3].map((x) => bar([x, 2.95, k * 0.6], [x, 2.98, k * (0.735 - (x + 3) * 0.013)], 0.014, steel, 6)))
    g.add(pipe([[2.75, MID + 0.1, k * 0.62], [2.82, MID - 0.25, k * 0.82], [2.9, 1.9, k * 0.92], [2.92, 1.6, k * 0.95]], 0.12, soot))
    g.add(pipe([[-3.15, 1.5, k * 0.86], [-2.4, 1.45, k * 0.88], [-2.2, 1.9, k * 0.8], [-1.6, 2, k * 0.74], [0.4, 2.02, k * 0.7], [0.72, 2.4, k * 0.7]], 0.026, copper))
    g.add(box(0.42, 0.2, 0.2, black, [1.5, 1.95, k * 0.86]), cyl(0.05, 0.05, 0.05, 12, brass, [1.5, 2.07, k * 0.86]), box(0.34, 0.16, 0.16, black, [-0.1, 1.93, k * 0.88]))
  }
  g.add(bar([-3.1, 2.62, 0.78], [2.3, 2.62, 0.68], 0.045, black))
  // Lamps on the buffer beam
  for (const z of [-0.7, 0.7]) g.add(box(0.15, 0.22, 0.15, black, [4.4, 1.8, z]), cyl(0.055, 0.055, 0.03, 18, lamp, [4.49, 1.8, z], LYING), cyl(0.068, 0.068, 0.02, 18, brass, [4.48, 1.8, z], LYING), cyl(0.05, 0.03, 0.06, 12, black, [4.4, 1.94, z]))
  // Cab
  for (const z of [-1.02, 1.02]) {
    const k = Math.sign(z)
    g.add(box(1.42, 1.06, 0.04, black, [-3.88, 2.15, z]), box(0.12, 0.68, 0.04, black, [-3.23, 3.01, z]), box(0.09, 0.68, 0.04, black, [-3.83, 3.01, z]), box(0.1, 0.68, 0.04, black, [-4.52, 3.01, z]), box(1.42, 0.1, 0.04, black, [-3.88, 3.32, z]))
    for (const [x, w] of [[-3.54, 0.52], [-4.17, 0.6]]) for (const y of [2.69, 3.26]) g.add(box(w, 0.025, 0.055, steel, [x, y, z]))
    g.add(bar([-4.62, 1.4, z], [-4.62, 2.75, z], 0.02, steel), box(0.4, 0.04, 0.22, frame, [-4.35, 1.1, k * 0.95]), box(0.4, 0.04, 0.22, frame, [-4.35, 0.75, k * 0.98]), box(0.05, 1, 0.14, frame, [-4.52, 1.2, k * 0.9]))
    lining(g, p, -3.88, 2.15, 1.24, 0.84, k * 1.044)
    g.add(...rivets(Array.from({ length: 12 }, (_, i): V3 => [-4.52 + i * 0.117, 1.68, k * 1.042]), black, 0.013))
  }
  g.add(box(0.05, 1.7, 0.36, black, [-3.2, 2.5, -0.85]), box(0.05, 1.7, 0.36, black, [-3.2, 2.5, 0.85]), box(0.05, 0.3, 2.04, black, [-3.2, 3.4, 0]), box(1.5, 0.06, 1.9, frame, [-3.9, 1.6, 0]))
  g.add(box(0.05, 0.36, 0.46, fire, [-3.3, 2.05, 0]), cyl(0.09, 0.09, 0.03, 16, brass, [-3.3, 2.75, 0.2], LYING), cyl(0.07, 0.07, 0.03, 16, brass, [-3.3, 2.85, -0.12], LYING))
  const roof = new THREE.Shape()
  roof.moveTo(-1.07, 3.33).bezierCurveTo(-0.85, 3.62, -0.4, 3.72, 0, 3.72).bezierCurveTo(0.4, 3.72, 0.85, 3.62, 1.07, 3.33).lineTo(1.04, 3.3).bezierCurveTo(0.82, 3.57, 0.4, 3.67, 0, 3.67).bezierCurveTo(-0.4, 3.67, -0.82, 3.57, -1.04, 3.3)
  g.add(mesh(toCreasedNormals(new THREE.ExtrudeGeometry(roof, { depth: 1.72, bevelEnabled: false, curveSegments: 12 }), 0.6), soot, [-4.85, 0, 0], [0, Math.PI / 2, 0]))
  // Cylinders, valve chests and slide bars
  for (const k of [-1, 1]) {
    const z = k * 0.95
    g.add(cyl(0.265, 0.265, 0.86, 30, black, [2.93, HUB + 0.02, z], LYING), box(0.86, 0.42, 0.42, black, [2.93, HUB + 0.24, k * 0.84]), cyl(0.165, 0.165, 1.06, 24, black, [2.93, HUB + 0.42, z], LYING))
    for (const x of [2.49, 3.37]) g.add(cyl(0.285, 0.285, 0.05, 30, iron, [x, HUB + 0.02, z], LYING), ...rivets(Array.from({ length: 12 }, (_, i): V3 => [x + Math.sign(x - 2.9) * 0.03, HUB + 0.02 + Math.cos(i * 0.5236) * 0.235, z + Math.sin(i * 0.5236) * 0.235]), steel, 0.018))
    for (const x of [2.39, 3.47]) g.add(cyl(0.15, 0.15, 0.04, 22, iron, [x, HUB + 0.42, z], LYING))
    for (const o of [-0.7, -0.3, 0.1]) g.add(box(0.014, 0.52, 0.01, p.line, [3.1 + o, HUB + 0.03, k * 1.216]))
    for (const y of [-0.13, 0.17]) g.add(box(1.2, 0.05, 0.1, steel, [1.9, HUB + y, z]))
    g.add(box(0.08, 0.62, 0.42, frame, [1.28, HUB + 0.2, k * 0.8]), box(0.5, 0.2, 0.05, frame, [1.05, HUB + 0.5, k * 0.98]))
    for (const x of [2.55, 2.93, 3.3]) g.add(pipe([[x, HUB - 0.24, z], [x + 0.05, HUB - 0.36, z], [3.7, HUB - 0.42, z]], 0.014, copper))
    // Brakes and sand pipes at the drivers
    for (const x of AXLES) g.add(box(0.07, 0.34, 0.1, frame, [x + DRIVER + 0.06, HUB - 0.12, k * 0.64]), bar([x + DRIVER + 0.08, HUB + 0.28, k * 0.6], [x + DRIVER + 0.08, HUB - 0.4, k * 0.6], 0.022, frame))
    g.add(bar([-3, RAIL + 0.32, k * 0.55], [1.6, RAIL + 0.32, k * 0.55], 0.018, frame))
  }
  return g
}

function tender(p: Paints) {
  const { black, frame, red, steel, soot } = p
  const g = new THREE.Group()
  for (const z of [-0.88, 0.88]) {
    const side = new THREE.Shape()
    side.moveTo(-2.45, 1.62).lineTo(2.45, 1.62).lineTo(2.45, 1.22).lineTo(2.05, 1.18).lineTo(1.98, 0.86).lineTo(1.22, 0.86).lineTo(1.1, 1.14).lineTo(0.5, 1.14).lineTo(0.38, 0.86).lineTo(-0.38, 0.86).lineTo(-0.5, 1.14).lineTo(-1.1, 1.14).lineTo(-1.22, 0.86).lineTo(-1.98, 0.86).lineTo(-2.05, 1.18).lineTo(-2.45, 1.22)
    g.add(mesh(new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false }), frame, [0, 0, z - 0.025]))
    for (const x of [-1.6, 0, 1.6]) {
      g.add(box(0.28, 0.3, 0.14, black, [x, RAIL + 0.47, z * 1.08]), cyl(0.09, 0.09, 0.04, 14, steel, [x, RAIL + 0.47, z * 1.18], ACROSS))
      for (let i = 0; i < 5; i++) g.add(box(0.98 - i * 0.16, 0.028, 0.09, frame, [x, 1.17 + i * 0.03, z * 1.08]))
    }
  }
  // Tank with sides that lean in at the top
  const tank = new THREE.Shape()
  tank.moveTo(-1.03, 1.62).lineTo(1.03, 1.62).lineTo(1.03, 2.62).quadraticCurveTo(1.02, 2.95, 0.8, 3.08).lineTo(0.76, 3.06).quadraticCurveTo(0.95, 2.9, 0.96, 2.62).lineTo(0.96, 2.5).lineTo(-0.96, 2.5).lineTo(-0.96, 2.62).quadraticCurveTo(-0.95, 2.9, -0.76, 3.06).lineTo(-0.8, 3.08).quadraticCurveTo(-1.02, 2.95, -1.03, 2.62)
  g.add(mesh(toCreasedNormals(new THREE.ExtrudeGeometry(tank, { depth: 4.9, bevelEnabled: false, curveSegments: 8 }), 0.6), black, [-2.45, 0, 0], [0, Math.PI / 2, 0]))
  g.add(box(5, 0.08, 2.08, black, [0, 1.62, 0]), box(0.06, 1.4, 1.9, black, [-1.55, 2.35, 0]), box(0.06, 1.1, 1.9, black, [2.4, 2.1, 0]), box(0.08, 0.44, 2.06, red, [-2.5, 1.4, 0]), cyl(0.2, 0.22, 0.2, 20, black, [-2, 2.6, 0]))
  for (const k of [-1, 1]) {
    lining(g, p, 0, 2.13, 4.6, 0.8, k * 1.036)
    g.add(...rivets(Array.from({ length: 30 }, (_, i): V3 => [-2.35 + i * 0.162, 1.7, k * 1.032]), black, 0.013), bar([2.5, 1.5, k * 0.98], [2.5, 2.9, k * 0.98], 0.02, steel))
    g.add(cyl(0.1, 0.14, 0.3, 16, black, [-2.68, 1.42, k * 0.7], LYING), cyl(0.2, 0.2, 0.04, 24, steel, [-2.86, 1.42, k * 0.7], LYING))
  }
  // Coal: a steep, uneven heap, always piled the same way
  const heap = new THREE.PlaneGeometry(3.9, 1.76, 20, 10).rotateX(-Math.PI / 2)
  const q = heap.attributes.position
  const h = (x: number, z: number) => 2.62 + 0.52 * (1 - (x / 2.2) ** 2 * 0.7) * (1 - (z / 0.95) ** 2 * 0.62)
  for (let i = 0; i < q.count; i++) q.setY(i, h(q.getX(i), q.getZ(i)) - 0.05)
  heap.computeVertexNormals()
  const coal = new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.42, metalness: 0.15, flatShading: true })
  g.add(mesh(heap, soot, [0.42, 0, 0]))
  for (let i = 0; i < 260; i++) {
    const f = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v) }
    const [x, z, r] = [(f(12.9898) - 0.5) * 3.8, (f(78.233) - 0.5) * 1.66, 0.045 + f(37.719) ** 2 * 0.1]
    const lump = mesh(new THREE.DodecahedronGeometry(r, 0), coal, [x + 0.42, h(x, z), z], [f(3.1) * 6, f(5.3) * 6, f(7.7) * 6])
    lump.scale.set(1.2, 0.8, 0.95)
    g.add(lump)
  }
  return g
}

// Steam and smoke: soft, see-through puffs that swell, thin out and drift behind the train
function plume(scene: THREE.Scene) {
  const N = 190
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  const place = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)
  const look = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)
  g.setAttribute('place', place).setAttribute('look', look)
  const uniforms = { map: { value: surfaces().steam }, sun: { value: new THREE.Color('#fff') }, shade: { value: new THREE.Color('#9aa3b0') } }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 place, look; varying vec2 vUv; varying vec2 vLook;
    void main(){
      float a = look.z; vec2 c = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
      vec4 mv = viewMatrix * vec4(place.xyz, 1.); mv.xy += c * place.w; mv.z += place.w * .35;
      float q = look.w; vUv = (position.xy * .5 + .5 + vec2(mod(q, 2.), floor(q / 2.))) * .5; vLook = look.xy;
      gl_Position = projectionMatrix * mv;
    }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 sun, shade; varying vec2 vUv; varying vec2 vLook;
    void main(){
      vec4 t = texture2D(map, vUv); float a = t.a * vLook.x; if (a < .004) discard;
      gl_FragColor = vec4(mix(shade, sun, smoothstep(.3, .85, t.r)) * vLook.y, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }))
  m.frustumCulled = false
  m.renderOrder = 12
  type Puff = { at: THREE.Vector3; v: THREE.Vector3; age: number; life: number; from: number; to: number; thick: number; tone: number; turn: number; spin: number; pic: number }
  const all = Array.from({ length: N }, (): Puff => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1, from: 0, to: 1, thick: 0, tone: 1, turn: 0, spin: 0, pic: 0 }))
  let next = 0
  const r = () => Math.random() - 0.5
  // `from` and `to` are the size at the start and the end, `thick` how solid it looks, `tone` how white.
  const puff = (at: THREE.Vector3, v: V3, from: number, to: number, life: number, thick: number, tone: number) => {
    const p = all[next]
    p.at.copy(at)
    p.v.set(v[0] + r() * 0.8, v[1] + r() * 0.9, v[2] + r() * 0.8)
    Object.assign(p, { age: 0, life: life * (1 + r() * 0.5), from, to: to * (1 + r() * 0.5), thick, tone: tone * (1 + r() * 0.12), turn: r() * 1.3, spin: r() * 0.5, pic: Math.floor(Math.random() * 4) })
    next = (next + 1) % N
  }
  const run = (dt: number) => {
    all.forEach((p, i) => {
      p.age += dt
      const u = p.age / p.life
      p.v.x *= Math.exp(-dt * 1.5)
      p.v.y += (0.75 - p.v.y) * (1 - Math.exp(-dt * 1.7))
      p.v.z += (-0.9 - p.v.z) * (1 - Math.exp(-dt * 1.1))
      p.at.addScaledVector(p.v, dt)
      const live = u < 1
      place.setXYZW(i, p.at.x, p.at.y, p.at.z, live ? p.from + (p.to - p.from) * Math.pow(u, 0.6) : 0)
      look.setXYZW(i, live ? p.thick * Math.min(1, u * 14) * Math.pow(1 - u, 1.5) : 0, p.tone, p.turn + p.spin * p.age, p.pic)
    })
    place.needsUpdate = look.needsUpdate = true
  }
  run(0)
  scene.add(m)
  const light = (night: number, ray: THREE.Color, low: THREE.Color) => {
    uniforms.sun.value.set('#ffffff').lerp(ray, 0.4).multiplyScalar(1.02 - night * 0.66)
    uniforms.shade.value.set('#8f98a5').lerp(low, 0.45).multiplyScalar(0.72 - night * 0.42)
  }
  return { puff, run, light }
}

export function createTrain(scene: THREE.Scene) {
  const p = paints()
  const { steel, iron, black, frame: dark } = p
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff3d6' })
  const fire = new THREE.MeshStandardMaterial({ color: '#4a1a08', emissive: '#ff7a1f', emissiveIntensity: 1 })
  const coach = new THREE.MeshPhysicalMaterial({ map: livery('paint'), roughnessMap: livery('shine'), emissiveMap: livery('glow'), emissive: '#fff', emissiveIntensity: 0, roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.3 })
  const side = shell()
  const wheels: { o: THREE.Object3D; r: number }[] = []
  // Parts of the same shape are built once and share their geometry.
  const made = new Map<string, THREE.Group>()
  const once = (key: string, build: () => THREE.Group) => {
    const known = made.get(key) ?? bake(build())
    made.set(key, known)
    return known.clone()
  }
  // A tyre with its flange, thin tapered spokes and, on the big wheels, a balance weight and a crank pin
  const wheel = (r: number, spokes: number, x: number, z: number, heavy = false) => {
    const k = Math.sign(z)
    const o = once(`wheel ${r} ${spokes} ${k} ${heavy}`, () => {
      const parts = new THREE.Group()
      parts.add(mesh(new THREE.LatheGeometry([[r - 0.085, -0.06], [r, -0.06], [r - 0.006, 0.045], [r + 0.045, 0.06], [r + 0.045, 0.085], [r - 0.085, 0.085], [r - 0.085, -0.06]].map(([a, b]) => new THREE.Vector2(a, b)), 44), steel, [0, 0, 0], [k * -Math.PI / 2, 0, 0]))
      parts.add(mesh(new THREE.TorusGeometry(r - 0.105, 0.032, 6, 40), black), cyl(r * 0.17 + 0.03, r * 0.17 + 0.03, 0.17, 20, black, [0, 0, 0], ACROSS), cyl(0.07, 0.07, 0.2, 14, steel, [0, 0, k * 0.02], ACROSS))
      if (spokes) for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2
        parts.add(bar([Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], [Math.cos(a) * (r - 0.09), Math.sin(a) * (r - 0.09), 0], r > 0.6 ? 0.021 : 0.018, black, 6))
      } else parts.add(cyl(r - 0.08, r - 0.08, 0.05, 32, iron, [0, 0, 0], ACROSS))
      if (heavy) {
        const w = new THREE.Shape()
        w.absarc(0, 0, r - 0.09, Math.PI - 0.62, Math.PI + 0.62, false)
        parts.add(mesh(new THREE.ExtrudeGeometry(w, { depth: 0.09, bevelEnabled: false, curveSegments: 14 }), black, [0, 0, -0.045]), cyl(0.12, 0.12, 0.13, 18, black, [CRANK, 0, k * 0.02], ACROSS), box(CRANK, 0.17, 0.1, black, [CRANK / 2, 0, 0]))
      }
      return parts
    })
    o.position.set(x, RAIL + r, z)
    wheels.push({ o, r })
    return o
  }
  // A carriage bogie: side frames, axle boxes, springs and four solid wheels
  const truck = (at: number) => {
    const b = new THREE.Group()
    const f = new THREE.Group()
    for (const z of [-0.84, 0.84]) {
      f.add(box(2.7, 0.14, 0.09, dark, [0, 0.98, z]), box(0.9, 0.2, 0.1, dark, [0, 0.86, z]), cyl(0.09, 0.09, 0.26, 12, iron, [-0.28, 0.78, z]), cyl(0.09, 0.09, 0.26, 12, iron, [0.28, 0.78, z]))
      for (const x of [-1.05, 1.05]) f.add(box(0.26, 0.27, 0.16, dark, [x, 0.8, z]), cyl(0.075, 0.075, 0.04, 14, iron, [x, 0.8, z * 1.1], ACROSS), cyl(0.045, 0.045, 0.16, 10, iron, [x - 0.2, 0.92, z]), cyl(0.045, 0.045, 0.16, 10, iron, [x + 0.2, 0.92, z]))
    }
    f.add(box(0.5, 0.18, 1.7, dark, [0, 0.96, 0]))
    b.add(once('truck', () => f))
    for (const x of [-1.05, 1.05]) for (const z of [-0.62, 0.62]) b.add(wheel(0.37, 0, x, z))
    b.position.x = at
    return b
  }
  const car = (len: number, pivot: number, body: THREE.Group, bogies: THREE.Group[]) => {
    const g = new THREE.Group()
    g.rotation.order = 'YZX'
    g.add(body, ...bogies)
    scene.add(g)
    return { g, body, bogies, len, pivot, slack: 0, drift: 0, shake: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, over: [0, 0] }
  }
  const loco = car(9.3, 1.95, bake(engine(p, lamp, fire)), [])
  const name = new THREE.MeshStandardMaterial({ map: plate(), roughness: 0.4, metalness: 0.35 })
  for (const k of [-1, 1]) loco.body.add(mesh(new THREE.PlaneGeometry(1.34, 0.23), name, [AXLES[1], 2.09, k * 1.0], [0, k > 0 ? 0 : Math.PI, 0]), box(1.36, 0.25, 0.03, p.brass, [AXLES[1], 2.09, k * 0.98]))
  for (const z of [-0.62, 0.62]) for (const x of AXLES) loco.g.add(wheel(DRIVER, 18, x, z, true))
  // The leading bogie finds its own way along the track, so it can move sideways under the engine.
  const lead = new THREE.Group()
  const leadFrame = new THREE.Group()
  for (const z of [-0.4, 0.4]) leadFrame.add(box(2.1, 0.22, 0.05, dark, [0, RAIL + 0.42, z]))
  leadFrame.add(box(0.5, 0.16, 0.9, dark, [0, RAIL + 0.46, 0]))
  lead.add(bake(leadFrame))
  for (const x of [-0.79, 0.79]) for (const z of [-0.62, 0.62]) lead.add(wheel(0.4, 10, x, z))
  loco.g.add(lead)
  const water = car(5.3, 1.2, bake(tender(p)), [])
  for (const z of [-0.62, 0.62]) for (const x of [-1.6, 0, 1.6]) water.g.add(wheel(0.5, 12, x, z))
  // Rods and valve gear. The long rod drives the middle wheels, and the light rods above it time the steam.
  const rod = (len: number, h: number, d: number, ends = h * 0.95) => {
    const r = new THREE.Group()
    r.add(box(len, h, d, steel, [0, 0, 0]), box(len - 0.3, h * 0.45, d + 0.012, iron, [0, 0, 0]))
    for (const k of [-1, 1]) r.add(cyl(ends, ends, d + 0.03, 20, steel, [(k * len) / 2, 0, 0], ACROSS))
    return once(`rod ${len} ${h} ${d}`, () => r)
  }
  const rods = [-1, 1].map((k) => {
    const pins = new THREE.Group()
    for (const [a, b] of [[AXLES[0], AXLES[1]], [AXLES[1], AXLES[2]]]) pins.add(box(b - a, 0.1, 0.045, steel, [(a + b) / 2 - AXLES[1], 0, 0]))
    for (const x of AXLES) pins.add(cyl(0.105, 0.105, 0.075, 20, steel, [x - AXLES[1], 0, 0], ACROSS), cyl(0.05, 0.05, 0.1, 12, p.brass, [x - AXLES[1], 0, 0], ACROSS))
    const head = new THREE.Group()
    head.add(box(0.3, 0.27, 0.13, iron, [0, 0.02, 0]), bar([0, 0, 0], [0.95, 0, 0], 0.036, steel), cyl(0.06, 0.06, 0.18, 14, steel, [0, 0, 0], ACROSS), box(0.06, 0.4, 0.04, iron, [0.02, -0.18, k * 0.1]))
    const o = { k, tie: once('pins', () => pins), push: rod(ROD, 0.12, 0.05), slide: bake(head), arm: rod(0.3, 0.07, 0.035), eccentric: rod(1.72, 0.055, 0.03), link: rod(0.62, 0.075, 0.05), radius: rod(1.12, 0.05, 0.03), lever: rod(0.62, 0.05, 0.03), stem: once('stem', () => new THREE.Group().add(bar([-0.35, 0, 0], [0.35, 0, 0], 0.024, steel))) }
    loco.g.add(o.tie, o.push, o.slide, o.arm, o.eccentric, o.link, o.radius, o.lever, o.stem)
    return o
  })
  // Sets a rod between two points.
  const span = (o: THREE.Object3D, x0: number, y0: number, x1: number, y1: number, z: number) => {
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, z)
    o.rotation.z = Math.atan2(y1 - y0, x1 - x0)
  }
  const crank = (s: number) => {
    for (const { k, tie, push, slide, arm, eccentric, link, radius, lever, stem } of rods) {
      const a = -s / DRIVER + (k > 0 ? 0 : Math.PI / 2)
      const [x, y] = [AXLES[1] + CRANK * Math.cos(a), HUB + CRANK * Math.sin(a)]
      const head = x + Math.sqrt(ROD * ROD - (y - HUB) ** 2)
      tie.position.set(x, y, k * 0.75)
      span(push, x, y, head, HUB, k * 0.85)
      slide.position.set(head, HUB, k * 0.93)
      // The return crank runs a quarter turn behind, and rocks the curved link above.
      const [ex, ey] = [AXLES[1] + 0.13 * Math.cos(a - Math.PI / 2), HUB + 0.13 * Math.sin(a - Math.PI / 2)]
      span(arm, x, y, ex, ey, k * 0.93)
      const rock = (ex - AXLES[1]) * 1.5
      const [lx, ly] = [0.86, HUB + 0.42]
      span(link, lx + Math.sin(rock) * -0.31, ly + 0.31, lx + Math.sin(rock) * 0.31, ly - 0.31, k * 1)
      span(eccentric, ex, ey, lx + Math.sin(rock) * 0.31, ly - 0.31, k * 0.98)
      const valve = 2.05 - Math.sin(rock) * 0.3 + (head - 1.73) * 0.12
      span(radius, valve - 1.12, HUB + 0.5, valve, HUB + 0.46, k * 1.03)
      span(lever, valve, HUB + 0.5, head + 0.05, HUB - 0.32, k * 1.05)
      lever.scale.x = Math.hypot(valve - head - 0.05, 0.82) / 0.62
      stem.position.set(valve + 0.32, HUB + 0.42, k * 0.95)
    }
  }
  const carriage = () => {
    const parts = new THREE.Group()
    parts.add(mesh(side, coach), box(LEN - 0.2, 0.16, 1.7, dark, [0, 0.92, 0]))
    for (const k of [-1, 1]) {
      // Corridor connection, buffers and end steps
      parts.add(box(0.26, 2, 0.95, mat('#141414', 0.95), [k * (LEN / 2 + 0.12), 2.1, 0]), box(0.05, 2.1, 1.05, dark, [k * (LEN / 2 + 0.24), 2.1, 0]))
      for (const z of [-0.7, 0.7]) parts.add(cyl(0.07, 0.1, 0.26, 12, dark, [k * (LEN / 2 + 0.12), 1.12, z], LYING), cyl(0.17, 0.17, 0.04, 20, iron, [k * (LEN / 2 + 0.25), 1.12, z], LYING))
      for (const z of [-0.9, 0.9]) parts.add(box(LEN * 0.4, 0.07, 0.05, dark, [0, 0.62, z]), bar([k * LEN * 0.2, 0.62, z], [k * LEN * 0.29, 0.92, z], 0.028, dark), bar([k * LEN * 0.07, 0.62, z], [k * LEN * 0.07, 0.92, z], 0.024, dark))
    }
    parts.add(box(1.5, 0.36, 0.5, dark, [-0.75, 0.7, 0.62]), box(1.2, 0.32, 0.5, dark, [0.9, 0.72, -0.62]), cyl(0.2, 0.2, 0.7, 18, dark, [1.1, 0.7, 0.45], LYING), cyl(0.13, 0.13, 1.2, 14, dark, [0.2, 0.68, -0.5], LYING))
    for (let i = 0; i < 9; i++) parts.add(cyl(0.11, 0.13, 0.1, 14, mat('#55565a', 0.85), [-4.4 + i * 1.1, 3.54 - (i % 2) * 0.012, i % 2 ? 0.24 : -0.24]))
    return car(LEN, 3.45, once('carriage', () => parts), [truck(3.45), truck(-3.45)])
  }
  const cars = [loco, water, carriage(), carriage(), carriage(), carriage()]
  // The graphics card draws all parts of one shape together: every wheel, bogie and coach at once.
  const sets = new Map<string, THREE.Mesh[]>()
  for (const c of cars) c.g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
    const key = `${o.geometry.id} ${o.material.id}`
    sets.set(key, [...(sets.get(key) ?? []), o])
  })
  const flocks = [...sets.values()].filter((list) => list.length > 1).map((list) => {
    const m = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length)
    m.castShadow = list[0].castShadow
    m.receiveShadow = list[0].receiveShadow
    m.frustumCulled = false
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    for (const o of list) o.layers.disableAll()
    scene.add(m)
    return { m, list }
  })
  const near = new THREE.Matrix4()
  const gather = () => {
    for (const c of cars) c.g.updateMatrixWorld()
    const { x, z } = loco.g.position
    for (const { m, list } of flocks) {
      // Counted from the engine, so the numbers stay small and exact far down the line.
      m.position.set(x, 0, z)
      list.forEach((o, i) => {
        near.copy(o.matrixWorld)
        near.elements[12] -= x
        near.elements[14] -= z
        m.setMatrixAt(i, near)
      })
      m.instanceMatrix.needsUpdate = true
    }
  }
  const steam = plume(scene)
  const spot = new THREE.Vector3()
  const from = (x: number, y: number, z: number) => loco.g.localToWorld(spot.set(x, y, z))
  let stroke = 0
  let rest = 0
  let wisp = 0
  let blowing = false
  // Smoke and steam leave the chimney on every stroke. Steam also comes from the cylinders when starting,
  // from the safety valves when standing, and from the whistle.
  const breathe = (s: number, speed: number, pull: number, dt: number) => {
    const under = TUNNELS.some((t) => Math.abs(s - t) < 17)
    const [size, life] = under ? [0.35, 0.3] : [1, 1]
    const v = Math.abs(speed)
    const [dx, dz] = [speed, speed * slope(s)]
    rest += dt
    wisp += dt
    const beat = Math.floor(s / STROKE)
    if (v > 0.15 ? beat !== stroke && rest > 0.05 : rest > 0.3) {
      const work = clamp(0.4 + pull * 0.28, 0.22, 1)
      if (v > 0.15) {
        const up = 3.4 + work * 3.4
        steam.puff(from(2.62, 3.8, 0), [dx * 0.72, up, dz * 0.72], 0.24 * size, (1.3 + work * 1.5) * size, (1.5 + work * 1.7) * life, 0.5 + work * 0.35, 0.62 + (1 - work) * 0.3)
        steam.puff(from(2.62, 3.95, 0), [dx * 0.8, up * 1.15, dz * 0.8], 0.2 * size, (0.9 + work * 0.9) * size, (0.9 + work * 0.8) * life, 0.75, 1)
      } else steam.puff(from(2.62, 3.8, 0), [0, 1.3, 0], 0.16, 0.95, 2.6, 0.34, 0.8)
      if (v < 4.5 && pull > 0.6 && v > 0.15) for (const k of [-1, 1]) steam.puff(from(3.6, 0.85, k * 1.05), [dx * 0.6 + 1.2, 0.3, k * 2.6], 0.16, 1.25, 1.1, 0.6, 1)
      rest = 0
    }
    if (wisp > 0.09) {
      wisp = 0
      if (v < 1.2) steam.puff(from(-2.55, 3.72, 0), [dx, 2.6, dz], 0.05, 0.7, 1.1, 0.4, 1)
      if (v < 2 && Math.random() < 0.3) steam.puff(from(2.5, 0.8, Math.random() < 0.7 ? 1 : -1), [dx, 0.2, 0.5], 0.1, 0.8, 1.6, 0.26, 1)
    }
    if (blowing) steam.puff(from(-3.05, 3.85, 0.3), [dx * 0.85, 5.5, dz * 0.85], 0.06, 0.85 * size, 0.75 * life, 0.7, 1.05)
    stroke = beat
    steam.run(dt)
  }
  const beam = new THREE.SpotLight('#ffe2ae', 0, 46, 0.42, 0.7, 1.2)
  scene.add(beam, beam.target)
  const box3 = new THREE.Box3()
  const hit = (ray: THREE.Ray) => cars.some((c) => ray.intersectsBox(box3.setFromObject(c.g)))
  // Suspension: the bodies sit on springs, so they dip, sit back, lean out and settle.
  const nod = { x: 0, v: 0 }
  const lean = { x: 0, v: 0 }
  const settle = (o: { x: number; v: number }, to: number, stiff: number, damp: number, dt: number) => {
    o.v += (stiff * (to - o.x) - damp * o.v) * dt
    o.x += o.v * dt
  }
  let was = 0
  let effort = 0
  let clock = 0
  // `speed` is in units a second. `dt` is 0 when the scene is not animated.
  const move = (s: number, night: number, speed = 0, dt = 0) => {
    const v = Math.abs(speed)
    clock += dt
    if (dt > 0) {
      const pull = clamp((speed - was) / dt, -4, 4)
      effort += (pull - effort) * Math.min(1, dt * 5)
      const side = clamp(speed * speed * curve(s - 14), -2, 2)
      const n = Math.ceil(dt / 0.004)
      const h = dt / n
      for (let i = 0; i < n; i++) {
        settle(nod, pull * 0.0062, 46, 5.2, h)
        settle(lean, side * 0.022, 30, 4.4, h)
        // Couplings are stiff springs: a start or a stop runs down the train, carriage by carriage.
        cars.forEach((c, k) => {
          settle(c.shake, 0, 520, 9, h)
          settle(c.tip, 0, 420, 8, h)
          if (!k) return
          const [front, rear] = [cars[k - 1], cars[k + 1]]
          let force = 150 * (front.slack - c.slack) + 9 * (front.drift - c.drift)
          if (rear) force += 150 * (rear.slack - c.slack) + 9 * (rear.drift - c.drift)
          c.drift += (force - pull) * h
          c.slack = clamp(c.slack + c.drift * h, -0.24, 0.24)
        })
      }
    }
    was = speed
    let at = s
    cars.forEach((c, k) => {
      const place = at + c.slack
      const a = back(place, c.len / 2 - c.pivot)
      const b = back(place, c.len / 2 + c.pivot)
      const mid = (a + b) / 2
      const yaw = Math.atan2(trackZ(a) - trackZ(b), a - b)
      const pitch = Math.atan2(trackY(a) - trackY(b), Math.hypot(a - b, trackZ(a) - trackZ(b)))
      c.g.position.set(mid, (trackY(a) + trackY(b)) / 2, (trackZ(a) + trackZ(b)) / 2)
      c.g.rotation.set(cant(mid), -yaw, pitch)
      c.bogies.forEach((g, i) => { const q = i ? b : a; g.rotation.y = yaw - Math.atan(slope(q)); g.rotation.z = Math.atan(grade(q)) - pitch })
      // Every rail joint knocks each end of a coach as its wheels cross, and the springs ring for a moment.
      if (dt > 0) [a, b].forEach((q, i) => {
        const cell = Math.floor(q / JOINT)
        if (cell !== c.over[i] && v > 0.4) {
          const knock = Math.min(1, 0.35 + v / 14)
          c.shake.v -= knock * 0.62
          c.tip.v += (i ? -1 : 1) * knock * 0.1
        }
        c.over[i] = cell
      })
      const rock = dt > 0 ? Math.min(1, v / 12) : 0
      // The engine also trembles with its own pistons: slowly and strongly at first, then as a steady buzz.
      const beat = k === 0 && dt > 0 ? Math.sin((s / STROKE) * Math.PI * 2) * 0.015 * clamp(v / 2) + Math.sin(clock * 61) * 0.0045 : 0
      c.body.rotation.set(-lean.x + Math.sin(s * 0.42 + k * 1.9) * 0.007 * rock + Math.sin(clock * 17 + k) * 0.0042 * rock, k === 0 ? Math.sin((s / STROKE) * (Math.PI / 2)) * 0.0028 * rock : 0, nod.x + c.tip.x)
      c.body.position.y = Math.sin(s * 0.9 + k * 1.3) * 0.012 * rock + c.shake.x + beat + Math.sin(clock * 43 + k * 2) * 0.01 * rock
      at = back(at, c.len + 0.5)
    })
    for (const { o, r } of wheels) o.rotation.z = -s / r
    crank(s)
    // The bogie follows the rails; the engine above it swings out a little in a bend.
    loco.g.updateMatrixWorld()
    const q = back(s, loco.len / 2 - BOGIE)
    loco.g.worldToLocal(spot.set(q, trackY(q), trackZ(q)))
    lead.position.set(BOGIE, spot.y, spot.z)
    lead.rotation.y = -loco.g.rotation.y - Math.atan(slope(q))
    gather()
    if (dt > 0) breathe(s, speed, effort, dt)
    coach.emissiveIntensity = night * 0.95
    fire.emissiveIntensity = 0.7 + night * 1.6 + Math.sin(clock * 9) * 0.12
    lamp.color.set('#fff3d6').multiplyScalar(1 + night * 2)
    beam.intensity = night * 170
    beam.position.set(s + 0.4, trackY(s) + 2.4, trackZ(s))
    beam.target.position.set(s + 20, trackY(s + 20), trackZ(s + 20))
  }
  return { move, hit, light: steam.light, whistle: (on: boolean) => { blowing = on } }
}
