import * as THREE from 'three'
import { GAP, LAST, bake, box, canvasTexture, clamp, cyl, lathe, mat, mesh, noise, trackZ, type V3 } from './kit'
import { block, flats, glass } from './cities'
import { TEA, heightAt } from './land'
import type { Glow } from './places'
import { masonry } from './surfaces'

// The first and the last view: tea gardens below the Himalayas at dawn, and San Francisco Bay.

// Banks of morning mist that lie in the valleys and slide past very slowly
function mist(scene: THREE.Scene, banks: readonly (readonly [x: number, y: number, z: number, w: number, h: number])[]) {
  const map = canvasTexture(512, 128, (c) => {
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [40 + noise(i * 3.1, 1) * 432, 64 + (noise(i * 1.7, 9) - 0.5) * 50, 18 + noise(i * 2.3, 4) * 34]
      const k = Math.min(1, Math.min(x - r, 512 - x - r) / 60 + 1)
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,255,255,${0.16 * clamp(k)})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 128)
    }
  })
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0.55 })
  const all = banks.map(([x, y, z, w, h]) => {
    const o = mesh(new THREE.PlaneGeometry(w, h), m, [x, y, z])
    scene.add(o)
    return { o, x }
  })
  return (on: boolean, time: number, tone: THREE.Color) => {
    m.color.copy(tone).lerp(WHITE, 0.35)
    all.forEach(({ o, x }, i) => { o.visible = on; o.position.x = x + Math.sin(time * 0.03 + i * 2) * 7 })
  }
}
const WHITE = new THREE.Color('#ffffff')

function gardens(scene: THREE.Scene, light: boolean) {
  // Tea bushes stand in long hedges that follow the slope.
  const g = new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.86 + noise(p.getX(i) * 3 + 5, p.getZ(i) * 3 + p.getY(i) * 2) * 0.28
    p.setXYZ(i, p.getX(i) * k, Math.pow(p.getY(i), 0.6) * k, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  const at: { x: number; y: number; z: number; s: number; tone: number }[] = []
  const [dx, dz] = light ? [1.35, 1.8] : [0.96, 1.42]
  for (let row = 0; row < (light ? 24 : 33); row++) for (let x = TEA.x0; x < TEA.x1; x += dx) {
    const z = -9.6 - row * dz + Math.sin(x * 0.06 + row * 0.13) * 1.5 + Math.sin(x * 0.021) * 3
    // Paths between the plots, room for the bungalow, and clear ground beside the line
    if (z > -8.4 || Math.abs(((x + z * 0.4 + 400) % 23) - 11.5) < 1 || Math.hypot(x + 21, z + 24) < 6.5 || z > trackZ(x) - 7.6) continue
    if (Math.abs(x) > 34 && noise(x * 0.07, z * 0.07) < 0.3) continue
    at.push({ x, z, y: heightAt(x, z), s: 0.86 + noise(x * 3, z * 5) * 0.3, tone: noise(x * 1.7, z * 2.3) })
  }
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85 }), at.length)
  const d = new THREE.Object3D()
  const [deep, fresh, c] = [new THREE.Color('#2f5a1f'), new THREE.Color('#86b03a'), new THREE.Color()]
  at.forEach(({ x, y, z, s, tone }, i) => {
    d.position.set(x, y - 0.12, z)
    d.rotation.y = tone * 6
    d.scale.set(0.66 * s * (light ? 1.35 : 1), 0.6 * s, 0.5 * s * (light ? 1.2 : 1))
    d.updateMatrix()
    m.setMatrixAt(i, d.matrix)
    m.setColorAt(i, c.copy(deep).lerp(fresh, 0.2 + tone * 0.75))
  })
  m.receiveShadow = true
  m.computeBoundingSphere()
  const all = new THREE.Group()
  // A planter's bungalow with a red tin roof
  const home = new THREE.Group()
  home.position.set(-21, heightAt(-21, -24) + 0.1, -24)
  home.rotation.y = 0.22
  const roof = (w: number, dd: number, h: number, y: number) => {
    const o = new THREE.ConeGeometry(1, h, 4, 1).rotateY(Math.PI / 4).scale(w * 0.7071, 1, dd * 0.7071)
    return mesh(o.toNonIndexed(), red, [0, y + h / 2, 0])
  }
  const red = mat('#a83a26', 0.6)
  red.flatShading = true
  const cream = mat('#f3ead6', 0.85)
  home.add(box(8.4, 0.9, 6, masonry('#b9b2a4'), [0, 0, 0]), box(6.6, 2.5, 4.2, cream, [0, 1.7, -0.3]), roof(9.4, 7, 1.1, 2.85), roof(7, 4.6, 1.7, 3.2), box(0.6, 1.6, 0.6, '#8d4a35', [1.8, 4.4, -0.6]))
  for (let i = 0; i < 6; i++) home.add(cyl(0.08, 0.08, 2.5, 8, '#ffffff', [-3.8 + i * 1.52, 1.7, 2.7]))
  home.add(box(8, 0.08, 0.08, '#ffffff', [0, 1.15, 2.7]))
  for (const x of [-2.2, -0.75, 0.75, 2.2]) home.add(box(0.8, 1.4, 0.08, '#35513f', [x, 1.75, 1.82]), box(0.6, 1.1, 0.1, '#1d2a30', [x, 1.8, 1.83]))
  all.add(home)
  // Prayer flags on lines between tall poles
  const COLORS = ['#2a5fb4', '#f4f1e6', '#c8372d', '#2f8f4e', '#eab82a']
  const flags: V3[] = []
  for (const [x0, z0, x1, z1, high] of [[17.5, -12.5, 34, -19, 6.2], [17.5, -12.5, 27, -29, 6.2], [-43, -17, -29.5, -14, 5.6]] as const) {
    const [ya, yb] = [heightAt(x0, z0) + high, heightAt(x1, z1) + high * 0.8]
    for (const [x, z, y] of [[x0, z0, ya], [x1, z1, yb]] as const) all.add(cyl(0.05, 0.09, high + 1, 8, '#5d4532', [x, y - high / 2 + 0.3, z]))
    for (let i = 0; i <= 22; i++) {
      const u = i / 22
      const q: V3 = [x0 + (x1 - x0) * u, ya + (yb - ya) * u - 2.1 * 4 * u * (1 - u) * 0.62, z0 + (z1 - z0) * u]
      flags.push(q)
    }
  }
  const cloth = new THREE.PlaneGeometry(0.6, 0.52, 3, 1).translate(0, -0.26, 0)
  const linen = new THREE.InstancedMesh(cloth, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), flags.length)
  flags.forEach((_, i) => linen.setColorAt(i, c.set(COLORS[i % 5])))
  linen.frustumCulled = false
  const still = bake(all)
  scene.add(m, still, linen)
  return (t: number, time: number) => {
    const on = t < 0.95
    m.visible = still.visible = linen.visible = on
    if (!on) return
    flags.forEach(([x, y, z], i) => {
      d.position.set(x, y, z)
      d.scale.setScalar(1)
      d.rotation.set(0.25 + Math.sin(time * 3.1 + i * 0.9) * 0.4, (Math.floor(i / 23) === 1 ? 1.05 : 0.35) + Math.sin(time * 1.7 + i) * 0.15, Math.sin(time * 2.3 + i * 1.3) * 0.08)
      d.updateMatrix()
      linen.setMatrixAt(i, d.matrix)
    })
    linen.instanceMatrix.needsUpdate = true
  }
}

function bay(scene: THREE.Scene, glows: Glow[]) {
  const X = GAP * LAST
  const all = new THREE.Group()
  const orange = mat('#c23a22', 0.55, 0.1)
  // The Golden Gate Bridge: two stepped towers, a deck on hangers, and cables that swoop from tower to tower
  const [Z, DECK, TOP, A, B] = [-85, 5.6, 29, X - 12.5, X + 31]
  const SEA = -2.3
  for (const x of [A, B]) {
    all.add(box(4.6, 3.4, 9.4, '#a8a196', [x, SEA + 0.6, Z]))
    const tiers = [[SEA + 2, DECK, 2.3], [DECK, 13, 2], [13, 19, 1.75], [19, 24.5, 1.5], [24.5, TOP, 1.25]] as const
    for (const [y0, y1, w] of tiers) for (const o of [-2.9, 2.9]) {
      all.add(box(w, y1 - y0, w * 0.82, orange, [x, (y0 + y1) / 2, Z + o]))
      for (const k of [-1, 1]) all.add(box(w * 0.3, y1 - y0, w * 0.96, orange, [x + k * w * 0.26, (y0 + y1) / 2, Z + o]))
    }
    for (const [y, h] of [[13, 1.7], [19, 1.5], [24.5, 1.3], [TOP - 0.6, 1.5]] as const) all.add(box(1.3, h, 5.6, orange, [x, y, Z]), box(1.5, 0.22, 5.8, orange, [x, y - h / 2, Z]))
    for (const k of [-1, 1]) all.add(box(0.4, 9, 0.4, orange, [x, (SEA + DECK) / 2 + 0.6, Z], [k * 0.72, 0, 0]))
  }
  const [WEST, EAST] = [X - 78, X + 96]
  all.add(box(EAST - WEST, 0.5, 6.4, orange, [(WEST + EAST) / 2, DECK, Z]), box(EAST - WEST, 0.12, 5.6, '#4a4b50', [(WEST + EAST) / 2, DECK + 0.3, Z]))
  for (const o of [-3.2, 3.2]) all.add(box(EAST - WEST, 0.14, 0.14, orange, [(WEST + EAST) / 2, DECK - 1.5, Z + o]), box(EAST - WEST, 0.1, 0.1, orange, [(WEST + EAST) / 2, DECK + 0.95, Z + o]))
  for (let x = WEST, i = 0; x < EAST; x += 2.2, i++) all.add(box(0.12, 2.6, 0.12, orange, [x + 1.1, DECK - 0.85, Z + 3.2], [0, 0, i % 2 ? 0.95 : -0.95]))
  const sag = (x: number) => {
    if (x < A) return DECK + 1 + (TOP - DECK - 1) * Math.pow(clamp((x - (A - 40)) / 40), 1.25)
    if (x > B) return DECK + 1 + (TOP - DECK - 1) * Math.pow(clamp((B + 40 - x) / 40), 1.25)
    const u = (x - (A + B) / 2) / ((B - A) / 2)
    return DECK + 1.6 + (TOP - DECK - 1.6) * u * u
  }
  for (const o of [-2.9, 2.9]) {
    const points = Array.from({ length: 125 }, (_, i) => { const x = A - 40 + (i / 124) * (B - A + 80); return new THREE.Vector3(x, sag(x), Z + o) })
    all.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.24, 6), orange))
    for (let x = A - 38; x < B + 38; x += 1.9) if (Math.abs(x - A) > 1.2 && Math.abs(x - B) > 1.2 && sag(x) - DECK > 1) all.add(box(0.07, sag(x) - DECK, 0.07, orange, [x, (sag(x) + DECK) / 2, Z + o]))
  }
  for (const x of [A - 26, A - 40, A - 54, B + 26, B + 40, B + 54]) all.add(box(1.6, 9, 6, '#b9b2a6', [x, 1.2, Z]))
  // Rocky headlands where the bridge meets the land
  const cliff = mat('#6d6a45', 0.95)
  for (const [x, z, a, b, h] of [[-88, -96, 38, 26, 16], [-62, -104, 26, 18, 10], [106, -96, 46, 26, 13], [84, -106, 26, 18, 8]] as const) {
    const g = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = 0.78 + noise(p.getX(i) * 3.4 + x, p.getZ(i) * 3.4 + p.getY(i) * 3) * 0.44
      p.setXYZ(i, p.getX(i) * a * k, Math.max(0, p.getY(i)) * h * k, p.getZ(i) * b * k)
    }
    g.computeVertexNormals()
    all.add(mesh(g, cliff, [X + x, SEA - 0.4, z]))
  }

  // The city across the water: the pyramid, the tall rounded tower and the hills of houses between them
  const walls = [glass(glows, '#5f7f95'), flats(glows, '#d9cdb8', '#f2ebdd'), glass(glows, '#8a96a0', '#d9dde0'), flats(glows, '#c7a48c', '#efe3d2')]
  const land = mesh(new THREE.SphereGeometry(1, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(74, 4.4, 20), mat('#7a7657', 0.95), [X + 42, SEA - 0.2, -140])
  all.add(land)
  for (let i = 0; i < 58; i++) {
    const x = -22 + noise(i * 3.7, 2) * 128
    const z = -150 + noise(i * 5.1, 8) * 24
    const heart = Math.exp(-(((x - 22) / 26) ** 2))
    const h = 3.2 + noise(i * 7.7, 3) * 5 + heart * (3 + noise(i * 2.9, 6) * 11)
    all.add(block(2.6 + noise(i, 4) * 2, h, 2.6 + noise(i, 9) * 1.6, walls[i % 4], [X + x, 0.8 * (1 - ((x - 42) / 74) ** 2) * 2, z], 0.8, 0.8, noise(i, 1) - 0.5))
  }
  const pale = mat('#ece7dc', 0.6)
  all.add(mesh(new THREE.ConeGeometry(3.4, 25, 4).rotateY(Math.PI / 4), pale, [X + 9, 13.4, -132]), box(0.5, 9, 4.6, pale, [X + 9, 10, -132]))
  all.add(lathe([[3, 0], [3, 15], [2.8, 19.5], [2.2, 23], [1.3, 25.2], [0, 25.6]], mat('#9fb4c4', 0.2, 0.5), [X + 25, 1.5, -134], 28))
  // Coit Tower on its hill
  all.add(mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(9, 5, 6), mat('#5c6b3c', 0.95), [X - 9, 0, -126]), cyl(0.95, 1, 6.4, 20, pale, [X - 9, 8, -126]), cyl(1.05, 1.05, 0.9, 20, pale, [X - 9, 10.9, -126]))

  // Alcatraz, with its cell house and lighthouse
  const isle = new THREE.Group()
  isle.position.set(X + 13.5, SEA, -62)
  const crag = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2)
  const q = crag.attributes.position
  for (let i = 0; i < q.count; i++) {
    const k = 0.86 + noise(q.getX(i) * 4 + 9, q.getZ(i) * 4) * 0.28
    q.setXYZ(i, q.getX(i) * 8.6 * k, Math.min(2.5, Math.max(0, q.getY(i)) * 3.4 * k), q.getZ(i) * 4 * k)
  }
  crag.computeVertexNormals()
  isle.add(mesh(crag, mat('#7c7359', 0.95)), box(7, 1.5, 2, mat('#e6dcc6', 0.8), [-0.6, 3.1, 0]), box(7.3, 0.16, 2.2, mat('#b5a88f', 0.8), [-0.6, 3.9, 0]), box(1.6, 1.1, 1.4, mat('#d8ccb2', 0.8), [4.6, 2.7, 0.6]))
  for (let i = 0; i < 9; i++) isle.add(box(0.34, 0.75, 0.06, '#3b434a', [-3.7 + i * 0.78, 3.15, 1.02]))
  const beam = new THREE.MeshStandardMaterial({ color: '#fff4d8', emissive: '#ffd98a', emissiveIntensity: 1.4 })
  isle.add(cyl(0.3, 0.42, 3.4, 14, mat('#f4efe4', 0.7), [3.3, 4.2, 0]), cyl(0.24, 0.24, 0.4, 12, beam, [3.3, 6.1, 0]), cyl(0.05, 0.34, 0.3, 12, '#3a3d42', [3.3, 6.45, 0]), cyl(0.9, 0.9, 1.5, 12, mat('#b9ae98', 0.8), [-5, 3.4, 0.2]))
  all.add(isle)

  // Painted ladies: a row of tall wooden houses with bay windows and steep gables
  const trim = mat('#fdf8ec', 0.75)
  const dark = mat('#27323b', 0.2, 0.3)
  const ROW = ['#7fa3b8', '#e3c77c', '#c98f7c', '#9db58a', '#b9a3c4', '#d9b48f']
  ROW.forEach((tone, i) => {
    const h = new THREE.Group()
    const x = -34.5 + i * 3.5
    h.position.set(X + x, heightAt(X + x, -15) - 0.2, -15)
    h.scale.y = 0.86
    const wood = mat(tone, 0.85)
    h.add(box(3.2, 6, 6, wood, [0, 3, 0]), box(3.36, 0.24, 6.2, trim, [0, 3.35, 0]), box(3.4, 0.28, 6.3, trim, [0, 6.05, 0]))
    const gable = new THREE.Shape()
    gable.moveTo(-1.6, 0).lineTo(1.6, 0).lineTo(0, 2.3)
    h.add(mesh(new THREE.ExtrudeGeometry(gable, { depth: 5.9, bevelEnabled: false }), wood, [0, 6.1, -2.95]))
    const pitch = Math.atan2(2.3, 1.6)
    for (const k of [-1, 1]) {
      h.add(box(3, 0.14, 6.5, mat('#5b5a5e', 0.8), [k * 0.86, 7.32, 0], [0, 0, -k * pitch]), box(2.95, 0.24, 0.16, trim, [k * 0.86, 7.3, 3.2], [0, 0, -k * pitch]))
    }
    // The bay window climbs two floors.
    for (const [y, tall] of [[0.95, 2.1], [3.6, 2.2]] as const) {
      h.add(cyl(1.02, 1.02, tall, 6, wood, [-0.45, y + tall / 2, 2.95], [0, Math.PI / 6, 0]), cyl(1.12, 1.12, 0.16, 6, trim, [-0.45, y + tall, 2.95], [0, Math.PI / 6, 0]), cyl(1.1, 1.1, 0.14, 6, trim, [-0.45, y, 2.95], [0, Math.PI / 6, 0]))
      for (const a of [-1, 0, 1]) {
        const r = 0.9
        h.add(box(0.7, tall * 0.62, 0.08, trim, [-0.45 + Math.sin((a * Math.PI) / 3) * r, y + tall * 0.52, 2.95 + Math.cos((a * Math.PI) / 3) * r], [0, (a * Math.PI) / 3, 0]), box(0.54, tall * 0.52, 0.1, dark, [-0.45 + Math.sin((a * Math.PI) / 3) * r, y + tall * 0.52, 2.95 + Math.cos((a * Math.PI) / 3) * r], [0, (a * Math.PI) / 3, 0]))
      }
    }
    h.add(box(0.85, 1.9, 0.1, trim, [1, 2, 3.02]), box(0.64, 1.7, 0.12, mat(i % 2 ? '#7a2b24' : '#2d4a3b', 0.5), [1, 1.95, 3.03]), box(0.8, 1.3, 0.1, trim, [1, 4.7, 3.02]), box(0.62, 1.12, 0.12, dark, [1, 4.7, 3.03]))
    h.add(box(0.8, 1, 0.1, trim, [0, 7, 3.0]), box(0.6, 0.8, 0.12, dark, [0, 7, 3.01]), mesh(new THREE.ConeGeometry(0.09, 0.7, 6), trim, [0, 8.6, 3.1]))
    for (let s = 0; s < 4; s++) h.add(box(0.95, 0.24, 0.3, '#c9c0b0', [1, 0.9 - s * 0.22, 3.2 + s * 0.3]))
    all.add(h)
  })
  // The street in front of them, with rails for the cable car
  const y0 = 0.16
  all.add(box(58, 0.1, 2.5, '#55565b', [X - 14, y0, -9]), box(58, 0.16, 0.5, '#bdb6a8', [X - 14, y0 + 0.02, -10.5]))
  for (const o of [-0.55, 0, 0.55]) all.add(box(58, 0.03, o ? 0.09 : 0.05, '#8d9196', [X - 14, y0 + 0.07, -9 + o]))
  const still = bake(all)
  scene.add(still)

  const car = new THREE.Group()
  const [maroon, straw, timber] = [mat('#7d1f1c', 0.4), mat('#eadfc2', 0.6), mat('#a8743c', 0.6)]
  car.add(box(6.6, 0.24, 1.7, '#22252a', [0, 0.55, 0]), box(6.8, 0.55, 1.72, maroon, [0, 0.92, 0]), box(3, 1.2, 1.62, dark, [-1.7, 1.75, 0]), box(3.1, 0.12, 1.7, straw, [-1.7, 1.22, 0]), box(7, 0.18, 1.95, straw, [0, 2.45, 0]), box(5.6, 0.24, 1, maroon, [0, 2.64, 0]))
  for (const x of [-3.2, -2.45, -1.7, -0.95, -0.2, 0.9, 2, 3.2]) for (const o of [-0.8, 0.8]) car.add(box(0.12, 1.3, 0.1, x < 0 ? straw : timber, [x, 1.8, o]))
  for (const o of [-0.45, 0.45]) car.add(box(2.7, 0.14, 0.5, timber, [1.6, 1.24, o]), box(2.7, 0.5, 0.08, timber, [1.6, 1.5, o * 0.35]))
  for (const x of [-2.3, -1.4, 1.4, 2.3]) for (const o of [-0.6, 0.6]) car.add(cyl(0.3, 0.3, 0.12, 14, '#2a2d32', [x, 0.32, o], [Math.PI / 2, 0, 0]))
  car.add(cyl(0.16, 0.16, 0.08, 14, beam, [3.42, 1, 0], [0, 0, Math.PI / 2]), box(2.2, 0.32, 0.05, straw, [-1.2, 0.95, 0.87]))
  const tram = bake(car)
  scene.add(tram)
  return (t: number, time: number) => {
    still.visible = t > 5.9
    tram.visible = t > 6.3
    if (!tram.visible) return
    // Along the row, a wait, and back again
    const u = (time / 15) % 2
    const k = clamp((u < 1 ? u : 2 - u) * 1.25 - 0.125)
    tram.position.set(X - 38 + k * k * (3 - 2 * k) * 48, y0 + 0.05, -9)
  }
}

export function createViews(scene: THREE.Scene, glows: Glow[], light: boolean) {
  const tea = gardens(scene, light)
  const sf = bay(scene, glows)
  const X = GAP * LAST
  const hills = mist(scene, [[-60, 9, -100, 130, 16], [30, 7.5, -98, 120, 14], [-10, 14, -106, 150, 15]])
  const fog = mist(scene, [[X - 30, 0.8, -79, 70, 9], [X + 40, 1.4, -78, 80, 10], [X + 6, 4.5, -92, 130, 11], [X + 70, 9, -100, 90, 12]])
  return (t: number, time: number, tone: THREE.Color) => {
    tea(t, time)
    sf(t, time)
    hills(t < 0.9, time, tone)
    fog(t > 6.4, time, tone)
  }
}
