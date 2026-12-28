import * as THREE from 'three'
import { GAP, bake, between, box, canvasTexture, clamp, finely, cyl, lathe, mat, mesh, noise, rand, type V3 } from './kit'
import { traffic, type Kind, type Lane } from './cars'
import { heightAt } from './land'
import { lay, masonry } from './surfaces'
import type { Glow } from './places'

// The three real cities. Each has its own buildings, streets and traffic, a little smaller than life so that they fit the view.

type Pen = CanvasRenderingContext2D
const CELLS = 8
const PX = 128
// A wall picture of eight bays by eight floors, and a second one with the windows that are lit at night.
function wall(glows: Glow[], paint: (c: Pen, x: number, y: number, i: number, j: number, k: number) => void, lamp: (c: Pen, x: number, y: number, k: number) => void, base: string, look: { roughness: number; metalness: number }) {
  const size = CELLS * PX
  // Lit windows are plain shapes, so half the detail is enough for them.
  const draw = (night: boolean) => canvasTexture(size, size, (c) => {
    c.fillStyle = night ? '#000' : base
    c.fillRect(0, 0, size, size)
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const k = noise(i * 7.3 + base.length, j * 5.1 + 3)
      if (night) lamp(c, i * PX, j * PX, k)
      else paint(c, i * PX, j * PX, i, j, k)
    }
  }, true, finely() * (night ? 0.5 : 1))
  const [map, glow] = [draw(false), draw(true)]
  for (const t of [map, glow]) t.wrapS = t.wrapT = THREE.RepeatWrapping
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: '#fff', emissiveIntensity: 0, ...look })
  glows.push({ m, k: 0.95 })
  return m
}

const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`
// Office glass: thin frames, a dark band at every floor, and panes that differ only a little.
export const glass = (glows: Glow[], tone: string, frame = '#aebbc2') => wall(glows, (c, x, y, _i, _j, k) => {
  c.fillStyle = shade(tone, 0.82 + k * 0.42)
  c.fillRect(x, y, PX, PX)
  const g = c.createLinearGradient(x, y, x + PX, y + PX)
  g.addColorStop(0, 'rgba(255,255,255,.2)')
  g.addColorStop(0.5, 'rgba(255,255,255,.02)')
  g.addColorStop(1, 'rgba(0,10,30,.16)')
  c.fillStyle = g
  c.fillRect(x, y, PX, PX)
  c.fillStyle = shade(tone, 0.45)
  c.fillRect(x, y + PX - 30, PX, 30)
  c.fillStyle = frame
  for (const o of [0, PX / 2]) c.fillRect(x + o, y, 4, PX)
  c.fillRect(x, y + PX - 32, PX, 4)
}, (c, x, y, k) => {
  if (k < 0.5) return
  c.fillStyle = k > 0.75 ? '#dfe9ff' : '#ffd49a'
  c.fillRect(x + 6, y + 4, k > 0.62 ? PX - 10 : PX / 2 - 8, PX - 40)
}, tone, { roughness: 0.16, metalness: 0.62 })

// Blocks of flats: balconies with railings and washing, windows with sunshades, and an air conditioner here and there.
export const flats = (glows: Glow[], tone: string, trim: string) => wall(glows, (c, x, y, i, _j, k) => {
  c.fillStyle = 'rgba(70,50,30,.1)'
  c.fillRect(x, y + PX - 5, PX, 5)
  if (i % 4 < 2) {
    c.fillStyle = '#4b4640'
    c.fillRect(x + 4, y + 10, PX - 8, PX - 20)
    c.fillStyle = '#2b3138'
    c.fillRect(x + 20, y + 26, PX - 44, PX - 44)
    c.fillStyle = shade(tone, 1.12)
    c.fillRect(x, y + PX - 20, PX, 16)
    c.fillStyle = trim
    c.fillRect(x + 2, y + PX - 56, PX - 4, 5)
    for (let n = 0; n < 11; n++) c.fillRect(x + 4 + n * 12, y + PX - 54, 3, 36)
    if (k > 0.55) { c.fillStyle = ['#c9514a', '#4d7fb0', '#e0b04c', '#f3efe6'][Math.floor(k * 97) % 4]; c.fillRect(x + 26 + k * 20, y + PX - 60, 26, 30) }
  } else {
    c.fillStyle = trim
    if (i % 4 === 3) c.fillRect(x + PX - 14, y, 14, PX)
    c.fillStyle = shade(tone, 0.62)
    c.fillRect(x + 24, y + 24, 74, 74)
    c.fillStyle = k > 0.5 ? '#36434f' : '#566773'
    c.fillRect(x + 29, y + 30, 64, 62)
    c.fillStyle = shade(tone, 1.1)
    c.fillRect(x + 59, y + 30, 4, 62)
    c.fillRect(x + 18, y + 16, 86, 9)
    if (k > 0.62) { c.fillStyle = '#d9d8d2'; c.fillRect(x + 34, y + 100, 36, 20); c.fillStyle = '#8d8d8a'; c.fillRect(x + 38, y + 104, 18, 12) }
  }
}, (c, x, y, k) => {
  if (k < 0.52) return
  c.fillStyle = k > 0.72 ? '#ffe2b0' : '#ffbe74'
  c.fillRect(x + 29, y + 30, 64, 60)
}, tone, { roughness: 0.85, metalness: 0 })

// Stone office towers at night: narrow windows in piers, and most floors still at work
export const offices = (glows: Glow[], tone: string, lit: number) => wall(glows, (c, x, y, _i, _j, k) => {
  c.fillStyle = shade(tone, 1.15)
  for (const o of [0, 43, 86]) c.fillRect(x + o, y, 12, PX)
  c.fillStyle = shade(tone, 0.4 + k * 0.2)
  for (const o of [14, 57, 100]) for (const q of [10, 74]) c.fillRect(x + o, y + q, 27, 44)
}, (c, x, y, k) => {
  let n = Math.floor(k * 9973)
  for (const q of [10, 74]) for (const o of [14, 57, 100]) {
    n = (n * 137 + 71) % 9973
    if (n / 9973 > lit) continue
    c.fillStyle = ['#ffd08a', '#ffe3b8', '#ffc06a', '#dfe8ff'][n % 4]
    c.fillRect(x + o, y + q, 27, 44)
  }
}, tone, { roughness: 0.75, metalness: 0.05 })

// Old plastered houses: green or brown shutters under small ledges, and rain marks.
const plaster = (glows: Glow[], tone: string, shutter: string) => wall(glows, (c, x, y, i, j, k) => {
  c.fillStyle = `rgba(60,40,20,${0.05 + k * 0.12})`
  c.fillRect(x + k * 60, y, 18 + k * 40, PX)
  if (j % 2 === 1 && i % 2 === 1 && k > 0.6) return
  const w = i % 3 === 1 ? 60 : 44
  const l = x + (PX - w) / 2
  c.fillStyle = shade(tone, 1.15)
  c.fillRect(l - 8, y + 20, w + 16, PX - 40)
  c.fillStyle = shutter
  c.fillRect(l, y + 28, w, PX - 54)
  c.fillStyle = 'rgba(0,0,0,.24)'
  for (let n = 0; n < 7; n++) c.fillRect(l + 3, y + 34 + n * 10, w - 6, 3)
  c.fillRect(l + w / 2 - 1, y + 28, 3, PX - 54)
  if (k < 0.4) { c.fillStyle = '#1f2226'; c.fillRect(l + 4, y + 32, w / 2 - 6, PX - 62) }
  c.fillStyle = shade(tone, 0.8)
  c.fillRect(l - 14, y + 14, w + 28, 9)
  c.fillStyle = 'rgba(0,0,0,.2)'
  c.fillRect(l - 14, y + 23, w + 28, 5)
}, (c, x, y, k) => {
  if (k < 0.5) return
  c.fillStyle = '#ffc27a'
  c.fillRect(x + 42, y + 32, 22, PX - 62)
}, tone, { roughness: 0.95, metalness: 0 })

// A block whose wall picture keeps its scale: `bay` wide and `floor` high for each window.
export const block = (w: number, h: number, d: number, m: THREE.Material, at: V3, bay = 1.15, floor = 0.95, turn = 0) => {
  const g = new THREE.BoxGeometry(w, h, d)
  const [uv, n] = [g.attributes.uv, g.attributes.normal]
  const slide = Math.floor(rand() * CELLS) / CELLS
  for (let i = 0; i < uv.count; i++) {
    const top = Math.abs(n.getY(i)) > 0.5
    const wide = Math.max(1, Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / bay))
    uv.setXY(i, top ? 0.001 : (uv.getX(i) * wide) / CELLS + slide, top ? 0.001 : (uv.getY(i) * Math.max(1, Math.round(h / floor))) / CELLS)
  }
  return mesh(g, m, [at[0], at[1] + h / 2, at[2]], [0, turn, 0])
}
const drum = (r: number, h: number, m: THREE.Material, at: V3, bay = 1.1, floor = 0.95) => {
  const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true)
  const uv = g.attributes.uv
  const n = Math.round((Math.PI * 2 * r) / bay / CELLS)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, n), (uv.getY(i) * Math.round(h / floor)) / CELLS)
  return mesh(g, m, [at[0], at[1] + h / 2, at[2]])
}
const pointed = (w: number, base: number, spring: number, top: number, cx = 0) => {
  const h = new THREE.Path()
  h.moveTo(cx - w, base).lineTo(cx - w, spring).bezierCurveTo(cx - w, spring + (top - spring) * 0.55, cx - w * 0.42, top - (top - spring) * 0.16, cx, top)
  h.bezierCurveTo(cx + w * 0.42, top - (top - spring) * 0.16, cx + w, spring + (top - spring) * 0.55, cx + w, spring).lineTo(cx + w, base).lineTo(cx - w, base)
  return h
}
const panel = (w: number, h: number, holes: readonly THREE.Path[], depth: number) => {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h).lineTo(-w / 2, h).lineTo(-w / 2, 0)
  s.holes.push(...holes)
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 })
}
// A wall with one pointed gateway cut out of its foot
const gateway = (w: number, h: number, half: number, spring: number, top: number, depth: number) => {
  const s = new THREE.Shape()
  const rise = top - spring
  s.moveTo(-w / 2, 0).lineTo(-half, 0).lineTo(-half, spring).bezierCurveTo(-half, spring + rise * 0.55, -half * 0.42, top - rise * 0.16, 0, top)
  s.bezierCurveTo(half * 0.42, top - rise * 0.16, half, spring + rise * 0.55, half, spring).lineTo(half, 0).lineTo(w / 2, 0).lineTo(w / 2, h).lineTo(-w / 2, h)
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 })
}
const dial = () => canvasTexture(256, 256, (c) => {
  c.fillStyle = '#fbf6ea'
  c.fillRect(0, 0, 256, 256)
  c.strokeStyle = c.fillStyle = '#1d1a17'
  c.lineWidth = 9
  c.beginPath(); c.arc(128, 128, 118, 0, 7); c.stroke()
  const hand = (a: number, r0: number, r1: number, w: number) => {
    c.lineWidth = w
    c.beginPath(); c.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); c.lineTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1); c.stroke()
  }
  for (let i = 0; i < 12; i++) hand((i * Math.PI) / 6, i % 3 ? 98 : 88, 110, i % 3 ? 5 : 9)
  hand(-0.95, -14, 58, 12)
  hand(0.9, -18, 90, 8)
})

const lettering = (text: string, back: string, ink: string, w = 512, h = 128) => new THREE.MeshStandardMaterial({
  roughness: 0.7,
  map: canvasTexture(w, h, (c) => {
    c.fillStyle = back
    c.fillRect(0, 0, w, h)
    c.strokeStyle = ink
    c.lineWidth = 5
    c.strokeRect(8, 8, w - 16, h - 16)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${h * 0.56}px Mukta, "Noto Sans Telugu", sans-serif`
    c.fillText(text, w / 2, h * 0.54, w - 50)
  }),
})

// Every city has one street that runs round its middle: along the platform, back between the buildings, and round again.
// Traffic drives round it in both directions, so nothing ever has to appear or vanish.
type Loop = { x0: number; x1: number; z0: number; z1: number; y: number }
const LOOPS: readonly Loop[] = [
  { x0: GAP - 40, x1: GAP + 42, z0: -9.9, z1: -36.2, y: 0.12 },
  { x0: GAP * 2 - 40, x1: GAP * 2 + 42, z0: -9.9, z1: -36.2, y: 0.12 },
  { x0: GAP * 3 - 32, x1: GAP * 3 + 40, z0: -9.9, z1: -25.6, y: 0.12 },
]
const WIDEST = 4.5
const bendOf = ({ z0, z1 }: Loop) => Math.min(WIDEST, (z0 - z1) / 2)
// A point on a loop, `off` to the outside of its middle line, and the way the road points there
const onLoop = (loop: Loop, u: number, off: number): [number, number, number] => {
  const { x0, x1, z0, z1 } = loop
  const TURN = bendOf(loop)
  const [w, h, arc] = [x1 - x0 - TURN * 2, z0 - z1 - TURN * 2, (TURN * Math.PI) / 2]
  let s = (((u % 1) + 1) % 1) * (2 * (w + h) + 4 * arc)
  const sides = [[x0 + TURN, z0, 1, 0, w], [x1, z0 - TURN, 0, -1, h], [x1 - TURN, z1, -1, 0, w], [x0, z1 + TURN, 0, 1, h]] as const
  for (const [x, z, dx, dz, long] of sides) {
    // The outside of the loop is on the right-hand side of someone who drives round it this way.
    if (s < long) return [x + dx * s - dz * off, z + dz * s + dx * off, Math.atan2(-dz, dx)]
    s -= long
    if (s < arc) {
      const a = s / TURN
      const [cx, cz] = [x + dx * long + dz * TURN, z + dz * long - dx * TURN]
      const [nx, nz] = [-dz * Math.cos(a) + dx * Math.sin(a), dx * Math.cos(a) + dz * Math.sin(a)]
      return [cx + nx * (TURN + off), cz + nz * (TURN + off), Math.atan2(-dz, dx) + a]
    }
    s -= arc
  }
  return [x0, z0, 0]
}
const around = (loop: Loop) => 2 * (loop.x1 - loop.x0 + loop.z0 - loop.z1) + bendOf(loop) * (Math.PI * 2 - 8)
const pave = (g: THREE.Group, loop: Loop, road: THREE.Material, line: THREE.Material, curb: THREE.Material) => {
  const n = 200
  const strip = (a: number, b: number, y: number, m: THREE.Material, from = 0, to = n) => {
    const pos: number[] = []
    for (let i = from; i < to; i++) {
      const [p, q, s, t] = [onLoop(loop, i / n, a), onLoop(loop, i / n, b), onLoop(loop, (i + 1) / n, b), onLoop(loop, (i + 1) / n, a)]
      for (const [x, z] of [p, q, s, p, s, t]) pos.push(x, y, z)
    }
    const o = new THREE.BufferGeometry()
    o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    o.computeVertexNormals()
    g.add(mesh(o, m))
  }
  strip(-2.7, 2.7, 0.12, road)
  for (const o of [-3.1, 2.7]) strip(o, o + 0.4, 0.2, curb)
  for (let i = 0; i < n; i += 4) strip(-0.06, 0.06, 0.135, line, i, i + 2)
}
// The raised railway that joins Ghaziabad and Noida. A train runs along each of its two tracks, from station to station.
const LIFT = 6.7
const LINE = -29
const [WEST, EAST] = [GAP * 0.6, GAP * 2.28]
function metro(scene: THREE.Scene) {
  const g = new THREE.Group()
  const grey = mat('#b9b5ac', 0.9)
  const pale = mat('#d2cec4', 0.85)
  for (let x = WEST; x < EAST; x += 27) {
    const long = Math.min(27, EAST - x)
    g.add(box(long, 0.75, 6.2, grey, [x + long / 2, LIFT - 0.5, LINE]), box(long, 0.25, 7.6, pale, [x + long / 2, LIFT - 0.1, LINE]))
    for (const o of [-3.7, 3.7]) g.add(box(long, 0.95, 0.18, pale, [x + long / 2, LIFT + 0.42, LINE + o]))
  }
  for (let x = WEST + 6; x < EAST; x += 13.5) {
    if (LOOPS.some((l) => Math.min(Math.abs(x - l.x0), Math.abs(x - l.x1)) < 4.2)) continue
    g.add(cyl(0.85, 0.95, LIFT, 16, grey, [x, LIFT / 2 - 1.4, LINE]), box(1.9, 0.9, 5.4, grey, [x, LIFT - 1.2, LINE]))
    for (const o of [-3.2, 3.2]) g.add(cyl(0.05, 0.07, 4.4, 6, '#7d8288', [x, LIFT + 2.2, LINE + o]), box(0.05, 0.05, 1.7, '#7d8288', [x, LIFT + 4.1, LINE + o * 0.72]))
  }
  for (const o of [-1.7, 1.7]) g.add(box(EAST - WEST, 0.03, 0.03, '#33363c', [(EAST + WEST) / 2, LIFT + 3.95, LINE + o]))
  // A long curved roof stands over each end of the line, so the trains go in under it.
  const skin = mat('#c3ccd1', 0.45, 0.4)
  skin.side = THREE.DoubleSide
  const rib = mat('#8f9aa1', 0.5, 0.4)
  const pane = mat('#2d4a5c', 0.15, 0.6)
  const teal = mat('#2f7f8a', 0.45, 0.2)
  for (const x of [WEST, EAST]) {
    const roof = new THREE.CylinderGeometry(5.9, 5.9, 34, 36, 1, true, -1.15, 2.3)
    g.add(mesh(roof, skin, [x, LIFT - 1.1, LINE], [0, 0, Math.PI / 2]))
    // Ribs, a strip of glass along the top, windows down the side and a hall underneath
    for (let k = -17; k <= 17; k += 3.4) g.add(mesh(new THREE.TorusGeometry(5.95, 0.12, 6, 28, 2.3), rib, [x + k, LIFT - 1.1, LINE], [0, Math.PI / 2, (Math.PI - 2.3) / 2]))
    g.add(box(33, 0.12, 1.7, pane, [x, LIFT + 4.72, LINE]), box(34, 0.3, 12.4, rib, [x, LIFT - 0.3, LINE]))
    for (const o of [-1, 1]) {
      g.add(box(34, 1.1, 0.25, teal, [x, LIFT + 0.35, LINE + o * 5.5]), box(34, 0.3, 0.3, pale, [x, LIFT + 1, LINE + o * 5.5]))
      for (let k = -15.3; k <= 15.4; k += 3.4) g.add(box(2.6, 2, 0.12, pane, [x + k, LIFT - 2.3, LINE + o * 4.75]))
    }
    g.add(box(34, 3.6, 9.4, pale, [x, LIFT - 2.2, LINE]))
    for (let k = -14; k <= 14; k += 7) for (const o of [-3.6, 3.6]) g.add(cyl(0.45, 0.5, LIFT, 14, grey, [x + k, LIFT / 2 - 2.6, LINE + o]))
    for (const k of [-1, 1]) g.add(box(0.2, 3.8, 9, mat('#20262c', 0.6), [x + k * 0.5, LIFT + 1.8, LINE]))
  }
  scene.add(bake(g))

  const rake = (tone: string, stripe: string, nose: number, cars: number) => {
    const t = new THREE.Group()
    const side = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.35, map: canvasTexture(1024, 192, (c) => {
      c.fillStyle = tone
      c.fillRect(0, 0, 1024, 192)
      c.fillStyle = stripe
      c.fillRect(0, 128, 1024, 34)
      c.fillRect(0, 0, 1024, 14)
      c.fillStyle = '#12181f'
      c.fillRect(20, 42, 984, 62)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = tone
        c.fillRect(118 + i * 232, 30, 74, 150)
        c.fillStyle = '#1c2530'
        c.fillRect(126 + i * 232, 42, 27, 70)
        c.fillRect(157 + i * 232, 42, 27, 70)
        c.fillStyle = stripe
        c.fillRect(118 + i * 232, 128, 74, 34)
      }
    }) })
    const plain = mat(tone, 0.35, 0.3)
    const dark = mat('#12181f', 0.2, 0.4)
    const L = 11
    for (let i = 0; i < cars; i++) {
      const x = (i - (cars - 1) / 2) * (L + 0.3)
      for (const k of [-1, 1]) t.add(mesh(new THREE.PlaneGeometry(L, 2.3), side, [x, 1.65, k * 1.32], [0, k > 0 ? 0 : Math.PI, 0]))
      t.add(box(L, 2.28, 2.6, plain, [x, 1.65, 0]), box(L - 0.4, 0.24, 2.2, plain, [x, 2.9, 0]), box(L * 0.5, 0.3, 1.5, '#9aa0a6', [x, 3.1, 0]), box(L - 1, 0.45, 1.9, '#2a2d33', [x, 0.3, 0]))
    }
    const end = ((cars - 1) / 2) * (L + 0.3) + L / 2
    const s = new THREE.Shape()
    s.moveTo(0, 0.5).lineTo(nose * 0.75, 0.5).quadraticCurveTo(nose * 1.05, 0.9, nose * 0.85, 1.4).lineTo(nose * 0.2, 2.8).lineTo(0, 2.95)
    for (const k of [-1, 1]) {
      const n = mesh(new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.2, bevelSegments: 3 }), plain, [k * end, 0, -k * 1.1], [0, k > 0 ? 0 : Math.PI, 0])
      const tilt = Math.atan2(nose * 0.65, 1.4)
      t.add(n, box(0.12, Math.hypot(nose * 0.65, 1.4) * 0.72, 1.9, dark, [k * (end + nose * 0.56 + 0.1), 2.12, 0], [0, 0, k * tilt]))
    }
    const made = bake(t)
    scene.add(made)
    return { made, half: end + nose }
  }
  // Namo Bharat trains are long and sharp-nosed; the city metro is short and blunt.
  const fast = rake('#e9ecec', '#2c8f9e', 2.6, 5)
  const city = rake('#d5dade', '#19a7b8', 0.7, 4)
  const run = (time: number, half: number, speed: number, phase: number) => {
    const [a, b] = [WEST - 6 + half * 0, EAST + 6]
    const long = b - a
    // Out, a wait under the roof, back, and a wait again
    const lap = (long / speed + 5) * 2
    const u = (((time + phase) % lap) + lap) % lap
    const back = u > lap / 2
    const k = clamp((u % (lap / 2)) / (long / speed))
    const eased = k * k * (3 - 2 * k) * 0.35 + k * 0.65
    return a + (back ? 1 - eased : eased) * long
  }
  return (t: number, time: number) => {
    const on = t > 0.25 && t < 2.9
    fast.made.visible = city.made.visible = on
    fast.made.position.set(run(time, fast.half, 17, 5), LIFT + 0.05, LINE - 1.75)
    city.made.position.set(run(time, city.half, 12, 22), LIFT + 0.05, LINE + 1.75)
  }
}

export function createCities(scene: THREE.Scene, glows: Glow[], light: boolean) {
  const blueGlass = glass(glows, '#3f6f96')
  const greenGlass = glass(glows, '#3d7a7c')
  const paleGlass = glass(glows, '#7e9fb5', '#dfe6ea')
  const darkGlass = glass(glows, '#2b3f58', '#6f7f8d')
  const cream = flats(glows, '#e6d6b8', '#a9583c')
  const peach = flats(glows, '#d9a784', '#f1e6d2')
  const white = flats(glows, '#e9e6de', '#5f7f96')
  const road = mat('#4c4a49', 0.95)
  const line = mat('#e8e2d0', 0.9)
  const tank = mat('#17181a', 0.6)
  const stoneWall = masonry('#e2cfae')

  // Roofs in these cities carry water tanks, a stair house and a low wall.
  const crown = (g: THREE.Group, x: number, y: number, z: number, w: number, d: number, tone: string) => {
    g.add(box(w + 0.12, 0.42, 0.14, tone, [x, y + 0.2, z + d / 2]), box(w + 0.12, 0.42, 0.14, tone, [x, y + 0.2, z - d / 2]), box(0.14, 0.42, d, tone, [x - w / 2, y + 0.2, z]), box(0.14, 0.42, d, tone, [x + w / 2, y + 0.2, z]))
    g.add(box(w * 0.34, 0.95, d * 0.4, tone, [x - w * 0.22, y + 0.47, z - d * 0.12]))
    if (w < 9) for (const o of [0.12, 0.32]) g.add(cyl(0.3, 0.32, 0.62, 12, tank, [x + w * o, y + 0.45, z + d * 0.05]), cyl(0.12, 0.3, 0.12, 12, tank, [x + w * o, y + 0.81, z + d * 0.05]))
  }
  const roads = new THREE.Group()
  for (const l of LOOPS) pave(roads, l, road, line, mat('#b7b0a3', 0.95))
  scene.add(bake(roads, false))
  // Tall blocks far behind, half lost in the haze
  const far = (g: THREE.Group, at: number, kinds: readonly THREE.Material[], count: number, tall: [number, number], z0: number, z1: number) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = [((i + rand() * 0.7) / count - 0.5) * 128, between(z0, z1)]
      const [w, h] = [between(5, 8), between(...tall)]
      const y = heightAt(at + x, z) - 1
      const m = kinds[i % kinds.length]
      g.add(block(w, h, w * 0.8, m, [x, y, z], 1.3, 1.15), box(w * 0.5, 1.3, w * 0.4, '#c8c0b2', [x, y + h + 0.6, z]))
    }
  }

  // Ghaziabad: the clock tower and lanes of the old town, a temple, a college, and grids of tall flats behind.
  const ghz = new THREE.Group()
  ghz.position.x = GAP
  const houses = [plaster(glows, '#e2b56c', '#3f6b52'), plaster(glows, '#c98a72', '#4a3a2c'), plaster(glows, '#9fbcb4', '#6b4a32'), plaster(glows, '#ece0c6', '#2f5f78'), plaster(glows, '#d79a9a', '#3d5a48')]
  const shops = [['मिठाई', '#b3261e', '#ffe9a8'], ['किताबें', '#1c4f8c', '#ffffff'], ['चाय', '#f2b32c', '#5a1a10'], ['कपड़े', '#1d6b4a', '#fff3c9'], ['दवाई', '#f6f3ea', '#b3261e']].map(([t, b, i]) => lettering(t, b, i))
  const house = (g: THREE.Group, x: number, z: number, w: number, h: number, i: number, set: readonly THREE.Material[], signs: readonly THREE.Material[]) => {
    const d = between(4.6, 5.8)
    g.add(block(w, h, d, set[i % set.length], [x, 0, z], 1.35, 1.75), box(w + 0.5, 0.14, d + 0.6, '#d8ccb6', [x, 2.35, z]))
    crown(g, x, h, z, w, d, ['#d9c7a4', '#c9b49a', '#e3dccb'][i % 3])
    // Balconies on the street side, with an awning and a painted sign below
    for (let y = 3.5; y < h - 1; y += 1.75) if ((i + Math.floor(y)) % 3) {
      g.add(box(w * 0.7, 0.12, 0.9, '#cdbf9f', [x, y - 0.55, z + d / 2 + 0.42]))
      for (let k = 0; k <= 9; k++) g.add(box(0.05, 0.62, 0.05, '#4b4b4b', [x - w * 0.35 + (k * w * 0.7) / 9, y - 0.2, z + d / 2 + 0.84]))
      g.add(box(w * 0.7, 0.06, 0.07, '#4b4b4b', [x, y + 0.12, z + d / 2 + 0.84]))
    }
    g.add(mesh(new THREE.PlaneGeometry(w * 0.86, 0.72), signs[i % signs.length], [x, 2.02, z + d / 2 + 0.34]), box(w * 0.86, 0.07, 1.3, ['#c8452e', '#2c6fa8', '#e0a02e', '#3d8a5a'][i % 4], [x, 1.5, z + d / 2 + 0.85], [0.28, 0, 0]))
  }
  ;([[-27.5, 6.6, 5.2], [-22.3, 8.6, 4.6], [-17.8, 5.6, 4], [-4.4, 7.2, 4.4], [9.4, 7.4, 4.2], [13.4, 5.8, 3.8], [-32.4, 7.6, 4.2]] as const).forEach(([x, h, w], i) => house(ghz, x, -16.6, w, h, i, houses, shops))
  ;([[-25, 9.4, 5], [-19.6, 7.4, 5], [-6.4, 9.8, 4.6], [11, 8.6, 5]] as const).forEach(([x, h, w], i) => house(ghz, x, -22.2, w, h, i + 2, houses, shops))
  // The clock tower
  const [gx, gz] = [0, 0]
  const clock = new THREE.Group()
  clock.position.set(3.7, 0, -17)
  clock.scale.setScalar(0.8)
  ghz.add(clock)
  const brick = mat('#a9472f', 0.9)
  const lime = mat('#f1e6cf', 0.8)
  const tower = (y: number, w: number, h: number, m: THREE.Material) => clock.add(box(w, h, w, m, [gx, y + h / 2, gz]))
  tower(0, 5, 0.7, lime)
  tower(0.7, 4.1, 5.1, brick)
  tower(5.8, 4.6, 0.32, lime)
  tower(6.1, 3.5, 3, brick)
  tower(9.1, 4, 0.3, lime)
  tower(9.4, 3.2, 2.9, lime)
  tower(12.3, 3.9, 0.34, lime)
  const face = new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.4, emissive: '#ffe2a8', emissiveIntensity: 0 })
  glows.push({ m: face, k: 0.7 })
  const [gate, slit] = [gateway(4.1, 5.1, 1.15, 2.5, 3.9, 0.35), panel(3.5, 3, [pointed(0.34, 0.6, 1.6, 2.2, -0.9), pointed(0.34, 0.6, 1.6, 2.2, 0), pointed(0.34, 0.6, 1.6, 2.2, 0.9)], 0.2)]
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const [s, c] = [Math.sin(a), Math.cos(a)]
    clock.add(mesh(gate, lime, [gx + s * 2.05, 0.7, gz + c * 2.05], [0, a, 0]), mesh(slit, lime, [gx + s * 1.75, 6.1, gz + c * 1.75], [0, a, 0]))
    clock.add(mesh(new THREE.PlaneGeometry(2.2, 3.8), mat('#2a1d18', 0.9), [gx + s * 2.07, 2.5, gz + c * 2.07], [0, a, 0]), mesh(new THREE.CircleGeometry(1.12, 40), face, [gx + s * 1.64, 10.85, gz + c * 1.64], [0, a, 0]), mesh(new THREE.TorusGeometry(1.16, 0.1, 8, 40), brick, [gx + s * 1.64, 10.85, gz + c * 1.64], [0, a, 0]))
    for (const o of [-1, 1]) clock.add(cyl(0.17, 0.19, 1.9, 12, lime, [gx + o * 1.35 * c + s * 1.35, 13.55, gz - o * 1.35 * s + c * 1.35]))
  }
  tower(14.5, 3.7, 0.26, lime)
  clock.add(lathe([[1.5, 0], [1.56, 0.4], [1.3, 1.1], [0.72, 1.65], [0.2, 1.95], [0.09, 2.3], [0.15, 2.45], [0.03, 2.9], [0, 3]], brick, [gx, 14.75, gz], 32))
  // The temple, with its curved spire and saffron flag
  const spire = (g: THREE.Group, x: number, z: number, r: number, h: number, base: number, m: THREE.Material) => {
    const rib: [number, number][] = []
    for (let i = 0; i <= 14; i++) rib.push([r * Math.pow(1 - i / 15.5, 0.62) * (i % 2 ? 0.955 : 1), base + (h * i) / 14])
    g.add(lathe(rib, m, [x, 0, z], 8))
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      g.add(lathe(rib.map(([p, y]) => [p * 0.42, base + (y - base) * 0.6] as const), m, [x + Math.sin(a) * r * 0.78, 0, z + Math.cos(a) * r * 0.78], 8))
    }
    const y = base + h
    g.add(cyl(r * 0.36, r * 0.36, 0.24, 20, m, [x, y + 0.1, z]), lathe([[0.1, 0], [0.24, 0.15], [0.28, 0.32], [0.1, 0.52], [0.05, 0.9], [0, 1]], mat('#e3b045', 0.28, 0.85), [x, y + 0.2, z], 16))
  }
  const temple = mat('#f0e4d4', 0.7)
  ghz.add(box(7.4, 0.8, 7.2, '#cdb89a', [-11.4, 0.4, -17.4]), box(5, 4, 5, temple, [-11.4, 2.6, -18.2]), box(5.5, 0.3, 5.5, '#c8553a', [-11.4, 4.7, -18.2]), box(4, 3.1, 2.6, temple, [-11.4, 2.3, -14.8]), box(4.5, 0.25, 3, '#c8553a', [-11.4, 3.95, -14.8]))
  spire(ghz, -11.4, -18.2, 2.4, 5.2, 4.8, temple)
  for (const o of [-1.6, -0.5, 0.5, 1.6]) ghz.add(cyl(0.14, 0.17, 2.7, 10, '#d9a441', [-11.4 + o, 2.1, -13.3]))
  // The college: long white floors with brick ends and a glass entrance
  const campus = wall(glows, (c, x, y, _i, _j, k) => {
    c.fillStyle = '#7e8f99'
    c.fillRect(x, y + 24, PX, 66)
    c.fillStyle = k > 0.5 ? '#2f4250' : '#45606e'
    c.fillRect(x + 5, y + 29, PX - 10, 56)
    c.fillStyle = '#c9c2b4'
    c.fillRect(x, y + 14, PX, 10)
    c.fillStyle = 'rgba(0,0,0,.18)'
    c.fillRect(x, y + 24, PX, 6)
    c.fillStyle = '#efe9dc'
    c.fillRect(x + PX / 2 - 3, y + 24, 6, 66)
  }, (c, x, y, k) => { if (k > 0.45) { c.fillStyle = '#ffe3b4'; c.fillRect(x + 5, y + 29, PX - 10, 56) } }, '#efe9dc', { roughness: 0.8, metalness: 0 })
  ghz.add(block(17, 7.6, 7, campus, [25.5, 0, -19], 1.4, 1.9), box(2.2, 9, 7.6, brick, [16.4, 4.5, -19]), box(2.2, 9, 7.6, brick, [34.6, 4.5, -19]), box(18.6, 0.4, 8, lime, [25.5, 7.8, -19]), block(5.4, 8.8, 2.2, paleGlass, [24.6, 0, -15], 0.9, 1.5), box(6, 0.4, 2.8, lime, [24.6, 9, -15]), box(8, 0.25, 4.4, lime, [24.6, 2.9, -13.6]))
  for (const o of [-3.4, 3.4]) ghz.add(cyl(0.2, 0.2, 2.9, 12, lime, [24.6 + o, 1.45, -11.9]))
  far(ghz, GAP, [cream, peach, white, cream], light ? 14 : 24, [17, 28], -98, -60)
  scene.add(bake(ghz))

  // Noida: glass offices along the raised metro, a round tower above them, one more on the way up, and the domed stone memorial by the river.
  const noi = new THREE.Group()
  noi.position.x = GAP * 2
  const cap = (x: number, y: number, z: number, w: number, d: number) => noi.add(box(w + 0.3, 0.5, d + 0.3, '#dfe3e4', [x, y + 0.2, z]), box(w * 0.5, 1.1, d * 0.45, '#aeb5b9', [x, y + 0.8, z]))
  for (const [x, z, w, h, d, m] of [[-31, -46, 10, 17, 8, greenGlass], [-18.5, -44, 9, 21, 8, blueGlass], [-7.4, -47, 8, 15.5, 8, paleGlass], [2.4, -44, 8.4, 19, 8, darkGlass], [30.5, -46, 10, 18.5, 8, blueGlass]] as const) {
    noi.add(block(w, h, d, m, [x, 0, z], 1.25, 1.15), box(w + 1, 1.7, d + 1, '#cfd3d2', [x, 0.8, z]))
    // Slim fins give the fronts depth.
    for (let k = 0; k <= 4; k++) noi.add(box(0.16, h, 0.5, '#e4e8e9', [x - w / 2 + (k * w) / 4, h / 2, z + d / 2 + 0.16]))
    cap(x, h, z, w, d)
  }
  // The round tower
  const [sx, sz] = [15.6, -45]
  noi.add(drum(4.6, 27, paleGlass, [sx, 0, sz], 1.2, 1.1), cyl(4.75, 4.75, 0.5, 48, '#dfe3e4', [sx, 27, sz]), drum(3.7, 4.4, blueGlass, [sx, 27.2, sz], 1.2, 1.1), cyl(3.85, 3.85, 0.4, 48, '#dfe3e4', [sx, 31.6, sz]), cyl(0.09, 0.14, 5, 8, '#9aa2a8', [sx, 34, sz]))
  for (let i = 0; i < 9; i++) noi.add(mesh(new THREE.TorusGeometry(4.68, 0.09, 6, 48), mat('#eef1f2', 0.4, 0.3), [sx, 3 + i * 2.9, sz], [Math.PI / 2, 0, 0]))
  // Offices in front of the metro line, low enough to leave it in view
  noi.add(block(11, 5.6, 6, greenGlass, [-2.6, 0, -17.5], 1.1, 1.1), block(9, 5, 6, blueGlass, [9.8, 0, -17.8], 1.1, 1.1))
  cap(-2.6, 5.6, -17.5, 11, 6)
  cap(9.8, 5, -17.8, 9, 6)
  const mall = lettering('SECTOR 18', '#15233f', '#ffffff')
  noi.add(block(17, 7.4, 8, white, [28.4, 0, -19], 1.5, 1.8), box(17.6, 0.5, 8.6, '#d5d9da', [28.4, 7.5, -19]), block(6, 8.8, 2, paleGlass, [23.6, 0, -14.6], 1, 1.4), mesh(new THREE.PlaneGeometry(8, 1.9), mall, [31.4, 6, -14.85]))
  // The memorial: a great ribbed dome on a pillared hall of rose-coloured stone
  const rose = masonry('#ffd9c4')
  const roseFlat = mat('#dcae96', 0.85)
  const mx = -18
  noi.add(box(17, 1.1, 9.6, roseFlat, [mx, 0.55, -17.6]), mesh(lay(new THREE.BoxGeometry(12, 4, 6.2), 5), rose, [mx, 3.1, -18]), box(13, 0.5, 7.4, roseFlat, [mx, 5.3, -18]))
  for (let i = 0; i < 9; i++) noi.add(cyl(0.26, 0.3, 3.9, 14, roseFlat, [mx - 6 + i * 1.5, 3.05, -14.6]))
  noi.add(cyl(3.1, 3.3, 1.5, 40, roseFlat, [mx, 6.2, -18]))
  const ribs: [number, number][] = Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * Math.PI * 0.5) * 3.2, Math.sin((i / 16) * Math.PI * 0.5) * 3.1])
  noi.add(lathe(ribs, roseFlat, [mx, 6.9, -18], 40))
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const t = new THREE.TorusGeometry(3.18, 0.07, 5, 14, Math.PI / 2)
    noi.add(mesh(t, mat('#b98268', 0.85), [mx, 6.9, -18], [0, a, 0]))
  }
  noi.add(lathe([[0.5, 0], [0.6, 0.25], [0.3, 0.5], [0.36, 0.8], [0.1, 1.1], [0, 1.9]], mat('#d9a441', 0.3, 0.8), [mx, 9.9, -18], 20))
  for (const o of [-6.6, 6.6]) noi.add(cyl(1.1, 1.2, 1, 24, roseFlat, [mx + o, 5.9, -16.6]), lathe(ribs.map(([r, y]) => [r * 0.36, y * 0.4] as const), roseFlat, [mx + o, 6.4, -16.6], 24))
  // One tower still being built: bare floors, columns and safety netting
  const raw = mat('#a7a29a', 0.95)
  const [bx, bz] = [-41, -45.5]
  for (let k = 0; k < 13; k++) {
    noi.add(box(8.4, 0.22, 7, raw, [bx, 1.4 + k * 1.45, bz]))
    if (k < 12) for (const a of [-3.8, -1.3, 1.3, 3.8]) for (const b of [-3.1, 3.1]) noi.add(box(0.34, 1.4, 0.34, raw, [bx + a, 2.1 + k * 1.45, bz + b]))
    if (k > 6 && k < 11) noi.add(box(8.6, 1.4, 0.05, '#3d8f6a', [bx, 2.1 + k * 1.45, bz + 3.6]))
  }
  const yellow = mat('#f2b41d', 0.5, 0.2)
  const HIGH = 25
  const kx = bx + 6.6
  for (let i = 0; i < HIGH; i++) noi.add(box(1.4, 0.08, 0.08, yellow, [kx, 0.6 + i, bz + 3], [0, 0, i % 2 ? 0.75 : -0.75]))
  for (const o of [-0.5, 0.5]) for (const q of [-0.5, 0.5]) noi.add(box(0.12, HIGH, 0.12, yellow, [kx + o, HIGH / 2, bz + 3 + q]))
  far(noi, GAP * 2, [blueGlass, white, darkGlass, cream, paleGlass], light ? 14 : 24, [18, 30], -96, -62)
  scene.add(bake(noi))
  const arm = new THREE.Group()
  arm.add(box(20, 0.14, 0.14, yellow, [6, 0, 0]), box(20, 0.14, 0.14, yellow, [6, 1, 0]), box(2, 1.4, 1, '#4a4d57', [-4.4, -0.3, 0]), box(1.2, 1.4, 1.2, yellow, [0, -0.8, 0.7]))
  for (let i = 0; i < 17; i++) arm.add(box(0.08, 1.3, 0.08, yellow, [-3.6 + i * 1.18, 0.5, 0], [0, 0, i % 2 ? 0.75 : -0.75]))
  const jib = bake(arm)
  jib.position.set(GAP * 2 + kx, HIGH, bz + 3)
  const load = new THREE.Group()
  load.add(box(0.05, 7, 0.05, '#2c2e36', [0, -3.5, 0]), box(2.4, 0.4, 1.1, '#8c4a36', [0, -7, 0]))
  load.position.set(12, 0, 0)
  jib.add(load)
  scene.add(jib)

  // Hyderabad: Charminar in the middle of its bazaar, granite boulders and the old fort, with the cable bridge and Cyber Towers behind.
  const hyd = new THREE.Group()
  hyd.position.x = GAP * 3
  const aged = new THREE.MeshStandardMaterial({ roughness: 0.92, map: canvasTexture(512, 512, (c) => {
    c.fillStyle = '#e3cfa8'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 520; i++) {
      const [x, y, r] = [noise(i * 1.7, 2) * 512, noise(i * 2.3, 8) * 512, 8 + noise(i, 5) * 40]
      const k = noise(i * 3.1, 11)
      c.fillStyle = k > 0.55 ? 'rgba(96,72,44,.07)' : 'rgba(255,244,214,.09)'
      c.beginPath(); c.ellipse(x, y, r * 0.5, r * 1.5, 0, 0, 7); c.fill()
    }
  }) })
  for (const t of [aged.map]) if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping
  const relief = mat('#f3e3c2', 0.85)
  const hollow = mat('#6d5338', 0.95)
  const char = new THREE.Group()
  char.position.set(1.6, 0, -18.4)
  char.scale.setScalar(0.67)
  const sides = (put: (a: number, s: number, c: number) => void) => { for (let i = 0; i < 4; i++) put((i * Math.PI) / 2, Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)) }
  const big = gateway(8, 8.2, 2.25, 3.9, 6.7, 0.8)
  const row = (n: number, gap: number, w: number, h: number) => panel(8, h, Array.from({ length: n }, (_, i) => pointed(w, h * 0.12, h * 0.5, h * 0.86, (i - (n - 1) / 2) * gap)), 0.35)
  const [first, second] = [row(7, 1.02, 0.36, 1.75), row(15, 0.48, 0.15, 1.15)]
  const hour = new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.4 })
  sides((a, s, c) => {
    const at = (o: number, y: number, along = 0): V3 => [s * o + c * along, y, c * o - s * along]
    const turn: V3 = [0, a, 0]
    char.add(mesh(big, aged, at(3.3, 0.4), turn), mesh(first, aged, at(3.65, 8.9), turn), mesh(second, aged, at(3.6, 11.05), turn))
    // Raised frames round the great arch
    char.add(mesh(gateway(6, 7.4, 2.45, 3.95, 6.95, 0.16), relief, at(4.1, 0.4), turn))
    char.add(box(8.6, 0.3, 0.9, relief, at(4.05, 8.7), turn), box(8.8, 0.16, 1.2, relief, at(4.1, 8.95), turn), box(8.5, 0.26, 0.8, relief, at(4.05, 10.8), turn), box(8.7, 0.3, 1, relief, at(4.05, 12.35), turn))
    char.add(box(7.2, 1.5, 0.05, hollow, at(3.2, 9.7), turn), box(7.2, 1, 0.05, hollow, at(3.2, 11.6), turn))
    for (let k = -9; k <= 9; k++) char.add(box(0.07, 0.62, 0.07, relief, at(4.42, 12.8, k * 0.42), turn))
    char.add(box(8, 0.12, 0.16, relief, at(4.42, 13.14), turn))
    char.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 32), relief, at(4.16, 7.72), [Math.PI / 2, 0, -a]), mesh(new THREE.CircleGeometry(0.44, 32), hour, at(4.24, 7.72), turn))
  })
  char.add(box(7.4, 0.3, 7.4, aged, [0, 8.6, 0]), box(7.4, 0.3, 7.4, aged, [0, 12.4, 0]), box(13, 0.45, 13, mat('#c4b295', 0.95), [0, 0.2, 0]), box(4.4, 1.5, 2.2, relief, [0, 13.3, -1.8]))
  const collar = (y: number, r: number): [number, number][] => [[r * 0.82, y - 0.34], [r * 0.95, y - 0.14], [r * 1.16, y], [r * 1.18, y + 0.16], [r * 1.12, y + 0.17], [r * 1.12, y + 0.52], [r * 1.06, y + 0.52], [r * 1.06, y + 0.18], [r * 0.8, y + 0.2]]
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    char.add(lathe([[1.12, 0], [1.12, 0.7], [0.92, 0.95], [0.9, 5.4], ...collar(5.9, 1), [0.84, 8.5], ...collar(8.9, 0.98), [0.8, 12], ...collar(12.4, 0.95), [0.66, 13.1], [0.63, 15.4], ...collar(15.7, 0.78), [0.52, 16.3], [0.5, 17]], aged, [x, 0.3, z], 28))
    // Upright petals hold each dome.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2
      char.add(mesh(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 1.7, 0.5), relief, [x + Math.sin(a) * 0.56, 17.5, z + Math.cos(a) * 0.56], [0, a, 0]))
    }
    char.add(lathe([[0.42, 0], [0.68, 0.3], [0.76, 0.62], [0.66, 1], [0.36, 1.36], [0.12, 1.6], [0.07, 1.9], [0.12, 2.02], [0.03, 2.4], [0, 2.5]], relief, [x, 17.3, z], 28))
  }
  hyd.add(char)
  const bazaar = [plaster(glows, '#ead9b4', '#2f6a62'), plaster(glows, '#d8b48c', '#5a3b28'), plaster(glows, '#bcd0c4', '#7a4630'), plaster(glows, '#e6b98e', '#31586e')]
  const telugu = [['ముత్యాలు', '#123f6b', '#ffffff'], ['గాజులు', '#a81f5c', '#ffe9a8'], ['బిర్యానీ', '#c4381f', '#fff1c4'], ['చాయ్', '#f0b02b', '#4a170e'], ['పుస్తకాలు', '#1d6b4a', '#ffffff']].map(([t, b, i]) => lettering(t, b, i))
  ;([[-26.4, 6.8, 5], [-21.4, 5.9, 4.6], [-16.8, 7.6, 4.2], [-12.2, 6.2, 4.4], [-7.6, 6.6, 4], [11.4, 6, 4.4], [16.9, 7.8, 4.2], [21.4, 6, 4.6], [26.2, 7.2, 4.6], [31.2, 6.3, 4.4]] as const).forEach(([x, h, w], i) => house(hyd, x, -16.8, w, h, i, bazaar, telugu))
  // Granite: rounded boulders in piles, the way they lie all round the city
  const granite = [mat('#a98f7a', 0.95), mat('#8f7868', 0.95), mat('#bca48c', 0.95)]
  const boulder = (x: number, y: number, z: number, r: number, i: number) => {
    const g = new THREE.IcosahedronGeometry(r, light ? 2 : 3)
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) {
      const n = 0.86 + noise((p.getX(k) / r) * 1.3 + i * 9, (p.getY(k) / r) * 1.3 + p.getZ(k) / r) * 0.28
      p.setXYZ(k, p.getX(k) * n * 1.2, p.getY(k) * n * 0.82, p.getZ(k) * n)
    }
    g.computeVertexNormals()
    hyd.add(mesh(g, granite[i % 3], [x, y, z], [0, i * 2, (i % 5) * 0.08]))
  }
  // The fort stands on a hill of rock, with its wall running down the side.
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4
    const q = Math.sqrt(i / 46)
    boulder(-37 + Math.cos(a) * q * 17, (1 - q) * 11.5 + 0.6, -42 + Math.sin(a) * q * 9, between(2, 3.6) * (1.15 - q * 0.35), i)
  }
  for (let i = 0; i < 9; i++) boulder(31 + between(-5, 6), between(0.4, 1), -33 + between(-3, 3), between(1, 2.4), i + 50)
  boulder(31, 3, -33, 1.9, 61)
  const rampart = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    hyd.add(mesh(lay(new THREE.BoxGeometry(w, h, d), 5), stoneWall, [x, y + h / 2, z]))
    for (let k = 0; k < Math.round(w / 0.85); k++) hyd.add(box(0.48, 0.55, d + 0.1, relief, [x - w / 2 + 0.45 + k * 0.85, y + h + 0.26, z]))
  }
  rampart(-37, 10.6, -42, 8, 4.2, 5)
  rampart(-37.6, 14.6, -42, 4.4, 2.4, 3.6)
  for (const [x, y] of [[-29.6, 7.6], [-24.6, 4], [-45, 7.6]] as const) rampart(x, y, -36, 5.6, 3.6, 1.4)
  for (const [x, y, r] of [[-32.6, 8.6, 1.6], [-41.4, 8.6, 1.6], [-22, 3.2, 1.7]] as const) hyd.add(cyl(r * 0.92, r * 1.12, 6.4, 20, stoneWall, [x, y + 2, -37]))
  // The cable bridge: two tall portals, and stays that fan out to the deck
  const [by, bzz] = [7.4, -62]
  const steel = mat('#e8eaec', 0.4, 0.3)
  hyd.add(box(190, 0.8, 7, mat('#b7bbbf', 0.7), [0, by, bzz]), box(190, 0.5, 0.2, steel, [0, by + 0.7, bzz + 3.5]))
  const up = new THREE.Vector3(0, 1, 0)
  for (const x of [-21, 25]) {
    for (const o of [-3.4, 3.4]) hyd.add(box(1.3, 27, 1.1, steel, [x, 12, bzz + o]))
    for (const y of [15, 24.6]) hyd.add(box(1.2, 1, 6.8, steel, [x, y, bzz]))
    for (let k = 1; k <= 9; k++) for (const side of [-1, 1]) for (const o of light ? [3.4] : [-3.4, 3.4]) {
      const [p, q] = [new THREE.Vector3(x, 14 + k * 1.2, bzz + o), new THREE.Vector3(x + side * k * 2.45, by + 0.4, bzz + o)]
      const c = mesh(new THREE.CylinderGeometry(0.06, 0.06, p.distanceTo(q), 5), steel)
      c.position.copy(p).add(q).multiplyScalar(0.5)
      c.quaternion.setFromUnitVectors(up, q.clone().sub(p).normalize())
      hyd.add(c)
    }
  }
  for (let x = -85; x <= 85; x += 17) hyd.add(cyl(0.8, 0.9, by, 12, mat('#b7bbbf', 0.7), [x, by / 2 - 1, bzz]))
  // Cyber Towers: a round building of ten floors with a pale band at each
  hyd.add(drum(7.2, 13, darkGlass, [35, 0, -48], 1.2, 1.3), cyl(7.5, 7.5, 0.7, 48, '#efe9df', [35, 13.2, -48]), cyl(3, 3, 1.6, 32, '#d9d2c6', [35, 14.2, -48]))
  for (let i = 0; i < 10; i++) hyd.add(cyl(7.34, 7.34, 0.4, 48, mat('#efe9df', 0.7), [35, 0.6 + i * 1.3, -48]))
  far(hyd, GAP * 3, [darkGlass, blueGlass, white, greenGlass, paleGlass], light ? 13 : 22, [18, 33], -100, -74)
  scene.add(bake(hyd))

  const rail = metro(scene)
  // Everyone keeps left, as they do in India. Ghaziabad has green and yellow autos, Hyderabad yellow ones with black hoods.
  const lane = (loop: Loop, off: number, speed: number, kinds: readonly Kind[]): Lane => ({ off, speed, kinds, at: (u, o) => onLoop(loop, u, o), long: around(loop), y: loop.y + 0.02 })
  const both = (loop: Loop, speed: number, kinds: readonly Kind[], gap = 1.35) => [lane(loop, -gap, speed, kinds), lane(loop, gap, -speed * 0.9, [...kinds.slice(3), ...kinds.slice(0, 3)])]
  const north = traffic(scene, [
    ...both(LOOPS[0], 5.6, ['green', 'hatch', 'bike', 'sedan', 'green', 'bike', 'suv', 'hatch', 'green']),
    ...both(LOOPS[1], 7.5, ['sedan', 'suv', 'hatch', 'bike', 'sedan', 'hatch', 'suv', 'green', 'sedan', 'hatch']),
  ])
  const south = traffic(scene, both(LOOPS[2], 5, ['auto', 'bike', 'auto', 'hatch', 'auto', 'bike', 'sedan', 'auto']))
  const span: Loop = { x0: GAP * 3 - 88, x1: GAP * 3 + 88, z0: bzz + 1.8, z1: bzz - 1.8, y: by + 0.4 }
  const bridge = traffic(scene, [lane(span, 0, 10, ['sedan', 'hatch', 'suv', 'sedan', 'hatch', 'sedan', 'suv', 'hatch', 'sedan', 'hatch', 'suv', 'sedan', 'hatch', 'sedan'])])
  // The temple's flag
  const cloth = new THREE.PlaneGeometry(1.7, 0.8, 10, 1).translate(0.85, 0, 0)
  const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ color: '#f07a1e', side: THREE.DoubleSide, roughness: 0.8 }))
  flag.position.set(GAP - 11.36, 12.1, -18.2)
  const rest = cloth.attributes.position.clone()
  if (cloth.attributes.position instanceof THREE.BufferAttribute) cloth.attributes.position.setUsage(THREE.DynamicDrawUsage)
  scene.add(flag)

  return (t: number, time: number) => {
    rail(t, time)
    north(time, t > 0.3 && t < 2.75)
    south(time, t > 2.3 && t < 3.7)
    bridge(time, t > 2.3 && t < 3.7)
    jib.rotation.y = -0.5 + Math.sin(time * 0.16) * 0.6
    load.position.y = Math.sin(time * 0.3) * 1.2
    flag.visible = Math.abs(t - 1) < 0.8
    if (flag.visible) {
      const p = cloth.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = rest.getX(i)
        p.setXYZ(i, x, rest.getY(i) * (1 - x * 0.4) - x * 0.12, Math.sin(time * 6 - x * 4) * 0.16 * x)
      }
      p.needsUpdate = true
    }
  }
}
