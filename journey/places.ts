import * as THREE from 'three'
import { COLUMNS, MID, TICK, type Book } from './engine'
import { GAP, LAST, bake, between, box, canvasTexture, finely, clamp, cyl, mat, mesh, ramp, rand } from './kit'
import { createCities } from './cities'
import { createFar } from './far'
import { createHarbour, MIRRORED } from './harbour'
import { createViews } from './views'
import { lay, masonry } from './surfaces'
import { fireworks, kites, pages, pigeons, rise } from './life'

// The eight places the train visits.

export type Glow = { m: THREE.MeshStandardMaterial; k: number }
export type Sign = { name: string; local: string }

const BRICK = '#a9452f'

function board({ name, local }: Sign, x: number, z: number) {
  const g = new THREE.Group()
  const face = canvasTexture(1024, 420, (c) => {
    c.fillStyle = '#f7c81e'
    c.fillRect(0, 0, 1024, 420)
    c.fillStyle = '#17150f'
    c.textAlign = 'center'
    c.font = '800 128px Mukta, "Noto Sans Telugu", sans-serif'
    c.fillText(local, 512, 176, 900)
    c.font = '800 150px Mukta, sans-serif'
    c.fillText(name, 512, 338, 900)
  })
  g.add(box(5.7, 2.45, 0.16, '#17150f', [0, 3.6, 0]), mesh(new THREE.PlaneGeometry(5.5, 2.25), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }), [0, 3.6, 0.09]))
  for (const o of [-2.2, 2.2]) g.add(cyl(0.09, 0.09, 4.4, 8, '#17150f', [o, 2.2, -0.14]))
  g.position.set(x, 0.85, z)
  g.scale.setScalar(0.86)
  g.traverse((o) => (o.castShadow = true))
  return g
}

export function createPlaces(scene: THREE.Scene, signs: readonly Sign[], light: boolean, waves: THREE.Texture) {
  const glows: Glow[] = []
  // Platforms
  const platforms = new THREE.Group()
  const wallStone = masonry('#cfcac0')
  for (let i = 0; i <= LAST; i++) {
    const x = i * GAP
    // A stone wall with a paved top, a pale edge and a yellow line. The track beside it is dead straight.
    platforms.add(mesh(lay(new THREE.BoxGeometry(36, 1.3, 3.55), 5), wallStone, [x + 2, 0.2, -4.12]), box(36.1, 0.1, 3.3, mat('#8d877e', 0.95), [x + 2, 0.86, -4.3]))
    platforms.add(box(36.2, 0.14, 0.62, mat('#c9c2b4', 0.9), [x + 2, 0.86, -2.52]), box(36.1, 0.03, 0.14, '#d9ab2a', [x + 2, 0.935, -2.72]))
    const curve = new THREE.Shape()
    curve.moveTo(-2.3, 0.1).lineTo(2.3, 0.36).lineTo(2.3, 0.54).lineTo(-2.3, 0.28)
    platforms.add(mesh(new THREE.ExtrudeGeometry(curve, { depth: 11, bevelEnabled: false, curveSegments: 14 }), mat('#e9e2d5', 0.55), [x - 15, 4.2, -4.6], [0, Math.PI / 2, 0]))
    for (const p of [-14, -10.7, -7.4, -5]) platforms.add(cyl(0.09, 0.11, 3.6, 10, mat('#343842', 0.5, 0.5), [x + p, 2.6, -4.6]))
    for (const p of [-12.4, -8.8]) platforms.add(box(1.9, 0.1, 0.55, '#8a5b3a', [x + p, 1.38, -4.6]), box(1.9, 0.5, 0.08, '#8a5b3a', [x + p, 1.72, -4.85]))
    for (const p of [1.5, 13]) platforms.add(cyl(0.05, 0.07, 4, 8, mat('#343842', 0.5, 0.5), [x + p, 2.8, -5.4]))
  }
  scene.add(bake(platforms))
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffcf8a', emissiveIntensity: 0 })
  glows.push({ m: bulb, k: 2.4 })
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 12, 10), bulb, (LAST + 1) * 2)
  const d = new THREE.Object3D()
  for (let i = 0; i <= LAST; i++) [1.5, 13].forEach((p, k) => {
    d.position.set(i * GAP + p, 4.95, -5.4)
    d.updateMatrix()
    bulbs.setMatrixAt(i * 2 + k, d.matrix)
  })
  scene.add(bulbs)
  signs.forEach((s, i) => s.name && scene.add(board(s, i * GAP + 14, -4.8)))

  // 1 to 3. The cities
  const cities = createCities(scene, glows, light)

  // 4. The order book as a glowing skyline
  const blockMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1 })
  blockMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
      float side = abs(vNormal.x);
      totalEmissiveRadiance += diffuseColor.rgb * mix(.62, .22, side);`)
  }
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blockMat, 200)
  blocks.frustumCulled = false
  blocks.castShadow = true
  blocks.count = 0
  // The blocks grow out of their own spot, so they are placed from the middle of the station.
  blocks.position.x = GAP * 4
  scene.add(blocks)
  const plinth = new THREE.Group()
  // A stone quay in the harbour
  plinth.add(mesh(lay(new THREE.BoxGeometry(COLUMNS.length * 2 + 1.6, 1.5, 5), 5), masonry('#aab0bd'), [GAP * 4, -0.4, -13]))
  scene.add(bake(plinth))
  // Each order remembers where it stood, so blocks slide and grow into place.
  const stood = new Map<number, { y: number; h: number }>()
  let ladder: Book | null = null
  let settled = true
  const setBook = (book: Book) => {
    ladder = book
    settled = false
  }
  const stack = (book: Book, ease: number) => {
    let n = 0
    settled = true
    const seen = new Set<number>()
    const color = new THREE.Color()
    for (const p of COLUMNS) {
      let y = 0.36
      for (const o of book.levels.get(p) ?? []) {
        if (n >= 200) break
        const h = Math.max(0.3, o.qty * 0.033)
        const now = stood.get(o.id) ?? { y: y + 1.4, h: 0 }
        now.y += (y - now.y) * ease
        now.h += (h - now.h) * ease
        if (Math.abs(y - now.y) + Math.abs(h - now.h) > 0.004) settled = false
        stood.set(o.id, now)
        seen.add(o.id)
        d.rotation.set(0, 0, 0)
        d.position.set(((p - MID) / TICK) * 2, now.y + now.h / 2, -13)
        d.scale.set(1.62, Math.max(0.05, now.h - 0.13), 3)
        d.updateMatrix()
        blocks.setMatrixAt(n, d.matrix)
        blocks.setColorAt(n, color.set(o.mine ? '#ffd21f' : o.side === 'buy' ? '#2f6bff' : '#ff6a3d'))
        y += h
        n++
      }
    }
    for (const id of stood.keys()) if (!seen.has(id)) stood.delete(id)
    d.scale.setScalar(1)
    blocks.count = n
    blocks.instanceMatrix.needsUpdate = true
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
  }

  // 5. An open file with one highlighted quote
  const paper = (side: number) => canvasTexture(1024, 1320, (c) => {
    c.fillStyle = '#fffaf0'
    c.fillRect(0, 0, 1024, 1320)
    const shade = c.createLinearGradient(side < 0 ? 1024 : 0, 0, side < 0 ? 760 : 264, 0)
    shade.addColorStop(0, 'rgba(90,70,40,.35)')
    shade.addColorStop(1, 'rgba(90,70,40,0)')
    c.fillStyle = shade
    c.fillRect(0, 0, 1024, 1320)
    c.fillStyle = '#5b5666'
    if (side < 0) c.fillRect(110, 120, 430, 46)
    for (let i = 0; i < 13; i++) {
      if (side < 0 && (i === 5 || i === 6)) continue
      const w = i % 5 === 4 ? 460 : 790 - ((i * 53) % 90)
      c.globalAlpha = 0.55
      c.fillRect(110, 236 + i * 78, w, 22)
      c.globalAlpha = 1
    }
  }, true, finely())
  const file = new THREE.Group()
  file.position.set(GAP * 5 + 1, 1, -14)
  file.rotation.x = -0.2
  const sheet = (side: number) => {
    const g = new THREE.PlaneGeometry(10, 12.9, 24, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = side < 0 ? (5 - p.getX(i)) / 10 : (p.getX(i) + 5) / 10
      p.setZ(i, Math.sin(clamp(u) * Math.PI * 0.62) * 1.5)
    }
    g.computeVertexNormals()
    return g
  }
  const mark = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff8a3d', emissiveIntensity: 1.7 })
  const line = (w: number, x: number, y: number) => {
    const g = new THREE.PlaneGeometry(w, 0.62, 20, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = (5 - (p.getX(i) + x)) / 10
      p.setZ(i, Math.sin(clamp(u) * Math.PI * 0.62) * 1.5 + 0.06)
      p.setX(i, p.getX(i) + x)
      p.setY(i, p.getY(i) + y)
    }
    g.computeVertexNormals()
    return new THREE.Mesh(g, mark)
  }
  for (const side of [-1, 1]) {
    const m = new THREE.MeshStandardMaterial({ map: paper(side), emissiveMap: paper(side), emissive: '#fff', emissiveIntensity: 0, roughness: 0.9 })
    glows.push({ m, k: 0.13 })
    const page = new THREE.Group()
    page.position.set(side * 5, 7.4, 0)
    page.add(mesh(sheet(side), m))
    const cover = box(10.4, 13.4, 0.3, mat('#1d4f9a', 0.5), [side * 0.2, 0, -0.35])
    cover.castShadow = true
    page.add(cover)
    if (side < 0) page.add(line(7.6, -0.1, 0.4), line(5.4, -1.2, -0.42))
    file.add(page)
  }
  scene.add(file)
  const stacks = new THREE.Group()
  for (let i = 0; i < 8; i++) {
    const x = GAP * 5 + [-26, -21.5, -17, -13.6, 15.4, 19, 23.5, 28][i]
    const n = 6 + ((i * 5) % 13)
    stacks.add(box(3.3, 0.24, 4.15, mat('#dbe6f5', 0.92), [x, 0.35 + n * 0.45 - 0.1, -13.5 + (i % 2) * 2.4]))
    for (let k = 0; k < n; k++) stacks.add(box(3.1, 0.42, 4, ['#f3ead8', '#2c5fb0', '#f3ead8', '#d9542f', '#f3ead8'][(k * 3 + i) % 5], [x + between(-0.16, 0.16), 0.35 + k * 0.45, -13.5 + (i % 2) * 2.4], [0, between(-0.12, 0.12), 0]))
  }
  scene.add(bake(stacks))

  // 6. Hexagonal lanterns. The four large ones light up with the secrets.
  const lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  const frames = new THREE.Group()
  const lacquer = mat('#c7352a', 0.35, 0.2)
  const gold = mat('#e0a63c', 0.3, 0.8)
  const pools: THREE.PointLight[] = []
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = [GAP * 6 + [-19, -9.5, 9.5, 19][i], 4.9 + (i % 2) * 1.1, -13]
    const m = new THREE.MeshStandardMaterial({ color: '#4a4c78', emissive: '#ffb04a', emissiveIntensity: 0.06, roughness: 0.6 })
    const lamp = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(new THREE.CylinderGeometry(1.55, 1.28, 3.1, 6), m)
    lamp.position.set(x, y, z)
    lamps.push(lamp)
    scene.add(lamp)
    frames.add(cyl(0.38, 2.15, 0.8, 6, lacquer, [x, y + 2, z]), cyl(0.14, 0.38, 0.4, 6, gold, [x, y + 2.6, z]), cyl(1.46, 1.05, 0.38, 6, lacquer, [x, y - 1.74, z]), cyl(0.9, 0.45, 0.3, 6, gold, [x, y - 2.07, z]))
    frames.add(cyl(0.11, 0.17, y - 1.9, 10, mat('#23253a', 0.4, 0.5), [x, (y - 1.9) / 2, z]))
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      frames.add(box(0.1, 3.15, 0.1, lacquer, [x + Math.sin(a) * 1.43, y, z + Math.cos(a) * 1.43], [Math.cos(a) * 0.087, 0, -Math.sin(a) * 0.087]))
    }
    const p = new THREE.PointLight('#ffa040', 0, 26, 1.4)
    p.position.set(x, y - 1, z + 4)
    pools.push(p)
    scene.add(p)
  }
  scene.add(bake(frames))
  const many = light ? 60 : 130
  const floatMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a3c').multiplyScalar(1.9), fog: false })
  const floats = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.36, 0.95, 8), floatMat, many)
  floats.frustumCulled = false
  const spots = Array.from({ length: many }, () => ({ x: GAP * 6 + between(-60, 60), y: between(4, 44), z: between(-100, -20), s: between(0.6, 1.5), v: between(0.25, 0.7) }))
  scene.add(floats)

  // 7. The bay: boats and a plane leaving
  const coast = new THREE.Group()
  const cx = GAP * LAST
  for (const [x, z, k] of [[-9, -44, 0.85], [-1, -70, 0.9], [34, -56, 0.9], [22, -40, 0.8]] as const) {
    const hull = new THREE.Shape()
    hull.moveTo(-3, 1).lineTo(3.4, 1.2).quadraticCurveTo(2.6, -0.4, 1.6, -0.4).lineTo(-2.2, -0.4)
    const sail = new THREE.Shape()
    sail.moveTo(0, 0).lineTo(3, 0.3).quadraticCurveTo(1.5, 3.6, 0, 7)
    const jib = new THREE.Shape()
    jib.moveTo(0, 0).lineTo(-2.2, 0.2).quadraticCurveTo(-0.8, 3, 0, 5.8)
    const b = new THREE.Group()
    b.position.set(cx + x, -2.1, z)
    b.scale.setScalar(k)
    const canvas = mat('#fff6e6', 0.8)
    b.add(mesh(new THREE.ExtrudeGeometry(hull, { depth: 1.6, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3 }), mat(BRICK, 0.6), [0, 0, -0.8]), mesh(new THREE.ExtrudeGeometry(sail, { depth: 0.05, bevelEnabled: false }), canvas, [0.15, 1.6, 0]), mesh(new THREE.ExtrudeGeometry(jib, { depth: 0.05, bevelEnabled: false }), canvas, [-0.15, 1.6, 0]), cyl(0.06, 0.08, 8, 6, '#6b4b34', [0, 4.6, 0]))
    coast.add(b)
  }
  const boats = bake(coast)
  scene.add(boats)
  const kite = kites(scene)
  const leaf = pages(scene)
  const doves = pigeons(scene)
  const sparks = fireworks(scene, light)
  const far = createFar(scene, glows, light)
  const views = createViews(scene, glows, light)
  const harbour = createHarbour(scene, waves, glows, light)
  blocks.layers.enable(MIRRORED)
  let scare = -9
  let before = 0
  const plane = new THREE.Group()
  const white = mat('#fbf7ef', 0.35, 0.1)
  plane.add(mesh(new THREE.LatheGeometry([[0, -6], [0.35, -5.6], [0.85, -3.6], [1, -1], [1, 3], [0.8, 4.4], [0.4, 5.4], [0, 5.8]].map(([x, y]) => new THREE.Vector2(x, y)), 24), white, [0, 0, 0], [0, 0, -Math.PI / 2]))
  const wing = (span: number, chord: number, sweep: number) => {
    const s = new THREE.Shape()
    s.moveTo(0, 0).lineTo(-sweep, span).lineTo(-sweep - chord * 0.4, span).lineTo(-chord, 0)
    return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false })
  }
  for (const o of [-1, 1]) {
    plane.add(mesh(wing(7.4, 2.8, 3.4), mat('#1d4f9a', 0.4), [1.4, -0.2, 0], [o * (Math.PI / 2 - 0.08), 0, 0]), mesh(wing(2.6, 1.3, 1.3), mat('#1d4f9a', 0.4), [-4.2, 0.35, 0], [(o * Math.PI) / 2, 0, 0]))
    plane.add(cyl(0.42, 0.36, 1.5, 16, '#d9dde4', [0.4, -0.75, o * 2.6], [0, 0, Math.PI / 2]))
  }
  plane.add(mesh(wing(2.9, 1.8, 1.5), mat('#c7352a', 0.4), [-3.7, 0.7, -0.07]))
  const jet = bake(plane)
  jet.scale.setScalar(0.62)
  scene.add(jet)

  // A few birds cross the sky at each daylight stop, in a loose line, gliding between short bursts of wing beats.
  const HOMES = [0, 1, 2, 3, 7]
  const EACH = 5
  const wings = [0, 0, 0.13, 0, 0, -0.1, 0.5, 0.2, 0, 0.5, 0.2, 0, 0, 0, -0.1, 1, 0.12, -0.16]
  const bird = [...wings, ...wings.map((v, i) => (i % 3 ? v : -v)), 0, 0, 0.3, 0.05, 0, 0, -0.05, 0, 0, 0.05, 0, 0, 0, 0, -0.32, -0.05, 0, 0]
  const birds = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(bird, 3)), new THREE.MeshBasicMaterial({ color: '#2a2d3d', side: THREE.DoubleSide }), HOMES.length * EACH)
  birds.frustumCulled = false
  const flock = HOMES.flatMap((home, h) => Array.from({ length: EACH }, (_, i) => ({ home, h, i, late: i * 0.055 + between(0, 0.03), side: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * between(1.3, 1.9), p: rand() * 6 })))
  scene.add(birds)

  return {
    glows, lamps, setBook, sparks,
    startle: (time: number) => { scare = time },
    quote: (ok: boolean) => { mark.emissive.set(ok ? '#ff8a3d' : '#77728a'); mark.emissiveIntensity = ok ? 1.7 : 0.5 },
    light: (lit: readonly boolean[]) => lamps.forEach((l, i) => {
      l.material.emissiveIntensity = lit[i] ? 1.05 : 0.06
      l.material.color.set(lit[i] ? '#e8963a' : '#4a4c78')
      pools[i].intensity = lit[i] ? 42 : 0
    }),
    update: (t: number, time: number, still: boolean, eye: THREE.Vector3, air: THREE.Color) => {
      const dt = Math.min(0.1, time - before)
      before = time
      cities(t, time)
      far(t, time, eye)
      views(t, time, air)
      harbour(t, time, air)
      rise(blocks, 1, t, 4)
      rise(file, 0.41, t, 5)
      if (ladder && !settled) stack(ladder, still ? 1 : 1 - Math.exp(-dt * 6))
      boats.position.y = Math.sin(time * 0.9) * 0.16
      kite(t, time)
      leaf(t, time)
      sparks.update(t, time)
      floats.visible = t > 5 && t < 7
      if (floats.visible) {
        spots.forEach((s, i) => {
          d.position.set(s.x + Math.sin(time * 0.3 + i) * 0.8, 4 + ((s.y + time * s.v) % 44), s.z)
          d.rotation.set(0, 0, Math.sin(time * 0.7 + i) * 0.08)
          d.scale.setScalar(s.s)
          d.updateMatrix()
          floats.setMatrixAt(i, d.matrix)
        })
        floats.instanceMatrix.needsUpdate = true
      }
      const go = clamp((t - 6.5) / 0.5)
      const upright = innerWidth < innerHeight * 0.9
      jet.position.set(cx - 6 + go * (upright ? 15 : 46) + Math.sin(time * 0.2) * 0.6, 5.2 + go * (upright ? 0.6 : 12) + Math.sin(time * 0.35) * 0.4, -30)
      jet.rotation.set(0.42, 0.32, 0.24)
      const flee = ramp(0, 1.6, time - scare) * (1 - ramp(5, 11, time - scare))
      doves(t, time, flee)
      birds.visible = t < 3.6 || t > 6.4
      if (birds.visible) {
        flock.forEach((f, i) => {
          // One wide, slow circle for each group. Those behind follow the same path a moment later.
          const a = time * 0.075 + f.h * 2.1 - f.late
          const [w, deep] = [30 + flee * 14, 11 + f.side]
          d.position.set(f.home * GAP + Math.cos(a) * (w + f.side), 15.5 + Math.sin(a * 2 + f.p) * 0.9 + (f.i % 3) * 0.5 + flee * 5, -33 + Math.sin(a) * deep)
          d.rotation.set(0, Math.atan2(-Math.sin(a) * w, Math.cos(a) * deep), 0.16)
          const beat = flee > 0.05 ? 1 : ramp(-0.15, 0.25, Math.sin(time * 0.5 + f.p))
          const flap = 0.45 + Math.sin(time * (flee > 0.05 ? 13 : 8.5) + f.p * 3) * 0.95 * beat
          d.scale.set(0.72, 0.9 * flap, 0.9)
          d.updateMatrix()
          birds.setMatrixAt(i, d.matrix)
        })
        d.rotation.set(0, 0, 0)
        d.scale.setScalar(1)
        birds.instanceMatrix.needsUpdate = true
      }
    },
  }
}
