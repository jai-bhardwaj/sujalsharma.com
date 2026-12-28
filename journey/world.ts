import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { seedBook, type Book } from './engine'
import { GAP, LAST, TUNNELS, between, cant, clamp, curve, grade, ramp, reseed, dropPictures, paintAt, resetMats, seen, trackY, trackZ, type V3 } from './kit'
import { MIRRORED } from './harbour'
import { HARBOUR, mountains, plants, railway, ridges, terrain, water } from './land'
import { dropSurfaces } from './surfaces'
import { createPlaces, type Sign } from './places'
import { createTrain } from './train'

// A lamp that is off, or too far away to reach a pixel, adds nothing to it. three.js works its full light out all the same, so skip that.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(getPointLightInfo|getSpotLightInfo)([\s\S]*?)(RE_Direct\( directLight,[^;]*;)/g,
  '$1$2if ( directLight.visible ) { $3 }',
)

// One continuous 3D world. The page's scroll position is a journey value `t`:
// 0 is the start, 1 the first stop, and so on. Everything on screen follows from it.

export type { Sign }
// What the driver sees: place on the line, speed in km/h, and how hard the motor and the brake work.
export type Ride = { t: number; kmh: number; power: number; brake: number; night: number; dest: number }
export type World = {
  /** Settles once the first picture can be drawn. */
  ready: Promise<void>
  go: (t: number) => void
  point: (x: number, y: number) => void
  pick: (x: number, y: number) => number
  book: (book: Book) => void
  quote: (ok: boolean) => void
  lanterns: (lit: readonly boolean[]) => void
  drive: (tell: ((now: Ride) => void) | null) => void
  ride: (stop: number) => void
  throttle: (v: number) => void
  whistle: (on: boolean) => void
  clear: (top: number) => void
  onTrain: (x: number, y: number) => boolean
  celebrate: (stop: number) => void
  resize: () => void
  dispose: () => void
}

// Whole numbers are the stops. Between them the camera swings past the train.
const CAMERA: readonly (readonly [number, V3, V3])[] = [
  [0, [13, 3.4, 30], [0, 5.2, -4]],
  [0.5, [16, 5, 14], [3, 2.4, 0]],
  [1, [-4, 4.6, 33], [0, 5.4, -6]],
  [1.5, [-15, 6, 16], [4, 2.6, 0]],
  [2, [6, 4, 34], [0, 6, -6]],
  [2.5, [19, 3, 25], [0, 0.4, 0]],
  [3, [-5, 4.4, 34], [0, 5.8, -6]],
  [3.5, [36, 5.5, 13], [12, 3.6, 0]],
  [4, [5, 7.6, 35], [0, 5.3, -6]],
  [4.5, [-14, 5.5, 18], [3, 2.4, 0]],
  [5, [-4, 4.8, 33], [0, 5.4, -6]],
  [5.5, [18, 1.5, 24], [2, 0.4, 0]],
  [6, [4, 4.2, 33], [0, 5.6, -6]],
  [6.5, [36, 5.5, 13], [12, 3.6, 0]],
  [7, [6, 4.6, 33], [0, 5.6, -6]],
]

type Mood = { t: number; top: string; low: string; cloud: string; ray: string; sun: number; fill: number; env: number; night: number; dir: V3; disc: V3 }
const MOODS: readonly Mood[] = [
  { t: 0, top: '#2b4f9e', low: '#ffb27a', cloud: '#ffd3b5', ray: '#ffc48e', sun: 3.6, fill: 0.9, env: 0.55, night: 0, dir: [16, 15, 22], disc: [0.62, 0.075, -1] },
  { t: 1, top: '#3278bd', low: '#f4dcb4', cloud: '#fff6e8', ray: '#ffdfae', sun: 4.1, fill: 0.9, env: 0.7, night: 0, dir: [-18, 24, 20], disc: [-0.7, 0.75, -1] },
  { t: 2, top: '#1f68bd', low: '#d3e6ea', cloud: '#ffffff', ray: '#fff6e6', sun: 4.2, fill: 0.95, env: 0.75, night: 0, dir: [-14, 28, 22], disc: [-0.4, 1, -1] },
  { t: 2.5, top: '#2c5cab', low: '#f5cd9a', cloud: '#ffe3c4', ray: '#ffd9a0', sun: 4.1, fill: 0.86, env: 0.64, night: 0.02, dir: [-19, 20, 21], disc: [0.1, 0.45, -1] },
  { t: 3, top: '#3b3f8f', low: '#ff9a56', cloud: '#ff9f86', ray: '#ffab66', sun: 3.9, fill: 0.75, env: 0.5, night: 0.12, dir: [-22, 13, 20], disc: [0.55, 0.1, -1] },
  // The sun goes down, and the moon comes up in its place.
  { t: 3.3, top: '#22246b', low: '#b8597a', cloud: '#80568c', ray: '#d79ab4', sun: 1.9, fill: 0.62, env: 0.34, night: 0.55, dir: [-6, 17, 20], disc: [0.58, -0.14, -1] },
  { t: 3.65, top: '#0a123a', low: '#524e92', cloud: '#4b4180', ray: '#8fa8ff', sun: 0.85, fill: 0.5, env: 0.2, night: 1, dir: [14, 26, 18], disc: [0.6, 0.62, -1] },
  { t: 4.3, top: '#0a123a', low: '#524e92', cloud: '#4b4180', ray: '#8fa8ff', sun: 0.85, fill: 0.5, env: 0.2, night: 1, dir: [14, 26, 18], disc: [0.6, 0.62, -1] },
  // Moonlight on snow
  { t: 5, top: '#101f55', low: '#5468ad', cloud: '#4d5fa2', ray: '#b4c8ff', sun: 1.15, fill: 0.56, env: 0.24, night: 1, dir: [14, 26, 18], disc: [0.6, 0.62, -1] },
  { t: 5.7, top: '#0b1542', low: '#454c94', cloud: '#45427e', ray: '#a5aeff', sun: 1, fill: 0.55, env: 0.22, night: 1, dir: [14, 26, 18], disc: [0.6, 0.62, -1] },
  { t: 6.2, top: '#0b1542', low: '#3d4a94', cloud: '#38427e', ray: '#8fa8ff', sun: 0.85, fill: 0.5, env: 0.2, night: 1, dir: [14, 26, 18], disc: [0.6, 0.62, -1] },
  { t: 6.62, top: '#16275f', low: '#9a5f86', cloud: '#75598b', ray: '#c3a5d6', sun: 1.6, fill: 0.64, env: 0.34, night: 0.58, dir: [15, 21, 20], disc: [0.1, -0.16, -1] },
  { t: 7, top: '#1d3f8c', low: '#f2895a', cloud: '#e08d80', ray: '#ffcb98', sun: 3.6, fill: 0.9, env: 0.6, night: 0, dir: [16, 16, 22], disc: [-0.42, 0.09, -1] },
]

const GLOW = 0.34
const SPRING = 7.5
const FAST = 65 / 13 // km/h for each unit a second
const smooth = (x: number) => x * x * (3 - 2 * x)
function between2<T>(keys: readonly T[], at: (k: T) => number, t: number): [T, T, number] {
  let i = keys.length - 2
  while (i > 0 && at(keys[i]) > t) i--
  const [a, b] = [keys[i], keys[i + 1]]
  return [a, b, smooth(clamp((t - at(a)) / (at(b) - at(a))))]
}

const SKY = `
uniform vec3 top, low, cloud, glow, disc; uniform float time, night, aurora; varying vec3 dir;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.; a *= .5; } return s; }
void main(){
  vec3 d = normalize(dir); float h = max(d.y, 0.);
  vec3 col = mix(low, top, pow(smoothstep(0., .62, h), .62));
  float s = max(dot(d, normalize(disc)), 0.);
  col += glow * (pow(s, 7.) * .28 + pow(s, 60.) * .4) * (1. - night * .75);
  vec2 p = d.xz / (h + .22) * vec2(.9, 1.7) + vec2(time * .006, 0.);
  float f = fb(p + fb(p * 1.4) * .5);
  float c = smoothstep(.46, .78, f) * smoothstep(.015, .16, h) * (1. - smoothstep(.55, .95, h));
  col = mix(col, cloud * (.82 + .3 * smoothstep(.5, .85, f)), c * mix(.82, .42, night));
  if (aurora > .01) {
    // Northern lights: two folded curtains, bright at the lower edge and fading upwards
    float x = atan(d.x, -d.z) * 2.2;
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      float edge = .1 + k * .1 + .05 * sin(x * (1.3 + k * .6) + time * .05 + k * 2.) + .05 * (vn(vec2(x * 1.7 + time * .03, k * 9.)) - .5);
      float up = (d.y - edge) / (.3 + k * .08);
      float rays = .45 + .75 * vn(vec2(x * 13. + time * .12, k * 5. + up * .6)) * vn(vec2(x * 4. - time * .05, k * 7.));
      float veil = smoothstep(-.05, .06, up) * exp(-max(up, 0.) * 3.2) * rays * smoothstep(.2, .55, vn(vec2(x * .8 + time * .015, k * 3. + 4.)));
      col += mix(vec3(.05, .62, .36), vec3(.34, .18, .7), smoothstep(.1, .8, up)) * veil * aurora * (.75 - k * .2);
    }
  }
  float r = mix(.9993, .99955, night);
  col += mix(glow * 5., vec3(1.5, 1.45, 1.25), night) * smoothstep(r - .0002, r, s);
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function createWorld(canvas: HTMLCanvasElement, signs: readonly Sign[], titles: readonly string[], still: boolean, lite = false): World {
  reseed()
  resetMats()
  dropSurfaces()
  const light = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches
  paintAt(lite ? 0.35 : light ? 0.5 : 1)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: light, powerPreference: 'high-performance' })
  // Asking every shader for its error log makes the page wait for the graphics card, once for each of about 60 shaders.
  renderer.debug.checkShaderErrors = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.04
  const scene = new THREE.Scene()
  const fog = new THREE.Fog('#fff', 46, 230)
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 900)

  const uniforms = {
    top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, glow: { value: new THREE.Color() },
    disc: { value: new THREE.Vector3(0, 1, -1) }, time: { value: 0 }, night: { value: 0 }, aurora: { value: 0 },
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: SKY,
  }))
  const mood = (t: number) => {
    const [a, b, k] = between2(MOODS, (m) => m.t, t)
    const c = (into: THREE.Color, x: string, y: string) => into.set(x).lerp(new THREE.Color(y), k)
    const n = (x: number, y: number) => x + (y - x) * k
    const v = (into: THREE.Vector3, x: V3, y: V3) => into.set(n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2]))
    return { a, b, c, n, v }
  }
  const setSky = (t: number) => {
    const { a, b, c, n, v } = mood(t)
    c(uniforms.top.value, a.top, b.top)
    c(uniforms.low.value, a.low, b.low)
    c(uniforms.cloud.value, a.cloud, b.cloud)
    c(uniforms.glow.value, a.ray, b.ray)
    v(uniforms.disc.value, a.disc, b.disc)
    uniforms.night.value = n(a.night, b.night)
  }

  // Reflections come from the scene's own sky.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new THREE.Scene()
  setSky(0.6)
  room.add(sky)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(690, 24).rotateX(-Math.PI / 2).translate(0, -30, 0), new THREE.MeshBasicMaterial({ color: '#4d5138' }))
  room.add(floor)
  scene.environment = pmrem.fromScene(room, 0.02).texture
  pmrem.dispose()

  const starAt: number[] = []
  for (let i = 0; i < 900; i++) {
    const a = between(0, Math.PI * 2)
    const y = between(0.06, 0.95)
    const r = Math.sqrt(1 - y * y)
    starAt.push(Math.cos(a) * r * 680, y * 680, Math.sin(a) * r * 680)
  }
  const starMat = new THREE.PointsMaterial({ color: new THREE.Color(1.5, 1.5, 1.7), size: 2.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starAt, 3)), starMat)
  // Drawn last, so the costly cloud shader only runs where the sky really shows.
  sky.renderOrder = 10
  const dome = new THREE.Group()
  dome.add(sky, stars)

  const sun = new THREE.DirectionalLight('#fff', 3)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(lite ? 1024 : light ? 1536 : 3072)
  renderer.shadowMap.autoUpdate = false
  sun.shadow.radius = 3
  sun.shadow.intensity = 0.8
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 40, bottom: -30, near: 1, far: 170 })
  sun.shadow.normalBias = 0.06
  const fill = new THREE.HemisphereLight('#cfe0ff', '#8d8a52', 1)
  const pool = new THREE.PointLight('#ffb765', 0, 42, 1.3)
  scene.add(dome, sun, sun.target, fill, pool)

  const time = { value: 0 }
  const sea = water()
  const hills = ridges()
  const peaks = mountains()
  const ground = terrain()
  const { wood, mow } = plants(light || lite, time)
  scene.add(ground, sea.mesh, wood, railway(), ...peaks.meshes, ...hills)
  const places = createPlaces(scene, signs, light, sea.map)
  // What the lake mirrors: the sky, the far shore and the city
  dome.traverse((o) => o.layers.enable(MIRRORED))
  for (const o of [...peaks.meshes, ...hills]) o.layers.enable(MIRRORED)
  const shore = new THREE.Vector3()
  for (const group of [ground, wood]) for (const o of group.children) {
    if (!(o instanceof THREE.Mesh)) continue
    const ball = o instanceof THREE.InstancedMesh ? o.boundingSphere : o.geometry.boundingSphere
    if (!ball || (o instanceof THREE.InstancedMesh && o.count > 1000)) continue
    shore.copy(ball.center)
    if (Math.abs(shore.x - HARBOUR.x) < HARBOUR.rx + 40 && shore.z < 40) o.layers.enable(MIRRORED)
  }
  const train = createTrain(scene)
  // The mirror sees every light, the headlight too. With one light fewer it would need its own copy of each shader.
  scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enable(MIRRORED) })

  // Place names stand in the sky, behind the landmarks and in front of the hills.
  type Title = { m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; w: number; h: number }
  const letters = titles.map((text): Title => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, toneMapped: false, color: new THREE.Color().setScalar(light ? 1 : 1.1) }))
    m.renderOrder = 1
    m.name = text
    scene.add(m)
    return { m, w: 1, h: 1 }
  })
  // `size` is the font size in real screen pixels, so the letters are never stretched.
  const drawTitle = (t: Title, stacked: boolean, size: number) => {
    const lines = stacked ? t.m.name.split(' ') : [t.m.name]
    const el = document.createElement('canvas')
    const c = el.getContext('2d')
    if (!c) return
    const font = `800 ${size}px "Big Shoulders Variable", "Arial Narrow", sans-serif`
    c.font = font
    const box = lines.map((l) => c.measureText(l))
    const cap = c.measureText('H').actualBoundingBoxAscent
    const lead = cap * 1.12
    el.width = Math.ceil(Math.max(...box.map((b) => b.actualBoundingBoxLeft + b.actualBoundingBoxRight))) + 24
    el.height = Math.ceil(cap + lead * (lines.length - 1)) + 24
    c.font = font
    c.fillStyle = '#fff'
    lines.forEach((l, i) => c.fillText(l, 12 + box[i].actualBoundingBoxLeft, 12 + cap + i * lead))
    const tex = new THREE.CanvasTexture(el)
    tex.onUpdate = () => { el.width = el.height = 0 }
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const old = t.m.material.map
    old?.dispose()
    if (old?.image instanceof HTMLCanvasElement) old.image.width = old.image.height = 0
    t.m.material.map = tex
    t.m.material.needsUpdate = !old
    t.w = el.width
    t.h = el.height
  }

  const look = new THREE.Vector3()
  const aim = (t: number, qx: number, qy: number) => {
    const cx = t * GAP
    const at = clamp(Math.floor(t * 2), 0, CAMERA.length - 2)
    const k = clamp(t * 2 - at)
    const tall = clamp(1.25 - camera.aspect)
    const reach = 1 + tall * 0.42
    // The camera rests at each stop and sweeps through the halfway points without pausing.
    const v = (i: 1 | 2, j: 0 | 1 | 2) => {
      const key = (n: number) => CAMERA[clamp(n, 0, CAMERA.length - 1)][i][j]
      const pull = (n: number) => (n % 2 ? (key(n + 1) - key(n - 1)) / 2 : 0)
      const [k2, k3] = [k * k, k * k * k]
      return key(at) * (2 * k3 - 3 * k2 + 1) + pull(at) * (k3 - 2 * k2 + k) + key(at + 1) * (3 * k2 - 2 * k3) + pull(at + 1) * (k3 - k2)
    }
    const z = trackZ(cx + 5)
    const wide = Math.abs(trackZ(cx + 9) - trackZ(cx - 9)) * 0.45
    // Draw back to show a whole tunnel hill, then drop to meet the train as it comes out.
    const over = Math.max(...TUNNELS.map((c) => { const u = clamp((cx - c + 17) / 22, -1, 1); return (1 - u * u) ** 2 }))
    const y = trackY(cx)
    look.set(cx + v(2, 0) + tall * 2.6 + qx * 0.4, y + v(2, 1) + tall * 1.2, z * 0.9 + v(2, 2))
    camera.position.set(cx + v(1, 0) * reach + qx * 1.8, y + v(1, 1) + over * 13 - qy * 0.7, z + v(1, 2) * reach + over * (30 - Math.min(0, z)) + wide)
    camera.lookAt(look)
    camera.updateMatrixWorld()
  }

  // Driving: the camera rides beside and above the train and looks down the line.
  const seat = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const beside = new THREE.Vector3()
  const chase = (front: number, k: number, qx: number, qy: number) => {
    const tall = clamp(1.25 - camera.aspect)
    // Inside a tunnel the camera drops in behind the train, then swings out again.
    const near = Math.min(...TUNNELS.map((t) => Math.abs(front - 10 - t)))
    const tuck = 1 - ramp(17, 36, near)
    const mix = (a: number, b: number) => a + (b - a) * tuck
    // Outside, it turns with the track, a little behind the train, so every bend swings the view.
    const m = (0.8 * (trackZ(front + 12) - trackZ(front - 24))) / 36
    const n = Math.hypot(1, m)
    const place = (along: number, side: number): [number, number] => [front + (along - m * side) / n, trackZ(front) + (along * m + side) / n]
    const [sx, sz] = place(-21 - tall * 9 - pace * 0.12, 8.5 - tall * 3)
    const [lx, lz] = place(13, tall * 2 - 3.2 + qx * 2)
    const [tail, far] = [front - 17, front + 18]
    seat.set(mix(sx, tail), mix((trackY(front - 20) + trackY(front)) / 2 + 8.6 + tall * 3 - qy, trackY(tail) + 4.7), mix(sz, trackZ(tail) + 1.9))
    ahead.set(mix(lx, far), trackY(far) + mix(2.2, 3), mix(lz, trackZ(far)))
    // Pulling into a station, the camera swings down close beside the engine. Leaving, it draws back again.
    const cx = front - 8.4
    const gone = cx - Math.round(cx / GAP) * GAP
    const close = (1 - ramp(3, gone > 0 ? 26 : 34, Math.abs(gone))) * (1 - tuck)
    if (close > 0) {
      const [px, pz] = place(-6.5 - tall * 4, 14 + tall * 5)
      const [ax, az] = place(0.4 - tall * 4 + qx, -3)
      seat.lerp(beside.set(px, trackY(cx) + 3.6 + tall * 1.4 - qy * 0.6, pz), close)
      ahead.lerp(beside.set(ax, trackY(front) + 3, az), close)
    }
    camera.position.lerp(seat, k)
    look.lerp(ahead, k)
    camera.lookAt(look)
    camera.rotateZ(-cant(front - 6) * 0.45 * k)
    camera.updateMatrixWorld()
  }
  // How the ride feels: a slow sway that grows with speed, and a nod when the train pulls away, brakes or comes to rest.
  // The view itself never shakes. Knocks and tremble belong to the train (train.ts) and to the phone (Drive.tsx).
  const nod = { x: 0, v: 0 }
  let before = 0
  const sway = (amount: number) => {
    if (!tick) return
    const pull = clamp((felt - before) / tick, -5, 5)
    before = felt
    const n = Math.ceil(tick / 0.004)
    for (let i = 0; i < n; i++) {
      const h = tick / n
      nod.v += (60 * (pull * 0.0036 - nod.x) - 4.2 * nod.v) * h
      nod.x += nod.v * h
    }
    const t = time.value
    const roll = clamp(Math.abs(felt) / 13) * amount
    const wave = (a: number, b: number) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4
    camera.rotateX(nod.x * amount)
    camera.rotateZ(wave(1.6, 2.7) * 0.0035 * roll)
    camera.updateMatrixWorld()
  }
  // Opening: low beside the track while the train pulls in, then back to the full view.
  const opening = (k: number) => {
    const s = 1 - ramp(0.25, 1, k)
    if (s <= 0) return
    camera.position.lerp(seat.set(15.5, 1.7, 15), s)
    look.lerp(ahead.set(-3, 3.4, 0), s)
    camera.lookAt(look)
    camera.updateMatrixWorld()
  }

  const home: number[] = []
  const heights: number[] = []
  const tallAt = (i: number) => heights[i] ?? 0
  const DRAFT = 100
  const placeTitles = () => {
    const side = aside() > 0
    const tall = camera.aspect < 0.9 || side
    const css = canvas.clientHeight
    const short = tall && css < 740
    letters.forEach((l, i) => {
      const stacked = tall && !side && !short
      drawTitle(l, stacked, DRAFT)
      aim(i, 0, 0)
      const depth = 58 * (1 + clamp(1.25 - camera.aspect) * 0.42)
      const high = 2 * depth * Math.tan((camera.fov * Math.PI) / 360)
      const wide = high * camera.aspect
      const fit = () => Math.min((wide * (side ? 0.48 : tall ? 0.9 : 0.88)) / l.w, (high * (side ? 0.27 : short ? 0.155 : tall ? 0.24 : 0.3)) / l.h)
      const pixels = (fit() * css * Math.min(devicePixelRatio, 3)) / high
      drawTitle(l, stacked, Math.round(DRAFT * Math.min(pixels, 4000 / l.w)))
      const s = fit()
      const top = 1 - (2 * (side ? 72 : short ? 88 : tall ? 104 : 96) * clamp(css / 900, 1, 2)) / css
      const ray = new THREE.Vector3(0, top, 0.5).unproject(camera).sub(camera.position)
      const ahead = camera.getWorldDirection(new THREE.Vector3())
      ray.multiplyScalar(depth / ray.dot(ahead))
      l.m.position.copy(camera.position).add(ray).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), (-l.h * s) / 2)
      home[i] = l.m.position.y
      heights[i] = high
      l.m.quaternion.copy(camera.quaternion)
      l.m.scale.set(l.w * s, l.h * s, 1)
    })
  }

  // Two pictures on a computer: a sharp one for rest and a lighter one for moving. Both are kept, so changing between them costs nothing.
  type View = { composer: EffectComposer; bloom: UnrealBloomPass }
  const view = (samples: number): View => {
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }))
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW, 0.5, 1.12)
    const full = bloom.setSize.bind(bloom)
    bloom.setSize = (w, h) => full(w / 2, h / 2)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    return { composer, bloom }
  }
  const [sharp, quick] = light ? [null, null] : [view(devicePixelRatio >= 1.5 ? 2 : 4), view(4)]

  let target = 0
  let shown = 0
  let intro = still ? 1 : 0
  let tell: ((now: Ride) => void) | null = null
  let lever = 0
  let grip = 0
  let dest = -1
  let backward = false
  let felt = 0
  let cab = 0
  let lift = 0
  let wanted = 0
  let squeeze = 1
  let wantSqueeze = 1
  let wasCab = false
  let speed = 0
  let tick = 0
  let [px, py, qx, qy, raf, last] = [0, 0, 0, 0, 0, 0]

  const lines = new THREE.Matrix4()
  const pose = (t: number) => {
    setSky(t)
    const { a, b, c, n, v } = mood(t)
    const night = uniforms.night.value
    uniforms.time.value = time.value
    uniforms.aurora.value = ramp(4.35, 4.7, t) * (1 - ramp(5.3, 5.62, t))
    fog.color.copy(uniforms.low.value)
    fog.near = 46 - night * 14
    c(sun.color, a.ray, b.ray)
    sun.intensity = n(a.sun, b.sun)
    fill.intensity = n(a.fill, b.fill) * 1.45
    scene.environmentIntensity = n(a.env, b.env)
    const cx = t * GAP
    v(sun.position, a.dir, b.dir).multiplyScalar(1.9).add(look.set(cx, 0, -6))
    sun.target.position.set(cx, 0, -6)
    sun.position.x += cab * 18
    sun.target.position.x += cab * 18
    starMat.opacity = night
    stars.visible = night > 0.02
    pool.intensity = night * 46
    pool.position.set(cx + 1.5, trackY(cx) + 6 + cab * 3, trackZ(cx) - 2 + cab * 9)
    hills.forEach((h, i) => h.material.color.copy(uniforms.low.value).lerp(uniforms.top.value, [0.34, 0.2][i]).multiplyScalar([0.86, 0.95][i]))
    peaks.haze.copy(uniforms.low.value).lerp(uniforms.top.value, 0.4).multiplyScalar(0.86)
    for (const v of [sharp, quick]) if (v) {
      v.bloom.enabled = glows && night > 0.02
      v.bloom.strength = GLOW * night
    }
    for (const g of places.glows) g.m.emissiveIntensity = night * g.k
    letters.forEach((l, i) => {
      // Bright by day. At night any brighter would glow.
      l.m.material.color.setScalar(light ? 1 : 1.7 - 0.6 * ramp(0, 0.1, night))
      l.m.material.opacity = (1 - ramp(0.16, 0.42, Math.abs(t - i))) * (1 - ramp(0, 0.35, cab))
      l.m.visible = l.m.material.opacity > 0
    })
    const up = ramp(0.42, 1, intro)
    // Names keep their place on the screen while the scene behind them lifts.
    letters.forEach((l, i) => { l.m.position.y = home[i] - lift * tallAt(i) })
    letters[0].m.position.y -= (1 - up) * letters[0].m.scale.y * 2.4
    const front = cx + 8.4 - 54 * Math.pow(1 - clamp(intro / 0.92), 2.2)
    train.light(night, uniforms.glow.value, uniforms.low.value)
    train.move(front, night, felt, tick)
    sea.map.offset.set(time.value * 0.012, time.value * 0.008)
    aim(t, qx, qy)
    if (intro < 1) opening(intro)
    if (cab > 0) chase(front, cab * cab * (3 - 2 * cab), qx, qy)
    sway(0.35 + 0.65 * cab)
    seen.setFromProjectionMatrix(lines.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    places.update(t, time.value, still, camera.position, uniforms.low.value)
    dome.position.set(camera.position.x, 0, camera.position.z)
  }

  // Driving. All in units and seconds: a motor with limited power, a brake that takes a moment to bite,
  // drag that grows with speed, and gravity along the whole length of the train.
  let pace = 0
  let effort = 0
  const travel = (step: number) => {
    const n = Math.ceil(step / 0.004)
    const h = step / n
    for (let i = 0; i < n; i++) {
      const s = shown * GAP
      const hill = (grade(s + 6) + grade(s) + grade(s - 6) + grade(s - 12) + grade(s - 18)) / 5
      const v = Math.abs(pace)
      const pull = Math.min(2.7, 15 / Math.max(v, 1))
      // Wheels rub against the rail in a bend, so bends slow the train.
      const bend = Math.abs(curve(s - 8))
      const drag = 0.08 + (0.0064 + 0.05 * bend) * v * v
      const going = Math.sign(pace)
      // Gravity, and the steepest speed at which the train can still stop before the next place it must.
      let a = -5.5 * hill
      const room = Math.max(0, dest >= 0 ? Math.abs(dest * GAP - s) : pace > 0 ? LAST * GAP - s : s)
      const limit = Math.sqrt(2 * 2.1 * room)
      let brake = 0
      if (dest >= 0) {
        const want = Math.min(13, Math.sqrt(8 / Math.max(bend, 0.01)), limit) * Math.sign(dest * GAP - s)
        a = clamp((want - pace) * 6, -3.4, pull * 1.15)
      } else {
        if (lever > 0) a += pace < -0.05 ? 3.2 : pull
        if (lever < 0 && backward) a -= v < 4 ? 1.6 : 0
        else if (lever < 0) brake = 1
        if (v > limit) a = -going * 1.9
        a -= going * drag
      }
      // How hard the pistons work, for the sound and the steam
      const work = clamp(((a + 5.5 * hill) * (going || 1) + (dest >= 0 ? drag : lever > 0 ? drag : 0)) / 2.7)
      effort += (work - effort) * Math.min(1, h * 5)
      grip += (brake - grip) * Math.min(1, h * 7)
      const hold = grip * 3.1
      const next = pace + a * h
      // A brake can stop the train but never push it.
      pace = Math.abs(next) <= hold * h ? 0 : next - Math.sign(next) * hold * h
      if (dest < 0 && !lever && Math.abs(pace) < 0.08 && Math.abs(hill) < 0.02) pace = 0
      shown = clamp(shown + (pace * h) / GAP / Math.hypot(1, trackZ(s + 0.5) - trackZ(s - 0.5), grade(s)), 0, LAST)
      if (dest >= 0 && room < 0.03) { shown = dest; pace = 0; dest = -1 }
      if ((shown === 0 && pace < 0) || (shown === LAST && pace > 0)) pace = 0
    }
  }

  // Each step down draws a little less while moving: fewer pixels, shadows less often, thinner grass.
  // The step is chosen by timing this device behind the loading picture, so nothing has to change during the ride.
  type Step = { scale: number; every: number; lawn: number; glow: boolean }
  const STEPS: readonly Step[] = [
    { scale: 1, every: light ? 2 : 1, lawn: 1, glow: true },
    { scale: 0.87, every: 2, lawn: 0.8, glow: true },
    { scale: 0.75, every: 2, lawn: 0.55, glow: true },
    { scale: 0.62, every: 3, lawn: 0.35, glow: false },
  ]
  let level = 0
  // `moving` and `calm` are shares of the full resolution. At rest a computer never goes below 1.5 real pixels for each page pixel.
  let moving = 1
  let calm = 1
  let slow = false
  let downs = 0
  let was = 0
  let gaps: number[] = []
  let skip = false
  let idle = false
  let glows = true
  let fresh = 0
  let shadowAt = NaN
  let turn = 0
  const draw = () => {
    // Shadows are only redrawn while something that casts one is moving.
    // They stay where they belong between two drawings, so a busy machine can draw them every second or third frame.
    if ((!(Math.abs(shown - shadowAt) <= 1e-5) || time.value < fresh || intro < 1 || still) && (still || ++turn % STEPS[level].every === 0)) {
      renderer.shadowMap.needsUpdate = true
      shadowAt = shown
    }
    const v = resting ? sharp : quick
    if (v) v.composer.render()
    else renderer.render(scene, camera)
  }
  let full = 1
  let ratio = 0
  let resting = true
  let sparks = 0
  // The lowest share of the full resolution, for moving and for rest
  const least = () => (light ? Math.min(1, 1.5 / full) : Math.min(1, 0.8 / full))
  const leastCalm = () => Math.min(1, 1.5 / full)
  const sizes = () => {
    // Resizing the page's own canvas makes a phone stutter, so a phone keeps one size for moving and rest.
    const next = light ? full * moving : full
    if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio) }
    sharp?.composer.setPixelRatio(full * calm)
    quick?.composer.setPixelRatio(full * moving)
    sparks = 0
  }
  const pick = (rest: boolean) => {
    resting = rest
    const now = light ? ratio : full * (rest ? calm : moving)
    if (now !== sparks) { sparks = now; places.sparks.size(now) }
  }
  const ease = () => {
    if (slow) return
    slow = true
    // The shadow size phones use
    if (!light) { sun.shadow.mapSize.setScalar(1536); sun.shadow.map?.dispose(); sun.shadow.map = null; shadowAt = NaN }
  }
  const settle = (to: number) => {
    level = clamp(to, 0, STEPS.length - 1)
    canvas.dataset.step = String(level + 1)
    glows = STEPS[level].glow
    mow(STEPS[level].lawn)
    if (level > 1) ease()
    moving = Math.max(least(), first * STEPS[level].scale)
    sizes()
  }
  // Looks at how long frames usually take. One long pause, such as a page still loading, says nothing.
  // The device was timed before the ride opened, so this only steps in when it has become slower since, for example from heat.
  const judge = (gap: number, rest: boolean) => {
    if (gap > 6000) return
    gaps.push(gap)
    if (gaps.length < 60 && (gaps.length < 3 || gaps.reduce((a, b) => a + b) < 2500)) return
    const typical = gaps.sort((a, b) => a - b)[gaps.length >> 1]
    gaps = []
    if (rest) {
      if (typical > (slow ? 48 : 24) && !light && calm > leastCalm()) { calm = Math.max(leastCalm(), calm * 0.8); sizes() }
      if (typical > (slow ? 48 : 24)) ease()
      return
    }
    // A step that did not help is taken back: something other than the picture is holding this device up, such as its battery saver.
    if (was && typical > was * 0.9) { was = 0; downs = 9; settle(level - 1); return }
    was = 0
    if (typical < 22 || downs > 2 || level === STEPS.length - 1) return
    downs++
    was = typical
    settle(level + 1)
  }
  // Draws the busiest view a few times and waits for the graphics card each time, to see what this device can do.
  const clock = (rest: boolean) => {
    const gl = renderer.getContext()
    const dot = new Uint8Array(4)
    const times: number[] = []
    const start = performance.now()
    const spent = () => performance.now() - start
    for (let i = 0; i < 9 && (i < 5 ? spent() < 1500 : spent() < 500); i++) {
      const from = performance.now()
      shadowAt = NaN
      pick(rest)
      draw()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
      times.push(performance.now() - from)
    }
    // The first one wakes the card up. Of the others the middle one counts, so a single pause changes nothing.
    const kept = (times.length > 1 ? times.slice(1) : times).sort((a, b) => a - b)
    const took = kept[(kept.length - 1) >> 1]
    canvas.dataset.took = took.toFixed(0)
    return took
  }
  const BUDGET = 9
  const measure = () => {
    settle(lite ? 3 : 0)
    for (let i = 0; i < 3 && level < STEPS.length - 1; i++) {
      const took = clock(false)
      if (took <= BUDGET) break
      settle(level + (took > BUDGET * 1.7 ? 2 : 1))
    }
    if (level > 1 && !light) calm = leastCalm()
    if (!light) {
      const took = clock(true)
      if (took > 13) { calm = Math.max(leastCalm(), calm * Math.sqrt(13 / took)); sizes() }
    }
  }
  let first = 1
  // The size of the canvas on the page, read only when it changes, because reading it makes the browser lay the page out
  let [wide, high] = [canvas.clientWidth, canvas.clientHeight]
  const aside = () => (wide > 640 && high <= 480 ? 1 : 0)
  let plain = false
  const lens = () => {
    const base = camera.aspect < 0.9 ? 40 : 32
    camera.fov = base + cab * ((camera.aspect < 0.9 ? 16 : 14) + Math.min(5, Math.abs(pace) * 0.28))
    const [w, h] = [wide, high]
    // Tall text leaves less room, so the whole picture shrinks towards the top of the screen.
    // On a phone held sideways the text is on the left, and the picture moves to the right.
    const beside = plain ? 0 : aside() * (1 - cab)
    const y = h * ((camera.aspect < 0.9 ? 0.09 : 0.07) + lift * (1 - cab)) - (44 * (1 - squeeze)) / squeeze
    camera.setViewOffset(w, h, w / 2 - (w * (0.5 + 0.235 * beside)) / squeeze, y, w / squeeze, h / squeeze)
    camera.updateProjectionMatrix()
  }
  const frame = (now: number) => {
    raf = 0
    // At a stop the picture stays sharp and the birds, traffic and smoke stay alive. A slow machine draws every second frame there.
    if (idle && slow && (skip = !skip)) { ask(); return }
    const gap = last ? now - last : 16
    const dt = Math.min(0.05, gap / 1000)
    last = now
    if (still) shown = target
    else {
      // A critically damped spring: it starts and stops softly, at the same pace at any frame rate.
      const step = Math.min(0.1, gap / 1000)
      if (intro < 1) intro = Math.min(1, intro + step * (target > 0.01 || tell ? 1.4 : 0.3))
      if (tell || cab > 0) {
        cab = clamp(cab + (tell ? step : -step) / 1.3)
      }
      if (tell) {
        travel(step)
        target = shown
        speed = 0
        tell({ t: shown, kmh: Math.abs(pace) * FAST, power: effort, night: uniforms.night.value, brake: grip, dest })
      } else {
        const away = shown - target
        const push = (speed + SPRING * away) * step
        const fade = Math.exp(-SPRING * step)
        speed = (speed - SPRING * push) * fade
        shown = target + (away + push) * fade
        if (Math.abs(shown - target) < 4e-4 && Math.abs(speed) < 2e-3) { shown = target; speed = 0 }
      }
      const ease = 1 - Math.exp(-dt * 5.5)
      qx += (px - qx) * ease
      qy += (py - qy) * ease
      time.value += dt
    }
    if (cab > 0 || wasCab) lens()
    wasCab = cab > 0
    if (squeeze !== wantSqueeze) {
      squeeze = still || Math.abs(wantSqueeze - squeeze) < 5e-4 ? wantSqueeze : squeeze + (wantSqueeze - squeeze) * (1 - Math.exp(-dt * 5))
      lens()
    }
    if (lift !== wanted) {
      lift = still || Math.abs(wanted - lift) < 5e-4 ? wanted : lift + (wanted - lift) * (1 - Math.exp(-dt * 5))
      lens()
    }
    const rest = still || (lift === wanted && squeeze === wantSqueeze && shown === target && time.value > fresh && intro === 1 && !tell && cab === 0)
    // What the carriages feel: the real speed when driving, the pace of the scroll otherwise, and the stop on arrival.
    tick = still ? 0 : dt
    const pulling = intro < 1 ? (54 * 2.2 * Math.pow(1 - clamp(intro / 0.92), 1.2) * 0.3) / 0.92 : 0
    felt = tell ? pace : clamp(speed * GAP * 0.25 + pulling, -16, 16)
    if (rest !== idle) gaps = []
    idle = rest
    pick(rest)
    pose(shown)
    draw()
    if (still) { last = 0; return }
    judge(gap, rest)
    ask()
  }
  const ask = () => { if (ready && !raf) raf = requestAnimationFrame(frame) }
  let ready = false
  let gone = false
  let size = ''
  const resize = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    full = Math.min(devicePixelRatio, light ? 3 : 2, Math.sqrt((lite ? 1e6 : light ? 1.9e6 : 5.6e6) / (w * h)))
    if (size === `${w} ${h} ${full}`) return
    size = `${w} ${h} ${full}`
    wide = w
    high = h
    ratio = 0
    // While moving, a large window draws no more pixels than a small one, but never less than one for each page pixel.
    first = light ? 1 : Math.min(1, Math.max(Math.sqrt(2.2e6 / (w * h)), 1) / full)
    moving = Math.max(least(), first * STEPS[level].scale)
    calm = Math.max(leastCalm(), calm)
    renderer.setSize(w, h, false)
    for (const v of [sharp, quick]) v?.composer.setSize(w, h)
    sizes()
    pick(resting)
    camera.aspect = w / h
    const rest = [lift, squeeze]
    lift = 0
    squeeze = 1
    plain = true
    lens()
    placeTitles()
    plain = false
    ;[lift, squeeze] = rest
    lens()
    ask()
  }
  resize()

  // Prepare every shader, model and texture now, so nothing stalls the first time it comes into view.
  const all: { o: THREE.Object3D; culled: boolean; visible: boolean }[] = []
  intro = 1
  places.setBook(seedBook())
  pose(3.6)
  scene.updateMatrixWorld()
  scene.traverse((o) => { all.push({ o, culled: o.frustumCulled, visible: o.visible }); o.frustumCulled = false; o.visible = true })
  // The graphics card builds all the shaders side by side while the page stays free. The first picture follows when they are done.
  // A tiny picture of the same kind is enough to build them for.
  let probe: THREE.WebGLRenderTarget | null = null
  if (sharp) { probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); renderer.setRenderTarget(probe) }
  canvas.dataset.stage = 'shaders'
  renderer.compile(scene, camera)
  if (!sharp) {
    // A phone draws straight onto the page, but the harbour's mirror is still a picture of its own, and what it shows needs shaders for that.
    probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    renderer.setRenderTarget(probe)
    const mirror = new THREE.Layers()
    mirror.set(MIRRORED)
    const done = new Set<string>()
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points) || !o.layers.test(mirror)) return
      const key = `${[o.material].flat().map((m: THREE.Material) => m.id)} ${o instanceof THREE.InstancedMesh} ${o.receiveShadow}`
      if (done.has(key)) return
      done.add(key)
      renderer.compile(o, camera, scene)
    })
  }
  renderer.setRenderTarget(null)
  probe?.dispose()
  // Pictures and shapes now live on the graphics card. Letting go of the originals is what keeps the page inside a phone's memory.
  const release = () => {
    dropPictures((t) => (renderer.properties.get(t) as { __version?: number }).__version === t.version)
    for (const { o } of all) {
      if (!(o instanceof THREE.Mesh) || places.lamps.includes(o)) continue
      const g: THREE.BufferGeometry = o.geometry
      if (!g.boundingBox) g.computeBoundingBox()
      if (!g.boundingSphere) g.computeBoundingSphere()
      for (const a of [...Object.values(g.attributes), g.index]) {
        if (a instanceof THREE.BufferAttribute && !(a instanceof THREE.InstancedBufferAttribute) && a.usage === THREE.StaticDrawUsage) a.array = a.array.slice(0, 0)
      }
    }
  }
  const nap = () => new Promise((r) => setTimeout(r, 8))
  // Waits until the graphics card has done everything it was given, while the page stays free
  const caughtUp = async () => {
    const gl = renderer.getContext() as WebGL2RenderingContext
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const until = performance.now() + 10000
    do await nap(); while (mark && !gone && !gl.isContextLost() && performance.now() < until && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED)
    gl.deleteSync(mark)
  }
  const open = async () => {
    // Every shader, not only the last one of each material. Asking for one that is not done would hold the page up.
    const until = performance.now() + 20000
    while (!gone && performance.now() < until && renderer.info.programs?.some((p) => !(p as unknown as { isReady: () => boolean }).isReady())) await nap()
    await caughtUp()
    if (gone) return
    // The first picture sends every shape and texture to the graphics card, so it is made in parts, with a breath after each.
    canvas.dataset.stage = 'first pictures'
    const parts = 12
    const drawn = all.filter(({ o }) => 'geometry' in o)
    const masks = drawn.map(({ o }) => o.layers.mask)
    for (const { o } of drawn) o.layers.mask = 0
    for (let k = 0; k < parts; k++) {
      const [a, b] = [Math.floor((drawn.length * k) / parts), Math.floor((drawn.length * (k + 1)) / parts)]
      for (let i = a; i < b; i++) drawn[i].o.layers.mask = masks[i]
      for (const rest of quick ? [true, false] : [true]) { renderer.shadowMap.needsUpdate = true; pick(rest); draw() }
      for (let i = a; i < b; i++) drawn[i].o.layers.mask = 0
      await caughtUp()
      if (gone) return
    }
    drawn.forEach(({ o }, i) => { o.layers.mask = masks[i] })
    for (const { o, culled, visible } of all) { o.frustumCulled = culled; o.visible = visible }
    release()
    canvas.dataset.stage = 'timing'
    if (!still) {
      pose(2.46)
      scene.updateMatrixWorld()
      measure()
    }
    shadowAt = NaN
    intro = still ? 1 : 0
    ready = true
    canvas.dataset.stage = 'ride'
    ask()
  }
  const opened = open()

  const caster = new THREE.Raycaster()
  return {
    ready: opened,
    go: (t) => { if (!tell) target = clamp(t, 0, LAST); ask() },
    point: (x, y) => { if (!still && !slow) { px = x; py = y } },
    pick: (x, y) => {
      caster.setFromCamera(new THREE.Vector2(x, y), camera)
      const hit = caster.intersectObjects(places.lamps, false)[0]
      return hit ? places.lamps.findIndex((l) => l === hit.object) : -1
    },
    book: (b) => { places.setBook(b); fresh = time.value + 3; ask() },
    quote: (ok) => { places.quote(ok); fresh = time.value + 3; ask() },
    lanterns: (lit) => { places.light(lit); fresh = time.value + 3; ask() },
    drive: (f) => { tell = f; lever = grip = pace = effort = 0; dest = -1; ask() },
    throttle: (v) => { lever = v; if (v) dest = -1; backward = v < 0 && Math.abs(pace) < 0.3; ask() },
    ride: (i) => { dest = clamp(i, 0, LAST); ask() },
    clear: (top) => {
      const need = aside() && !tell ? 0 : (camera.aspect < 0.9 ? 0.6 : 0.7) - top
      wanted = tell ? 0 : clamp(need, 0, 0.09)
      wantSqueeze = clamp(1 - (need - wanted) * 1.5, 0.56, 1)
      ask()
    },
    whistle: (on) => { train.whistle(on); if (on) places.startle(time.value); fresh = time.value + 4; ask() },
    onTrain: (x, y) => {
      caster.setFromCamera(new THREE.Vector2(x, y), camera)
      return train.hit(caster.ray)
    },
    celebrate: (i) => { if (!still) { places.sparks.burst(i, time.value); fresh = time.value + 5; ask() } },
    resize,
    dispose: () => {
      gone = true
      ready = false
      cancelAnimationFrame(raf)
      for (const v of [sharp, quick]) v?.composer.dispose()
      renderer.dispose()
    },
  }
}
