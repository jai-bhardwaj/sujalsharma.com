import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { block, glass, offices } from './cities'
import { GAP, bake, box, clamp, cyl, lathe, mat, mesh, noise, ramp } from './kit'
import { HARBOUR } from './land'
import type { Glow } from './places'

// The harbour beside the order book, with Manhattan at night on the other side.
// The water shows a true mirror image, broken up by small waves.

// Only things on this layer appear in the water, which keeps the second picture cheap to draw.
export const MIRRORED = 1

export function createHarbour(scene: THREE.Scene, waves: THREE.Texture, glows: Glow[], light: boolean) {
  const [w, d] = [HARBOUR.rx * 2.3, HARBOUR.rz * 2.3]
  const ripple = waves.clone()
  ripple.repeat.set(1, 1)
  const size = light ? 512 : 1024
  const water = new Reflector(new THREE.PlaneGeometry(w, d), {
    textureWidth: size, textureHeight: size / 2, multisample: light ? 0 : 4,
    shader: {
      name: 'Harbour',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uWaves: { value: null }, uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uFar: { value: new THREE.Vector2(40, 230) } },
      vertexShader: `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vAt; varying float vDeep;
        void main(){ vUv = textureMatrix * vec4(position, 1.); vAt = (modelMatrix * vec4(position, 1.)).xyz; vec4 v = viewMatrix * vec4(vAt, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `
        uniform sampler2D tDiffuse, uWaves; uniform float uTime; uniform vec3 uFog; uniform vec2 uFar; varying vec4 vUv; varying vec3 vAt; varying float vDeep;
        void main(){
          vec2 p = vAt.xz;
          vec2 n = texture2D(uWaves, p * vec2(.045, .12) + uTime * vec2(.008, .012)).xy + texture2D(uWaves, p * vec2(.11, .26) - uTime * vec2(.013, .006)).xy - 1.;
          vec3 look = normalize(cameraPosition - vAt);
          vec2 uv = vUv.xy / vUv.w + n * vec2(.012, .045);
          vec3 sky = texture2D(tDiffuse, uv).rgb;
          // Seen from above the water is dark and deep, seen along its surface it is a mirror.
          float f = mix(.42, .95, pow(1. - max(look.y, 0.), 4.));
          vec3 col = mix(vec3(.008, .022, .05), sky, f);
          col += vec3(.35, .45, .7) * smoothstep(.34, .5, n.x + n.y) * .12;
          gl_FragColor = vec4(mix(col, uFog, smoothstep(uFar.x, uFar.y, vDeep)), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  })
  water.rotation.x = -Math.PI / 2
  water.position.set(HARBOUR.x, HARBOUR.y, HARBOUR.z)
  const m = water.material
  if (!(m instanceof THREE.ShaderMaterial)) throw new Error('The harbour needs its own shader')
  m.uniforms.uWaves.value = ripple
  // The mirror camera is a copy of the real one, made the first time the harbour is drawn.
  const copy = water.getReflectionCamera.bind(water)
  water.getReflectionCamera = (camera) => { const c = copy(camera); c.layers.set(MIRRORED); return c }
  scene.add(water)

  // A wooden jetty with a lantern on this side
  const g = new THREE.Group()
  const wood = mat('#6a4c35', 0.9)
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ffb050', emissiveIntensity: 0 })
  glows.push({ m: lamp, k: 2 })
  for (let i = 0; i < 17; i++) g.add(box(1.7, 0.09, 0.5, wood, [X - 23.5, HARBOUR.y + 0.62, -9.4 - i * 0.56]))
  for (let i = 0; i < 5; i++) for (const o of [-0.8, 0.8]) g.add(cyl(0.09, 0.1, 3.2, 8, wood, [X - 23.5 + o, HARBOUR.y - 0.4, -9.8 - i * 2.1]))
  g.add(cyl(0.05, 0.06, 2.2, 8, wood, [X - 24.3, HARBOUR.y + 1.7, -18.2]), cyl(0.17, 0.13, 0.36, 6, lamp, [X - 24.3, HARBOUR.y + 2.95, -18.2]), cyl(0.03, 0.24, 0.16, 6, wood, [X - 24.3, HARBOUR.y + 3.2, -18.2]))
  manhattan(g, glows, lamp)
  suspension(g, lamp)
  liberty(g, glows, lamp)
  const still = bake(g, false)
  scene.add(still)

  // The orange ferry, the same at both ends, so it never has to turn round
  const f = new THREE.Group()
  const [orange, cabin] = [mat('#e0702a', 0.6), new THREE.MeshStandardMaterial({ color: '#5a4a34', emissive: '#ffd79a', emissiveIntensity: 0 })]
  glows.push({ m: cabin, k: 1.3 })
  f.add(box(11, 1, 2.6, orange, [0, 0.4, 0]), box(9.6, 0.9, 2.4, orange, [0, 1.45, 0]), box(8.4, 0.8, 2.1, orange, [0, 2.3, 0]), box(9, 0.42, 2.46, cabin, [0, 1.5, 0]), box(7.8, 0.36, 2.16, cabin, [0, 2.36, 0]), box(9.8, 0.1, 2.6, '#e9e2d4', [0, 1.92, 0]), box(8.6, 0.1, 2.3, '#e9e2d4', [0, 2.72, 0]), cyl(0.4, 0.46, 1.1, 12, '#22252a', [0, 3.2, 0]))
  for (const o of [-3.4, 3.4]) f.add(box(1, 0.7, 1.3, orange, [o, 3.1, 0]), box(1.04, 0.24, 1.34, cabin, [o, 3.2, 0]))
  const ferry = bake(f, false)
  scene.add(ferry)
  for (const o of [still, ferry]) o.traverse((q) => q.layers.enable(MIRRORED))
  return (t: number, time: number, fog: THREE.Color) => {
    // The city comes up from behind the tunnel hill, so it never stands in the sky of Hyderabad.
    const on = t > 3.14 && t < 5.3
    still.position.y = -40 * (1 - ramp(3.14, 3.52, t))
    water.visible = still.visible = ferry.visible = on
    if (!on) return
    m.uniforms.uTime.value = time
    m.uniforms.uFog.value.copy(fog)
    // Over to the other side, a wait at the pier, and back
    const u = (time / 45 + 0.35) % 2
    const k = ramp(0.06, 0.94, u < 1 ? u : 2 - u)
    ferry.position.set(X + 4 + k * 48, HARBOUR.y + Math.sin(time * 0.8) * 0.05, -50)
    ferry.rotation.x = Math.sin(time * 0.7) * 0.012
  }
}

const GROUND = 0.9
const X = GAP * 4
// Where the three famous towers stand, measured from the station
const LANDMARKS = [-64, -8, 45] as const
function manhattan(g: THREE.Group, glows: Glow[], lamp: THREE.Material) {
  const [warm, grey, brown, blue, steel] = [offices(glows, '#8d8170', 0.62), offices(glows, '#6d7580', 0.55), offices(glows, '#7a5846', 0.5), glass(glows, '#41627c'), glass(glows, '#56707f', '#9fb0ba')]
  const flood = new THREE.MeshStandardMaterial({ color: '#cfc6b4', emissive: '#ffe9c4', emissiveIntensity: 0, roughness: 0.6 })
  const silver = new THREE.MeshStandardMaterial({ color: '#cfd6dc', emissive: '#e8f0ff', emissiveIntensity: 0, roughness: 0.3, metalness: 0.5 })
  glows.push({ m: flood, k: 0.55 }, { m: silver, k: 0.5 })
  const stone = mat('#77736b', 0.9)
  // The quay, with a row of lamps along the water
  g.add(box(186, 4, 46, stone, [X + 2, GROUND - 2, -108]), box(186, 0.3, 0.7, mat('#a39d90', 0.9), [X + 2, GROUND + 0.1, -85]))
  for (let x = -88; x <= 92; x += 5) g.add(cyl(0.05, 0.05, 1.5, 6, '#2a2d32', [X + x, GROUND + 0.8, -85.4]), box(0.3, 0.3, 0.3, lamp, [X + x, GROUND + 1.6, -85.4]))
  // Tall downtown on the left, taller midtown in the middle, and lower streets between and beyond them
  const walls = [warm, grey, blue, brown, steel]
  const hill = (x: number) => 4 + 11 * Math.exp(-(((x + 50) / 17) ** 2)) + 12 * Math.exp(-(((x - 8) / 26) ** 2)) + 4 * Math.exp(-(((x - 58) / 16) ** 2))
  for (let row = 0; row < 3; row++) for (let x = -88 + row * 1.7; x < 92; x += 5.1) {
    const at = x + (noise(x * 1.7, row * 9) - 0.5) * 1.6
    if (LANDMARKS.some((q) => Math.abs(q - at) < (row === 1 ? 6.4 : row ? 0 : 4.6))) continue
    const h = Math.max(2.4, hill(at) * (0.42 + row * 0.16 + noise(x * 3.1, row * 7 + 2) * 0.62))
    const [w, d, z] = [3.4 + noise(x, row + 4) * 1.7, 3.6, -89 - row * 7.5]
    const m = walls[Math.floor(noise(x * 5.3, row * 3 + 1) * 97) % 5]
    if (h > 9 && m !== blue && m !== steel) {
      // Older towers step back as they rise.
      g.add(block(w, h * 0.62, d, m, [X + at, GROUND, z], 1.5, 1.6), block(w * 0.74, h * 0.26, d * 0.74, m, [X + at, GROUND + h * 0.62, z], 1.5, 1.6), block(w * 0.46, h * 0.12, d * 0.46, m, [X + at, GROUND + h * 0.88, z], 1.5, 1.6))
      if (noise(x, 5) > 0.55) g.add(mesh(new THREE.ConeGeometry(w * 0.34, 1.9, 4).rotateY(Math.PI / 4), flood, [X + at, GROUND + h + 0.95, z]))
    } else {
      g.add(block(w, h, d, m, [X + at, GROUND, z], m === blue || m === steel ? 1 : 1.5, m === blue || m === steel ? 1.05 : 1.6), box(w * 0.5, 0.7, d * 0.5, stone, [X + at, GROUND + h + 0.35, z]))
    }
  }

  // One World Trade Center: a square that turns into an eighth-turned square on its way up
  const wtc = X + LANDMARKS[0]
  const [r0, r1, y0, y1] = [3.7, 3.7 / Math.SQRT2, 4, 28]
  const low = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * r0, y0, z * r0])
  const high = [[0, 1], [-1, 0], [0, -1], [1, 0]].map(([x, z]) => [x * r1 * Math.SQRT2, y1, z * r1 * Math.SQRT2])
  const [at, uv]: [number[], number[]] = [[], []]
  const face = (...points: number[][]) => {
    const flatways = Math.abs(points[0][2] + points[1][2] + points[2][2]) >= Math.abs(points[0][0] + points[1][0] + points[2][0])
    for (const p of points) { at.push(...p); uv.push((flatways ? p[0] : p[2]) / 7, p[1] / 7.4) }
  }
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4
    face(low[i], high[i], low[n])
    face(high[i], high[n], low[n])
  }
  const prism = new THREE.BufferGeometry()
  prism.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  prism.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  prism.computeVertexNormals()
  g.add(mesh(prism, blue, [wtc, GROUND, -96]), box(7.4, 4, 7.4, steel, [wtc, GROUND + 2, -96]), cyl(2.7, 2.7, 0.5, 24, silver, [wtc, GROUND + 28.3, -96]), cyl(0.07, 0.34, 6.6, 8, silver, [wtc, GROUND + 31.6, -96]))

  // The Empire State Building
  const esb = X + LANDMARKS[1]
  for (const [w, d, from, to] of [[10, 7, 0, 3.4], [8, 6, 3.4, 7], [6.4, 5, 7, 19.5], [5.2, 4.4, 19.5, 21.6], [4, 3.6, 21.6, 23.2]] as const) g.add(block(w, to - from, d, warm, [esb, GROUND + from, -98], 1.45, 1.5), box(w + 0.14, 0.18, d + 0.14, flood, [esb, GROUND + to, -98]))
  g.add(box(3, 0.9, 2.7, flood, [esb, GROUND + 23.6, -98]), cyl(0.8, 1.05, 2.4, 16, flood, [esb, GROUND + 25.2, -98]), cyl(0.3, 0.8, 0.8, 16, silver, [esb, GROUND + 26.8, -98]), cyl(0.05, 0.2, 4.6, 8, silver, [esb, GROUND + 29.4, -98]))
  for (const o of [-1, 1]) g.add(box(0.3, 1.8, 2, flood, [esb + o, GROUND + 24.6, -98]))

  // The Chrysler Building: a steel crown of arches one above the other, each with a fan of lit windows
  const chr = X + LANDMARKS[2]
  g.add(block(6.6, 6, 5.6, grey, [chr, GROUND, -95], 1.4, 1.5), block(4.8, 11.6, 4.6, grey, [chr, GROUND + 6, -95], 1.4, 1.5))
  const fan = new THREE.MeshStandardMaterial({ color: '#6b5a3a', emissive: '#ffe2a6', emissiveIntensity: 0 })
  glows.push({ m: fan, k: 1.3 })
  for (let i = 0; i < 6; i++) {
    const [w, y] = [2.3 * 0.79 ** i, GROUND + 17.6 + i * 1.12]
    const arch = new THREE.Shape()
    arch.moveTo(-w, -1).lineTo(w, -1).lineTo(w, 0.2).quadraticCurveTo(w * 0.9, 1.7, 0, 2.1).quadraticCurveTo(-w * 0.9, 1.7, -w, 0.2)
    for (const turn of [0, Math.PI / 2]) g.add(mesh(new THREE.ExtrudeGeometry(arch, { depth: w * 2, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -w), silver, [chr, y, -95], [0, turn, 0]))
    for (const o of [-0.62, -0.32, 0, 0.32, 0.62]) for (const turn of [0, Math.PI / 2]) {
      const pane = new THREE.BufferGeometry()
      const [px, py, s] = [o * w, 1.05 - Math.abs(o) * 0.75, 0.13 + w * 0.05]
      pane.setAttribute('position', new THREE.Float32BufferAttribute([px - s, py - 0.3, w + 0.03, px + s, py - 0.3, w + 0.03, px + o * 0.12, py + 0.34, w + 0.03], 3))
      pane.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2))
      pane.computeVertexNormals()
      g.add(mesh(pane, fan, [chr, y, -95], [0, turn, 0]))
    }
  }
  g.add(mesh(new THREE.ConeGeometry(0.5, 5, 8), silver, [chr, GROUND + 27, -95]))
  // A slim modern tower near the park
  g.add(block(2.6, 24, 2.6, steel, [X + 27, GROUND, -104], 0.9, 1))
}

// The Brooklyn Bridge: two stone towers with pointed arches, and cables hung with lights
function suspension(g: THREE.Group, lamp: THREE.Material) {
  const b = new THREE.Group()
  b.position.set(X - 38, HARBOUR.y, -71)
  b.rotation.y = -0.2
  const [stone, wire, deck] = [mat('#a08a70', 0.9), mat('#8f8b84', 0.6, 0.3), mat('#5d5148', 0.8)]
  const [DECK, TOP, A, HALF] = [5.2, 17.5, 18, 46]
  const front = new THREE.Shape()
  front.moveTo(-3.4, 0).lineTo(3.4, 0).lineTo(3, TOP).lineTo(-3, TOP)
  for (const o of [-1.25, 1.25]) {
    const hole = new THREE.Path()
    hole.moveTo(o - 0.8, DECK + 0.6).lineTo(o + 0.8, DECK + 0.6).lineTo(o + 0.8, 12.4).quadraticCurveTo(o + 0.7, 13.9, o, 14.8).quadraticCurveTo(o - 0.7, 13.9, o - 0.8, 12.4)
    front.holes.push(hole)
  }
  const tower = new THREE.ExtrudeGeometry(front, { depth: 2.4, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -1.2)
  // Turned a little from square, so that the arches are seen from the train
  for (const x of [-A, A]) b.add(mesh(tower, stone, [x, 0, 0], [0, 0.62, 0]), box(7, 0.6, 3.2, stone, [x, TOP + 0.2, 0], [0, 0.62, 0]), box(8, 1.6, 4.4, stone, [x, 0.4, 0], [0, 0.62, 0]))
  b.add(box(HALF * 2, 0.5, 4.2, deck, [0, DECK, 0]))
  for (const o of [-2, 2]) b.add(box(HALF * 2, 0.7, 0.12, wire, [0, DECK + 0.6, o]))
  const high = (x: number) => {
    const side = Math.abs(x)
    if (side > A) return DECK + 0.8 + (TOP - DECK - 0.8) * clamp((HALF - side) / (HALF - A)) ** 1.35
    return DECK + 1.3 + (TOP - DECK - 1.3) * (x / A) ** 2
  }
  for (const o of [-2, 2]) {
    const line = Array.from({ length: 93 }, (_, i) => { const x = -HALF + i * (HALF / 46); return new THREE.Vector3(x, high(x), o) })
    b.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 120, 0.13, 5), wire))
    for (let x = -HALF + 1.5; x < HALF; x += 1.5) if (high(x) - DECK > 0.9) b.add(box(0.05, high(x) - DECK, 0.05, wire, [x, (high(x) + DECK) / 2, o]))
    // Straight stays fan out from the top of each tower.
    for (const x of [-A, A]) for (let i = 1; i < 8; i++) for (const k of [-1, 1]) {
      const reach = i * 1.9
      b.add(box(0.05, Math.hypot(reach, TOP - DECK), 0.05, wire, [x + (k * reach) / 2, (TOP + DECK) / 2, o], [0, 0, k * Math.atan2(reach, TOP - DECK)]))
    }
  }
  for (let x = -HALF + 1; x < HALF; x += 2) b.add(box(0.2, 0.2, 0.2, lamp, [x, high(x) + 0.16, 2]))
  for (let x = -HALF + 2; x < HALF; x += 4) b.add(box(0.16, 0.16, 0.16, lamp, [x, DECK + 1.5, 2.1]))
  g.add(b)
}

// The Statue of Liberty on her star-shaped fort
function liberty(g: THREE.Group, glows: Glow[], lamp: THREE.Material) {
  const s = new THREE.Group()
  s.position.set(X + 37, HARBOUR.y, -62)
  s.rotation.y = -0.35
  const copper = new THREE.MeshStandardMaterial({ color: '#6fae98', emissive: '#4f8f7c', emissiveIntensity: 0, roughness: 0.7 })
  const lit = new THREE.MeshStandardMaterial({ color: '#c9b998', emissive: '#d9b47a', emissiveIntensity: 0, roughness: 0.9 })
  glows.push({ m: copper, k: 0.75 }, { m: lit, k: 0.4 })
  s.add(mesh(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(8, 1.5, 4), mat('#3f4a35', 0.95)))
  s.add(cyl(3, 3.3, 1.2, 11, lit, [0, 1.7, 0]), mesh(new THREE.CylinderGeometry(1.35, 1.9, 3.8, 4).rotateY(Math.PI / 4), lit, [0, 4.1, 0]), box(2.4, 0.26, 2.4, lit, [0, 6.1, 0]))
  const body = lathe([[1, 0], [0.92, 0.8], [0.78, 1.9], [0.72, 2.7], [0.62, 3.2], [0.24, 3.55], [0.2, 3.75]], copper, [0, 6.2, 0], 18)
  s.add(body, mesh(new THREE.SphereGeometry(0.33, 14, 10), copper, [0, 10.2, 0]), cyl(0.36, 0.33, 0.16, 14, copper, [0, 10.44, 0]))
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; s.add(mesh(new THREE.ConeGeometry(0.05, 0.6, 4), copper, [Math.sin(a) * 0.56, 10.5 + Math.cos(a) * 0.42, 0], [0, 0, -a])) }
  // The right arm up with the torch, the left arm holding the tablet
  s.add(cyl(0.13, 0.22, 2, 8, copper, [-0.75, 10.35, 0], [0, 0, 0.32]), cyl(0.24, 0.1, 0.3, 10, copper, [-1.08, 11.45, 0]), mesh(new THREE.SphereGeometry(0.24, 10, 8), lamp, [-1.08, 11.78, 0]))
  s.add(cyl(0.14, 0.2, 1.1, 8, copper, [0.66, 9.1, 0.2], [0.3, 0, 0.5]), box(0.2, 1, 0.66, copper, [0.86, 8.8, 0.42], [0, 0, -0.15]))
  g.add(s)
}
