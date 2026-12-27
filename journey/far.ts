import * as THREE from 'three'
import { GAP, bake, between, box, canvasTexture, cyl, japan, lathe, mat, mesh, snowy, type V3 } from './kit'
import { grove, heightAt } from './land'
import type { Glow } from './places'
import { masonry } from './surfaces'

// Two places far from the cities: a snowy mountain village around Sourced, and Japan in cherry blossom season around Lanternhex.

const SNOW = '#dbe6f5'
const TILE = '#2f3a4a'
const VERMILION = '#c93a20'

// Flakes or petals that fill the air round the camera. They keep their place in the world, so the train drives through them.
function falling(scene: THREE.Scene, count: number, where: (x: number) => number, look: { color: string; size: number; fall: number; sway: number; petal: boolean }) {
  const [w, h, d] = [96, 30, 96]
  const at: number[] = []
  const own: number[] = []
  for (let i = 0; i < count; i++) { at.push(between(0, w), between(0, h), between(0, d)); own.push(between(0.55, 1), between(0, 6.28)) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 2))
  const uniforms = { eye: { value: new THREE.Vector3() }, time: { value: 0 }, tall: { value: 1 }, amount: { value: 0 }, ink: { value: new THREE.Color(look.color) } }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 own; uniform vec3 eye; uniform float time, tall; varying float seen, turn;
      void main(){
        vec3 size = vec3(${w}., ${h}., ${d}.);
        vec3 p = position;
        p.y -= time * ${look.fall.toFixed(2)} * own.x;
        p.x += sin(time * .7 * own.x + own.y) * ${look.sway.toFixed(2)} + time * ${(look.sway * 0.45).toFixed(2)};
        p.z += cos(time * .5 + own.y * 2.) * ${look.sway.toFixed(2)} * .6;
        vec3 low = eye - vec3(size.x * .5, 12., size.z * .86);
        p = low + mod(p - low, size);
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        float px = tall * ${look.size.toFixed(3)} * own.x / max(1., -v.z);
        gl_PointSize = clamp(px, 1.4, tall * .014);
        seen = smoothstep(5., 12., -v.z) * (1. - smoothstep(60., 82., -v.z)) * min(1., px / 1.4);
        turn = own.y + time * 1.6 * own.x;
      }`,
    fragmentShader: `
      uniform vec3 ink; uniform float amount; varying float seen, turn;
      void main(){
        vec2 q = gl_PointCoord - .5;
        ${look.petal ? 'q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; q.y *= 1.5 + .9 * sin(turn * 1.7);' : ''}
        float a = 1. - smoothstep(${look.petal ? '.4, .5' : '.12, .5'}, length(q));
        gl_FragColor = vec4(ink${look.petal ? ' * (.82 + .5 * q.x)' : ''}, a * seen * amount * .9);
        #include <colorspace_fragment>
      }`,
  }))
  m.frustumCulled = false
  m.renderOrder = 2
  const buffer = new THREE.Vector2()
  m.onBeforeRender = (r) => { uniforms.tall.value = r.getDrawingBufferSize(buffer).y }
  scene.add(m)
  return (eye: THREE.Vector3, time: number) => {
    uniforms.amount.value = where(eye.x)
    m.visible = uniforms.amount.value > 0.01
    uniforms.eye.value.copy(eye)
    uniforms.time.value = time
  }
}

// A hipped roof whose eaves sweep up at the corners. `half` is the size at the eaves, `ridge` the size at the top.
function swept(half: readonly [number, number], ridge: readonly [number, number], h: number, lift: number, thick = 0.16) {
  const pos: number[] = []
  const uv: number[] = []
  const [N, M] = [12, 6]
  const point = (side: number, a: number, u: number, drop: number): V3 => {
    const [hx, hz] = [half[0] + (ridge[0] - half[0]) * u, half[1] + (ridge[1] - half[1]) * u]
    const y = h * (0.45 * u + 0.55 * u * u) + lift * (1 - u) ** 2 * Math.abs(a) ** 3 - drop
    return side === 0 ? [a * hx, y, hz] : side === 1 ? [hx, y, -a * hz] : side === 2 ? [-a * hx, y, -hz] : [-hx, y, a * hz]
  }
  const quad = (p: readonly V3[], t: readonly (readonly [number, number])[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); uv.push(...t[i]) } }
  for (let side = 0; side < 4; side++) {
    const long = half[side % 2] * 2
    for (let i = 0; i < N; i++) {
      const [a, b] = [(i / N) * 2 - 1, ((i + 1) / N) * 2 - 1]
      for (let j = 0; j < M; j++) {
        const [u, v] = [j / M, (j + 1) / M]
        quad([point(side, a, u, 0), point(side, b, u, 0), point(side, b, v, 0), point(side, a, v, 0)], [[a * long, u], [b * long, u], [b * long, v], [a * long, v]])
      }
      quad([point(side, a, 0, thick), point(side, b, 0, thick), point(side, b, 0, 0), point(side, a, 0, 0)], [[0, 0], [0, 0], [0, 0], [0, 0]])
      quad([point(side, b, 0, thick), point(side, a, 0, thick), point(side, a, 0.45, thick + 0.12), point(side, b, 0.45, thick + 0.12)], [[0, 0], [0, 0], [0, 0], [0, 0]])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

function village(scene: THREE.Scene, glows: Glow[]) {
  const X = GAP * 5
  const snow = mat(SNOW, 0.92)
  const log = mat('#6b4630', 0.9)
  const pane = new THREE.MeshStandardMaterial({ color: '#4a3a2a', emissive: '#ffb45e', emissiveIntensity: 0 })
  glows.push({ m: pane, k: 1.5 })
  const all = new THREE.Group()
  const gable = (w: number, h: number, over: number, thick: number) => {
    const s = new THREE.Shape()
    s.moveTo(-w, 0).lineTo(0, h).lineTo(w, 0).lineTo(w + over, -over * (h / w)).lineTo(w + over + 0.05, -over * (h / w) + thick)
    s.quadraticCurveTo(w * 0.5, h * 0.5 + thick * 1.3, 0, h + thick).quadraticCurveTo(-w * 0.5, h * 0.5 + thick * 1.3, -w - over - 0.05, -over * (h / w) + thick).lineTo(-w - over, -over * (h / w))
    return s
  }
  // Log cabins with deep snow on their roofs
  for (const [x, z, k, turn] of [[-31, -21, 1, 0.35], [-19.5, -31, 1.1, 0.15], [20.5, -30, 1.15, -0.2], [34, -22, 1, -0.4], [46, -31, 1.1, -0.1], [-46, -29, 1.15, 0.2]] as const) {
    const g = new THREE.Group()
    g.position.set(X + x, heightAt(X + x, z) - 0.3, z)
    g.rotation.y = turn
    g.scale.setScalar(k)
    for (let i = 0; i < 9; i++) g.add(box(5.2 + (i % 2) * 0.24, 0.34, 4.2 + ((i + 1) % 2) * 0.24, log, [0, 0.2 + i * 0.36, 0]))
    const wall = new THREE.Shape()
    wall.moveTo(-2.6, 0).lineTo(2.6, 0).lineTo(0, 2.3)
    g.add(mesh(new THREE.ExtrudeGeometry(wall, { depth: 4, bevelEnabled: false }), mat('#7d5438', 0.9), [0, 3.3, -2]))
    g.add(mesh(new THREE.ExtrudeGeometry(gable(2.6, 2.3, 0.75, 0.14), { depth: 5.4, bevelEnabled: false }), mat('#3d2a20', 0.9), [0, 3.32, -2.7]))
    g.add(mesh(new THREE.ExtrudeGeometry(gable(2.6, 2.3, 0.7, 0.55), { depth: 5.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 2 }), snow, [0, 3.46, -2.65]))
    g.add(box(0.8, 2.6, 0.8, masonry('#b9b4aa'), [1.5, 5.2, -0.8]), box(0.95, 0.24, 0.95, snow, [1.5, 6.6, -0.8]))
    for (const o of [-1.5, 1.5]) g.add(box(1.15, 1.05, 0.1, '#e9dcc4', [o, 1.95, 2.24]), box(0.92, 0.82, 0.14, pane, [o, 1.95, 2.26]), box(0.08, 0.82, 0.18, '#e9dcc4', [o, 1.95, 2.27]), box(1.3, 0.16, 0.34, snow, [o, 1.4, 2.32]))
    g.add(box(1, 1.95, 0.14, '#8c3b26', [0, 1.05, 2.24]), box(0.85, 0.75, 0.12, pane, [0, 4.15, 2.03]))
    all.add(g)
  }
  // Snow on the platform and its roof
  const cap = new THREE.Shape()
  cap.moveTo(-2.32, 0.26).lineTo(2.32, 0.52).quadraticCurveTo(2.42, 0.74, 2.1, 0.8).quadraticCurveTo(0, 0.74, -2.1, 0.56).quadraticCurveTo(-2.42, 0.48, -2.32, 0.26)
  all.add(mesh(new THREE.ExtrudeGeometry(cap, { depth: 11.05, bevelEnabled: false, curveSegments: 6 }), snow, [X - 15.02, 4.2, -4.6], [0, Math.PI / 2, 0]))
  for (let i = 0; i < 17; i++) {
    const drift = mesh(new THREE.SphereGeometry(1, 14, 8), snow, [X - 14.6 + i * 2.1, 0.88, -5.5 + Math.sin(i * 2.3) * 0.22])
    drift.scale.set(1.5 + Math.sin(i * 1.7) * 0.4, 0.2 + Math.abs(Math.sin(i * 1.1)) * 0.2, 0.5)
    all.add(drift)
  }
  // A snowman waits at the end of the platform.
  const man = new THREE.Group()
  man.position.set(X + 17.6, 0.9, -4.3)
  man.rotation.y = -0.35
  const ball = (r: number, y: number) => mesh(new THREE.SphereGeometry(r, 20, 14), snow, [0, y, 0])
  man.add(ball(0.72, 0.6), ball(0.52, 1.55), ball(0.37, 2.25), mesh(new THREE.ConeGeometry(0.07, 0.5, 8), mat('#e8752a'), [0, 2.24, 0.52], [Math.PI / 2, 0, 0]))
  man.add(mesh(new THREE.TorusGeometry(0.36, 0.1, 8, 20), mat(VERMILION, 0.9), [0, 1.98, 0], [Math.PI / 2, 0, 0]), box(0.18, 0.62, 0.1, mat(VERMILION, 0.9), [0.2, 1.68, 0.46], [-0.15, 0, 0.1]))
  man.add(cyl(0.42, 0.42, 0.06, 20, '#22242c', [0, 2.52, 0]), cyl(0.26, 0.28, 0.42, 20, '#22242c', [0, 2.74, 0]))
  for (const [x, y, z] of [[-0.13, 2.34, 0.34], [0.13, 2.34, 0.34], [0, 1.72, 0.5], [0, 1.45, 0.52]] as const) man.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#16181d'), [x, y, z]))
  for (const k of [-1, 1]) man.add(cyl(0.025, 0.04, 0.95, 6, '#4a3526', [k * 0.85, 1.85, 0], [0, 0, k * -0.95]))
  all.add(man)
  const done = bake(all)
  scene.add(done)
  return done
}

function garden(scene: THREE.Scene, glows: Glow[], light: boolean) {
  const X = GAP * 6
  const all = new THREE.Group()
  const red = mat(VERMILION, 0.45)
  const black = mat('#1c1d24', 0.5)
  const plank = mat('#5b3d2b', 0.85)
  const lime = mat('#efe6d6', 0.85)
  const gilt = mat('#d9a441', 0.32, 0.8)
  const rock = masonry('#c4c4bf')
  const tiles = new THREE.MeshStandardMaterial({
    color: '#fff', roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide,
    map: canvasTexture(64, 64, (c) => {
      c.fillStyle = TILE
      c.fillRect(0, 0, 64, 64)
      c.fillStyle = '#4b5a70'
      c.fillRect(6, 0, 22, 64)
      c.fillStyle = '#161c27'
      c.fillRect(44, 0, 14, 64)
      c.fillStyle = 'rgba(0,0,0,.3)'
      c.fillRect(0, 58, 64, 6)
    }),
  })
  if (tiles.map) { tiles.map.wrapS = tiles.map.wrapT = THREE.RepeatWrapping; tiles.map.repeat.set(1.6, 7) }
  // Paper screens, lit from inside
  const paper = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#fff1d2'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#3a2418'
    for (let i = 0; i <= 4; i++) { c.fillRect(i * 31, 0, 5, 128); c.fillRect(0, i * 31, 128, 5) }
  })
  const screen = new THREE.MeshStandardMaterial({ map: paper, emissiveMap: paper, emissive: '#ffb866', emissiveIntensity: 0, roughness: 0.9 })
  glows.push({ m: screen, k: 0.85 })
  const flame = new THREE.MeshStandardMaterial({ color: '#fff0d0', emissive: '#ffb050', emissiveIntensity: 0 })
  glows.push({ m: flame, k: 1.6 })

  // The gate
  const torii = (x: number, z: number, k: number) => {
    const g = new THREE.Group()
    g.position.set(x, heightAt(x, z) - 0.1, z)
    g.scale.setScalar(k)
    const beam = (w: number, y: number, h: number, bow: number, slant: number) => {
      const s = new THREE.Shape()
      s.moveTo(-w + slant, y + bow).quadraticCurveTo(-w * 0.45, y, 0, y).quadraticCurveTo(w * 0.45, y, w - slant, y + bow)
      s.lineTo(w, y + bow + h).quadraticCurveTo(w * 0.45, y + h, 0, y + h).quadraticCurveTo(-w * 0.45, y + h, -w, y + bow + h)
      return s
    }
    const slab = (s: THREE.Shape, d: number, m: THREE.Material) => g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 }), m, [0, 0, -d / 2]))
    for (const o of [-1, 1]) g.add(cyl(0.32, 0.4, 6.6, 20, red, [o * 2.85, 3.3, 0], [0, 0, o * 0.045]), cyl(0.5, 0.56, 0.7, 20, black, [o * 2.99, 0.35, 0]))
    g.add(box(7.4, 0.5, 0.34, red, [0, 5.1, 0]), box(0.5, 1.1, 0.3, red, [0, 5.85, 0]), box(0.8, 1.05, 0.2, black, [0, 5.88, 0.2]), box(0.6, 0.85, 0.22, gilt, [0, 5.88, 0.21]))
    for (const o of [-1, 1]) g.add(box(0.5, 0.2, 0.5, black, [o * 3.28, 5.1, 0]))
    slab(beam(4.35, 6.4, 0.42, 0.42, 0.16), 0.62, red)
    slab(beam(4.75, 6.82, 0.34, 0.5, 0.18), 0.86, black)
    all.add(g)
  }
  torii(X, -15.5, 0.94)

  // Stone steps and a hall behind the gate
  const ground = (x: number, z: number) => heightAt(x, z)
  for (let z = -9; z > -24; z -= 1.25) all.add(box(3.4 + Math.sin(z * 3) * 0.2, 0.3, 1.1, rock, [X, ground(X, z), z]))
  const hall = new THREE.Group()
  hall.position.set(X, ground(X, -30) - 0.2, -30)
  hall.add(box(13, 1.1, 8.6, rock, [0, 0.55, 0]), box(12, 0.2, 7.8, plank, [0, 1.2, 0]), box(9.4, 3.4, 5.4, lime, [0, 3, 0]))
  for (let i = 0; i < 6; i++) hall.add(cyl(0.17, 0.19, 3.7, 12, red, [-5 + i * 2, 3.1, 3.3]), box(0.6, 0.24, 0.6, plank, [-5 + i * 2, 4.9, 3.3]))
  for (const o of [-3.4, -1.15, 1.15, 3.4]) hall.add(box(1.95, 2.7, 0.12, screen, [o, 2.75, 2.74]))
  hall.add(box(11.2, 0.3, 0.32, red, [0, 4.72, 3.3]), mesh(swept([7.9, 5.9], [3.9, 0.12], 4.1, 0.95), tiles, [0, 5, 0]), box(8.2, 0.42, 0.5, black, [0, 9.2, 0]))
  for (const o of [-1, 1]) hall.add(mesh(new THREE.ConeGeometry(0.22, 0.8, 4), gilt, [o * 4, 9.6, 0]))
  for (let i = 0; i < 4; i++) hall.add(box(4.4, 0.3, 0.6, rock, [0, 0.95 - i * 0.26, 4.5 + i * 0.5]))
  all.add(hall)

  // The five-storey pagoda
  const pagoda = new THREE.Group()
  pagoda.position.set(X - 24.5, ground(X - 24.5, -31) - 0.3, -31)
  pagoda.add(box(7.4, 1, 7.4, rock, [0, 0.5, 0]))
  let y = 1
  for (let i = 0; i < 5; i++) {
    const w = 2.35 - i * 0.24
    pagoda.add(box(w * 2, 1.75, w * 2, lime, [0, y + 0.87, 0]))
    for (let s = 0; s < 4; s++) {
      const side = new THREE.Group()
      side.rotation.y = (s * Math.PI) / 2
      for (const o of [-1, -0.36, 0.36, 1]) side.add(box(0.17, 1.8, 0.17, red, [o * w, y + 0.88, w]))
      side.add(box(w * 0.62, 1.15, 0.08, screen, [0, y + 0.85, w + 0.03]), box(w * 2.2, 0.18, 0.2, red, [0, y + 1.68, w + 0.05]), box(w * 2.5, 0.1, 0.1, red, [0, y + 0.42, w + 0.46]), box(w * 2.5, 0.1, 0.5, plank, [0, y + 0.06, w + 0.25]))
      pagoda.add(side)
    }
    pagoda.add(mesh(swept([w + 1.75, w + 1.75], [w * 0.72, w * 0.72], 1.05, 0.55), tiles, [0, y + 1.78, 0]))
    y += 2.72
  }
  pagoda.add(mesh(swept([1.5, 1.5], [0.12, 0.12], 0.9, 0), tiles, [0, y - 0.05, 0]), cyl(0.06, 0.09, 4.2, 8, gilt, [0, y + 2.6, 0]))
  for (let i = 0; i < 7; i++) pagoda.add(mesh(new THREE.TorusGeometry(0.36 - i * 0.03, 0.05, 6, 18), gilt, [0, y + 1.5 + i * 0.36, 0], [Math.PI / 2, 0, 0]))
  pagoda.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), gilt, [0, y + 4.7, 0]))
  all.add(pagoda)

  // Stone lanterns along the path
  const toro = (x: number, z: number) => {
    const o = ground(x, z)
    all.add(cyl(0.5, 0.62, 0.36, 6, rock, [x, o + 0.12, z]), cyl(0.2, 0.26, 1.25, 12, rock, [x, o + 0.9, z]), cyl(0.52, 0.3, 0.3, 6, rock, [x, o + 1.65, z]), cyl(0.3, 0.3, 0.55, 6, flame, [x, o + 2.05, z]))
    for (let i = 0; i < 6; i++) all.add(box(0.09, 0.56, 0.09, rock, [x + Math.sin((i * Math.PI) / 3) * 0.33, o + 2.05, z + Math.cos((i * Math.PI) / 3) * 0.33]))
    all.add(cyl(0.14, 0.76, 0.42, 6, rock, [x, o + 2.52, z]), mesh(new THREE.SphereGeometry(0.14, 10, 8), rock, [x, o + 2.82, z]))
  }
  for (const [x, z] of [[-4.6, -11], [4.6, -11], [-3, -19.5], [3, -19.5], [24.5, -11.5], [-27.5, -11.5]] as const) toro(X + x, z)

  // A pond with a red bridge over it
  const [px, pz] = [X + 32, -20]
  const level = Math.max(...Array.from({ length: 16 }, (_, i) => ground(px + Math.cos(i / 2.546) * 6.2, pz + Math.sin(i / 2.546) * 3.8)), ground(px, pz)) + 0.06
  const pond = mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(6.2, 1, 3.8), new THREE.MeshStandardMaterial({ color: '#16343f', roughness: 0.08, metalness: 0.2 }), [px, level, pz])
  all.add(pond)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    const r = 0.42 + Math.abs(Math.sin(i * 5.3)) * 0.34
    const stone = mesh(new THREE.DodecahedronGeometry(r, 1), rock, [px + Math.cos(a) * 6.3, level - 0.05, pz + Math.sin(a) * 3.9], [i, i * 2, 0])
    stone.scale.set(1.25, 0.8, 1)
    all.add(stone)
  }
  const arch = (u: number) => level + 0.35 + 1.5 * Math.sin(Math.PI * u)
  for (let i = 0; i < 18; i++) {
    const u = (i + 0.5) / 18
    const tip = Math.atan((1.5 * Math.PI * Math.cos(Math.PI * u)) / 15)
    const x = px - 7.5 + u * 15
    all.add(box(0.9, 0.12, 2, plank, [x, arch(u), pz], [0, 0, tip]))
    for (const k of [-1, 1]) {
      all.add(box(0.92, 0.22, 0.14, red, [x, arch(u) - 0.1, pz + k], [0, 0, tip]), box(0.92, 0.1, 0.1, red, [x, arch(u) + 0.95, pz + k], [0, 0, tip]), box(0.92, 0.07, 0.07, red, [x, arch(u) + 0.55, pz + k], [0, 0, tip]))
      if (i % 3 === 1) all.add(box(0.15, 1.15, 0.15, red, [x, arch(u) + 0.5, pz + k]), lathe([[0, 0], [0.13, 0.03], [0.1, 0.16], [0, 0.26]], gilt, [x, arch(u) + 1.08, pz + k], 10))
    }
  }
  const done = bake(all)
  scene.add(done)
  // Cherry trees round the gate, and bamboo beside the pagoda. The four lanterns stay in clear view.
  const trees: [number, number, number, number][] = [
    [-14.3, -17.5, 8, 1.25], [14.4, -18, 8, 1.3], [-33, -17, 8, 1.35], [26, -14.5, 8, 1.2], [40.5, -15, 8, 1.35], [8.5, -23.5, 8, 1.15], [-8.6, -24, 8, 1.1], [23, -26, 8, 1.4], [38, -27, 8, 1.45], [-42, -23, 8, 1.4],
    [-31.5, -27, 9, 1.1], [-33.2, -29.5, 9, 1.2], [-30.8, -33.5, 9, 1.25], [-35, -26, 9, 1], [-36.5, -31, 9, 1.2], [14.5, -31, 9, 1.1], [16.6, -29.5, 9, 1.2], [18, -32, 9, 1.15], [-15.5, -32, 9, 1.1], [-13.5, -30.5, 9, 1.15],
  ]
  scene.add(grove(trees.map(([x, z, kind, s]) => ({ x: X + x, z, y: ground(X + x, z), s, kind })), light))
  return done
}

export function createFar(scene: THREE.Scene, glows: Glow[], light: boolean) {
  const places = [[village(scene, glows), 5], [garden(scene, glows, light), 6]] as const
  const flakes = falling(scene, light ? 1100 : 2600, snowy, { color: '#e9f1ff', size: 0.26, fall: 1.7, sway: 0.9, petal: false })
  const petals = falling(scene, light ? 260 : 620, japan, { color: '#f3a9c4', size: 0.42, fall: 0.75, sway: 1.5, petal: true })
  return (t: number, time: number, eye: THREE.Vector3) => {
    for (const [o, i] of places) o.visible = Math.abs(t - i) < 1.05
    flakes(eye, time)
    petals(eye, time)
  }
}
