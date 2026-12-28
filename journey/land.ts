import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GAP, LAST, TUNNELS, VIADUCTS, bake, beside, between, box, cant, canvasTexture, clamp, cyl, fbm, grade, japan, mat, mesh, noise, ramp, rand, slope, SNOWLINE, snowy, trackY, trackZ, type V3 } from './kit'
import { lay, masonry, surfaces } from './surfaces'

// Terrain, water, plants and the railway line itself.

export const RIVER = GAP * 2.5
const TILE = GAP / 2
const FROM = -130
const TO = GAP * LAST + 130
const SEA = -2.3
const BACK = -52
const COAST = GAP * LAST - 14

// The harbour at the order book, with a straight shore on the far side where the city stands
export const HARBOUR = { x: GAP * 4 + 1, z: -47, rx: 68, rz: 39, y: -0.45 }
const harbour = (x: number, z: number) => Math.max(Math.abs(x - HARBOUR.x) / HARBOUR.rx, Math.abs(z - HARBOUR.z) / HARBOUR.rz) > 1.12 ? 0 : 1 - ramp(0.8, 1.04, Math.cbrt(Math.abs((x - HARBOUR.x) / HARBOUR.rx) ** 3 + Math.abs((z - HARBOUR.z) / HARBOUR.rz) ** 3) + (noise(x * 0.09, z * 0.13) - 0.5) * 0.12)
// 1 on the island across the water, where nothing grows between the streets
const island = (x: number, z: number) => (1 - ramp(86, 104, Math.abs(x - HARBOUR.x))) * ramp(-62, -74, z)
// The tea gardens at the start
export const TEA = { x0: -46, x1: 44 }
const tea = (x: number, z: number) => ramp(TEA.x0 - 14, TEA.x0, x) * (1 - ramp(TEA.x1, TEA.x1 + 12, x)) * ramp(-64, -54, z) * (1 - ramp(-9, -7, z))

// Everything that depends only on how far along the line a point is. Neighbouring points share it, so the last one is kept.
const measure = (x: number) => {
  const stop = Math.abs(x - clamp(Math.round(x / GAP), 0, LAST) * GAP)
  return {
    x, z: trackZ(x), y: trackY(x), n: Math.hypot(1, slope(x)), bridged: bridged(x), urban: urban(x),
    calm: 1 - ramp(20, 40, stop),
    knoll: Math.max(...TUNNELS.map((t) => 1 - ramp(9, 36, Math.abs(x - t)))),
    shore: 1 - ramp(84, 140, Math.abs(x - HARBOUR.x)),
    sea: ramp(COAST - 8, COAST + 6, x),
  }
}
let latest: ReturnType<typeof measure> | null = null
const across = (x: number) => (latest?.x === x ? latest : (latest = measure(x)))
// Distance from the track, measured square to it
const off = (x: number, z: number) => {
  const c = across(x)
  return Math.abs(z - c.z) / c.n
}
// 1 where the track stands on arches and the ground falls away beneath it
const bridged = (x: number) => Math.max(...VIADUCTS.map(([a, b]) => ramp(a - 3, a + 5, x) * (1 - ramp(b - 5, b + 3, x))))
// 1 where the three cities stand. The plains of Ghaziabad and Noida and the plateau of Hyderabad are flat, with no mountains.
const CITIES = [1, 2, 3]
export const urban = (x: number) => ramp(24, 92, x) * (1 - ramp(GAP * 3 + 46, GAP * 3 + 92, x))
// Inside a city's streets, where only planted trees grow
const built = (x: number, z: number) => z < -7 && z > -100 && CITIES.some((i) => Math.abs(x - i * GAP) < 50)
// Open hill country: long slopes, folds and rocky shoulders, steeper and higher the further back they are
const wild = (x: number, z: number) => {
  const away = off(x, z)
  const c = across(x)
  const calm = 1 - 0.94 * c.calm * (z < 0 ? 1 - ramp(26, 44, -z) : 0.6)
  // The side the camera travels on stays low, so no bank ever hides the train.
  const near = z > c.z
  const open = near ? 0.2 + 0.8 * ramp(32, 50, away) : 1
  const fold = 1 - Math.abs(noise(x * 0.034 + 30, z * 0.04 + 11) * 2 - 1)
  const apart = ramp(8, 22, away)
  const rough = apart > 0 ? (fbm(x * 0.16, z * 0.16) - 0.4) * 1.5 * apart : 0
  // The ground swells up around a tunnel, so the hill it runs through belongs to the land.
  const knoll = c.knoll * ramp(7.5, 15, away) * (1 - ramp(22, 46, away)) * (near ? 5.5 : 9)
  const flat = (1 - 0.9 * c.urban * (near ? 0.55 : 1)) * (1 - 0.97 * c.shore * ramp(-40, -62, z))
  return Math.max(0, knoll + flat * (ramp(7, 30, away) * (0.3 + noise(x * 0.04, z * 0.045) * 5 + fold * fold * 4.2) * calm * open + rough * calm * open + ramp(30, 108, -z) * (noise(x * 0.02 + 4, z * 0.024) * 21 + fold * 7)))
}

export function heightAt(x: number, z: number) {
  const away = off(x, z)
  let h = wild(x, z)
  const c = across(x)
  const hill = c.y * (1 - c.bridged) * (1 - ramp(5, 24, away))
  h = Math.max(h * ramp(4, 12, away), hill) + Math.min(h, hill) * 0.12 * ramp(5, 12, away)
  const bed = 1 - ramp(8, 14 + Math.max(0, h) * 2.6, Math.abs(x - RIVER - Math.sin(z * 0.06) * 5 * ramp(12, 34, away)))
  h += (-4.8 - h) * bed
  const sea = c.sea * ramp(17, 24, -z)
  h += (-4.8 - h) * sea
  h += (-3.6 - h) * harbour(x, z) * ramp(6.8, 9.5, away)
  return h
}

// The ground as it is drawn: its height at every corner of the mesh, worked out once. `terrain` fills it.
const [Z0, Z1, NX, NZ] = [-118, 100, 64, 150]
const PARTS = Math.ceil((TO - FROM) / TILE)
const [DX, DZ] = [(TO - FROM) / PARTS / NX, (Z1 - Z0) / NZ]
// One spare row on every side, for the slope at the edges
const ROW = NZ + 3
let heights: Float64Array | null = null
const corner = (h: Float64Array, i: number, j: number) => h[(i + 1) * ROW + j + 1]
// Height of the drawn ground between its corners. Thousands of plants ask for it, and it is many times cheaper than `heightAt`.
const drawnAt = (x: number, z: number) => {
  const [a, b] = [(x - FROM) / DX, (z - Z0) / DZ]
  if (!heights || a < 0 || b < 0 || a >= PARTS * NX || b >= NZ) return heightAt(x, z)
  const [i, j] = [Math.floor(a), Math.floor(b)]
  const [u, v] = [a - i, b - j]
  return (corner(heights, i, j) * (1 - u) + corner(heights, i + 1, j) * u) * (1 - v) + (corner(heights, i, j + 1) * (1 - u) + corner(heights, i + 1, j + 1) * u) * v
}

// Turf, heather and bare rock. Rock shows wherever the ground is steep, decided for every pixel.
let turf: THREE.MeshStandardMaterial | null = null
const ground = () => {
  if (turf) return turf
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uGround = { value: surfaces().ground }
    s.uniforms.uRelief = { value: surfaces().relief }
    s.vertexShader = `attribute float snow; varying float vSnow; varying vec3 vAt; varying vec3 vUp; varying mat3 vTurn;\n${s.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vUp = normalize(mat3(modelMatrix) * objectNormal); vTurn = mat3(viewMatrix); vSnow = snow;')
    s.fragmentShader = `varying float vSnow; varying vec3 vAt; varying vec3 vUp; uniform sampler2D uGround, uRelief; float bare; varying mat3 vTurn;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 up = normalize(vUp);
      vec2 p = vAt.xz;
      float fine = texture2D(uGround, p * .19).r;
      float mid = texture2D(uGround, p * .047 + .3).r;
      float wide = texture2D(uGround, p * .013).b;
      float rock = mix(texture2D(uGround, vAt.xy * vec2(.07, .1)).g, texture2D(uGround, vAt.zy * vec2(.07, .1)).g, smoothstep(.35, .65, abs(up.x) / (abs(up.x) + abs(up.z) + .001)));
      float edge = up.y + (fine - .5) * .1 + (wide - .5) * .22;
      bare = 1. - smoothstep(.7, .8, edge);
      vec3 grass = diffuseColor.rgb * (.5 + .62 * fine + .42 * mid);
      grass *= mix(vec3(1.12, 1.02, .8), vec3(.84, .96, .92), smoothstep(.35, .65, wide));
      vec3 stone = mix(vec3(.075, .072, .07), vec3(.36, .34, .315), rock) * (.7 + .6 * wide);
      diffuseColor.rgb = mix(grass, stone, bare);
      // Snow settles on everything that is not too steep, thinner where the ground is rough.
      float drift = vSnow * smoothstep(.56, .74, edge) * smoothstep(.0, .5, vSnow * 1.7 - fine * .55 - wide * .35 + .1);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .71, .84) * (.86 + .16 * fine + .1 * wide), drift);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float close = 1. - smoothstep(50., 120., length(vViewPosition));
        if (close > 0.) {
          vec2 a = texture2D(uRelief, vAt.xz * .19).rg - .5;
          vec2 fx = texture2D(uRelief, vAt.xy * vec2(.07, .1)).ba - .5;
          vec2 fz = texture2D(uRelief, vAt.zy * vec2(.07, .1)).ba - .5;
          vec3 n = normalize(vUp);
          float w = smoothstep(.35, .65, abs(n.x) / (abs(n.x) + abs(n.z) + .001));
          vec3 cliff = mix(vec3(-fx.x, -fx.y, 0.), vec3(0., -fz.y, -fz.x), w) * 2.4;
          normal = normalize(normal + vTurn * mix(vec3(-a.x, 0., -a.y) * 1.3, cliff, bare) * close);
        }
      }`)
  }
  return (turf = m)
}
const MOSS = ['#4b5a30', '#6d7540', '#8d8452', '#66505a', '#b7a888', '#6a6660', '#a5947a', '#77803f'].map((v) => new THREE.Color(v))
// The colour of the open ground: moss, grass, dry straw and patches of heather, with sand by the water
const cover = (c: THREE.Color, x: number, z: number, y: number) => {
  const [deep, grass, straw, heather, sand, , dust, field] = MOSS
  const high = ramp(5, 16, y)
  c.copy(grass).lerp(deep, ramp(0.42, 0.7, noise(x * 0.06 + 7, z * 0.06 + 3)))
  c.lerp(straw, ramp(0.45, 0.75, noise(x * 0.05 + 20, z * 0.06)) * (0.55 + high * 0.35))
  const town = urban(x)
  c.lerp(heather, ramp(0.5, 0.68, fbm(x * 0.045 + 60, z * 0.07 + 9)) * (0.35 + high * 0.5) * (1 - town))
  if (town > 0) {
    // Farmland between the cities, bare trodden earth inside them
    c.lerp(field, town * 0.45)
    const inside = z < 0 ? Math.max(...CITIES.map((i) => 1 - ramp(44, 58, Math.abs(x - i * GAP)))) * ramp(5.5, 8, -z) * (1 - ramp(80, 104, -z)) : 0
    c.lerp(dust, Math.max(inside * 0.9, town * 0.4 * ramp(0.5, 0.75, noise(x * 0.09, z * 0.13 + 40))))
  }
  if (Math.abs(x - HARBOUR.x) < HARBOUR.rx + 8 && z < -7) c.lerp(sand, (1 - ramp(HARBOUR.y + 0.1, HARBOUR.y + 0.9, y)) * 0.8)
  c.lerp(deep, tea(x, z) * 0.55)
  return c.lerp(sand, 1 - ramp(SEA + 0.4, SEA + 1.4, y))
}

export function terrain() {
  const out = new THREE.Group()
  turf = null
  const m = ground()
  const c = new THREE.Color()
  const [, , , , , gravel] = MOSS
  // Cut into tiles, so that only the ground in view is drawn.
  const [z0, z1, parts, nx, nz, dx, dz] = [Z0, Z1, PARTS, NX, NZ, DX, DZ]
  const all = heights ?? new Float64Array((parts * nx + 3) * ROW)
  if (!heights) for (let i = -1; i <= parts * nx + 1; i++) for (let j = -1; j <= nz + 1; j++) all[(i + 1) * ROW + j + 1] = heightAt(FROM + i * dx, z0 + j * dz)
  heights = all
  const n = new THREE.Vector3()
  for (let k = 0; k < parts; k++) {
    const g = new THREE.PlaneGeometry(nx * dx, z1 - z0, nx, nz)
    g.rotateX(-Math.PI / 2)
    const left = FROM + k * nx * dx
    const h = (i: number, j: number) => corner(all, k * nx + i, j)
    const p = g.attributes.position
    const colors = new Float32Array(p.count * 3)
    const snow = new Float32Array(p.count)
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const at = j * (nx + 1) + i
      const [x, z, y] = [left + i * dx, z0 + j * dz, h(i, j)]
      p.setXYZ(at, x, y, z)
      n.set((h(i - 1, j) - h(i + 1, j)) / (2 * dx), 1, (h(i, j - 1) - h(i, j + 1)) / (2 * dz)).normalize()
      g.attributes.normal.setXYZ(at, n.x, n.y, n.z)
      cover(c, x, z, y).lerp(gravel, (1 - ramp(2.2, 3.6, off(x, z))) * (1 - across(x).bridged))
      if (TUNNELS.some((t) => Math.abs(x - t) < 17) && off(x, z) < 6) c.copy(gravel)
      c.toArray(colors, at * 3)
      // The track itself is swept, and only a little snow lies between the rails.
      snow[at] = snowy(x) * (0.42 + 0.58 * ramp(1.8, 4, off(x, z)))
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('snow', new THREE.BufferAttribute(snow, 1))
    g.computeBoundingSphere()
    const tile = new THREE.Mesh(g, m)
    tile.receiveShadow = true
    out.add(tile)
  }
  return out
}

export function water() {
  const n = 128
  const data = new Uint8Array(n * n * 4)
  const wave = (x: number, y: number) => {
    const a = (x / n) * Math.PI * 2
    const b = (y / n) * Math.PI * 2
    return Math.sin(a * 3 + Math.sin(b * 2) * 1.4) + Math.sin(b * 5 + Math.sin(a * 3) * 1.2) * 0.8 + Math.sin(a * 8 + b * 7) * 0.35
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = new THREE.Vector3(wave(x - 1, y) - wave(x + 1, y), wave(x, y - 1) - wave(x, y + 1), 1.4).normalize()
    data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * n + x) * 4)
  }
  const map = new THREE.DataTexture(data, n, n)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(180, 40)
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 420), new THREE.MeshStandardMaterial({ color: '#23505f', roughness: 0.12, metalness: 0.1, normalMap: map, normalScale: new THREE.Vector2(0.35, 0.35) }))
  m.rotation.x = -Math.PI / 2
  m.position.set((FROM + TO) / 2 + 60, SEA, -150)
  return { mesh: m, map }
}

const FUJI = [GAP * 6 + 44, -212] as const
// Real mountains behind the hills, with light and shade on them. The air between turns them the colour of the sky.
export function mountains() {
  const [nx, nz, x0, x1, z0, z1] = [560, 34, -260, 1420, -270, -108]
  const g = new THREE.PlaneGeometry(1, 1, nx, nz)
  const p = g.attributes.position
  const crest = (x: number, y: number) => 1 - Math.abs(noise(x, y) * 2 - 1)
  const tall = (x: number, z: number) => {
    const range = crest(x * 0.011 + 3, z * 0.012) * 0.55 + crest(x * 0.027 + 8, z * 0.03 + 5) * 0.28 + crest(x * 0.07, z * 0.075 + 2) * 0.12 + noise(x * 0.17, z * 0.17) * 0.05
    // The high Himalaya stands behind the first station.
    const high = (1 + 0.06 * (1 - ramp(20, 100, x))) * (1 - 0.96 * ramp(GAP * 3.1, GAP * 3.4, x) * (1 - ramp(GAP * 4.66, GAP * 5.2, x)))
    const tidy = high * (1 - 0.72 * ramp(GAP * 5.45, GAP * 5.7, x))
    // Mount Fuji: one great cone with a broken rim
    const r = Math.hypot(x - FUJI[0], z - FUJI[1])
    const cone = Math.min(74 * Math.exp(-r / 46) + (noise(Math.atan2(z - FUJI[1], x - FUJI[0]) * 5, 3) - 0.5) * 5 * ramp(4, 30, r), 62 + noise(x * 0.2, 7) * 2.4) * (1 - ramp(80, 150, r))
    return Math.max(cone, 2 + tidy * ramp(-104, -215, z) * Math.pow(range, 1.7) * 86 * (1 - 0.72 * ramp(COAST - 90, COAST + 40, x)) * (1 - 0.93 * ramp(56, 128, x) * (1 - ramp(GAP * 3 + 70, GAP * 3 + 190, x))))
  }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz]
    p.setXYZ(j * (nx + 1) + i, x, tall(x, z), z)
  }
  g.computeVertexNormals()
  const haze = { value: new THREE.Color() }
  const m = new THREE.MeshStandardMaterial({ color: '#5d6340', roughness: 1, fog: false })
  m.onBeforeCompile = (s) => {
    s.uniforms.uHaze = haze
    s.uniforms.uGround = { value: surfaces().ground }
    s.vertexShader = `varying vec3 vAt; varying float vSteep;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vSteep = normal.y;')
    s.fragmentShader = `varying vec3 vAt; varying float vSteep; uniform vec3 uHaze; uniform sampler2D uGround;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fold = texture2D(uGround, vAt.xy * vec2(.016, .03)).g;
      float patchy = texture2D(uGround, vAt.xz * .006).b;
      diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + patchy * .7), vec3(.2, .185, .17) * (.5 + fold), 1. - smoothstep(.5, .8, vSteep + (patchy - .5) * .35));
      float cold = smoothstep(${(SNOWLINE[0] - 170).toFixed(1)}, ${(SNOWLINE[1] - 170).toFixed(1)}, vAt.x) * (1. - smoothstep(${(SNOWLINE[2] + 20).toFixed(1)}, ${(SNOWLINE[3] + 20).toFixed(1)}, vAt.x));
      float white = cold * smoothstep(.3, .62, vSteep + (fold - .5) * .5);
      float peak = 1. - smoothstep(62., 72., distance(vAt.xz, vec2(${FUJI[0].toFixed(1)}, ${FUJI[1].toFixed(1)})) + 12. * (fold - .5));
      white = max(white, peak * smoothstep(30., 41., vAt.y + (fold - .5) * 26. + (patchy - .5) * 10.));
      // First light on the snow of the high range
      float east = 1. - smoothstep(50., 110., vAt.x);
      white = max(white, east * smoothstep(24., 36., vAt.y + (fold - .5) * 17. + (patchy - .5) * 12.) * smoothstep(.12, .42, vSteep + (fold - .5) * .3));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.66, .74, .86), vec3(.88, .79, .77), east) * (.8 + .3 * fold), white);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(.3 + (-vAt.z - 108.) * .0027 - vAt.y * .002, 0., .8));`)
  }
  // One shape cut into strips from west to east, so only the part of the range in view is drawn.
  const strips = 14
  const meshes = Array.from({ length: strips }, (_, k) => {
    const [a, b] = [(nx / strips) * k, (nx / strips) * (k + 1)]
    const faces: number[] = []
    const box = new THREE.Box3()
    const at = new THREE.Vector3()
    for (let j = 0; j <= nz; j++) for (let i = a; i <= b; i++) box.expandByPoint(at.fromBufferAttribute(p, j * (nx + 1) + i))
    for (let j = 0; j < nz; j++) for (let i = a; i < b; i++) {
      const q = j * (nx + 1) + i
      faces.push(q, q + nx + 1, q + 1, q + nx + 1, q + nx + 2, q + 1)
    }
    const part = new THREE.BufferGeometry()
    for (const [name, value] of Object.entries(g.attributes)) part.setAttribute(name, value)
    part.setIndex(faces)
    part.boundingBox = box
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    return new THREE.Mesh(part, m)
  })
  return { meshes, haze: haze.value }
}

// The furthest ridges are flat shapes. Their colour is mixed from the sky each frame.
export function ridges() {
  return [[-290, 46, 0.012], [-330, 66, 0.009]].map(([z, tall, f], k) => {
    const s = new THREE.Shape()
    s.moveTo(-500, -8)
    for (let x = -500; x <= 2000; x += 2) s.lineTo(x, 4 + tall * Math.pow((1 - Math.abs(noise(x * f + k * 31, k * 7) * 2 - 1)) * 0.6 + noise(x * f * 2.3 + 9, k * 5) * 0.28 + noise(x * f * 9, k * 3) * 0.12, 1.35) * 1.5 * (1 - 0.88 * ramp(-40, 60, x) * (1 - ramp(GAP * 4 + 170, GAP * 4 + 300, x))))
    s.lineTo(2000, -8)
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ fog: false }))
    m.position.z = z
    return m
  })
}

type Tree = { g: THREE.BufferGeometry; tall: number }
const tint = (g: THREE.BufferGeometry, low: string, high: string, y0: number, y1: number) => {
  const p = g.attributes.position
  const out = new Float32Array(p.count * 3)
  const a = new THREE.Color(low)
  const b = new THREE.Color(high)
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, clamp((p.getY(i) - y0) / (y1 - y0))).toArray(out, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
// The bark takes its colour from a plain corner of the leaf picture.
const plain = (g: THREE.BufferGeometry) => {
  const uv = new Float32Array(g.attributes.position.count * 2)
  for (let i = 0; i < uv.length; i += 2) { uv[i] = 0.018; uv[i + 1] = 0.965 }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}
const trunk = (r: number, h: number, low = '#3b3129', high = '#6d5f50', lean = 0) => {
  const g = new THREE.CylinderGeometry(r * 0.45, r, h, 7, 4).translate(0, h / 2, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean * (p.getY(i) / h) ** 2)
  return plain(tint(g, low, high, 0, h))
}
// Flat pictures of leaves, placed all round a centre. Light falls on them as if the crown were round.
type Leafy = { pos: number[]; nor: number[]; col: number[]; uv: number[] }
const card = (to: Leafy, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, w: number, h: number, heart: V3, fir: boolean, shade: (y: number) => THREE.Color) => {
  const c = shade(at.y)
  const [u0, u1] = fir ? [0.505, 1] : [0, 0.5]
  const corner = (a: number, b: number) => {
    const q = at.clone().addScaledVector(right, a * w).addScaledVector(up, b * h)
    const n = q.clone().sub(new THREE.Vector3(...heart)).normalize()
    to.pos.push(q.x, q.y, q.z)
    to.nor.push(n.x, n.y * 0.8 + 0.35, n.z)
    to.col.push(c.r, c.g, c.b)
    to.uv.push(fir ? u0 + (b + 0.5) * (u1 - u0) : u0 + (a + 0.5) * (u1 - u0), fir ? a + 0.5 : b + 0.5)
  }
  for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) corner(a, b)
}
const sealed = ({ pos, nor, col, uv }: Leafy) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

function treeKinds(fine: boolean): Tree[] {
  let n = 0
  const any = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647 }
  const shades = (low: string, high: string, y0: number, y1: number) => {
    const [a, b] = [new THREE.Color(low), new THREE.Color(high)]
    return (y: number) => a.clone().lerp(b, clamp((y - y0) / (y1 - y0) + any() * 0.3 - 0.15))
  }
  const crown = (balls: readonly (readonly [V3, V3])[], count: number, size: number, shade: (y: number) => THREE.Color, heart: V3) => {
    const to: Leafy = { pos: [], nor: [], col: [], uv: [] }
    for (let i = 0; i < count; i++) {
      const [at, r] = balls[i % balls.length]
      const d = new THREE.Vector3(any() - 0.5, any() * 0.95 - 0.4, any() - 0.5).normalize()
      const k = 0.55 + any() * 0.45
      const q = new THREE.Vector3(at[0] + d.x * r[0] * k, at[1] + d.y * r[1] * k, at[2] + d.z * r[2] * k)
      const face = d.clone().add(new THREE.Vector3(any() - 0.5, any() - 0.5, any() - 0.5).multiplyScalar(1.3)).normalize()
      const right = new THREE.Vector3(0, 1, 0).cross(face).normalize()
      const s = size * (0.75 + any() * 0.5)
      card(to, q, right, face.clone().cross(right), s, s, heart, false, shade)
    }
    return sealed(to)
  }
  const broad = (seedAt: number, low: string, high: string, bark: [string, string], slim: number) => {
    n = seedAt
    const balls: [V3, V3][] = [[[0, 3.9, 0], [1.5 * slim, 1.5, 1.5 * slim]], [[0.95 * slim, 3.1, 0.4], [1.1 * slim, 1, 1]], [[-0.95 * slim, 3.3, -0.3], [1.1 * slim, 1.05, 1]], [[0.1, 5, 0.2], [1 * slim, 1, 1 * slim]]]
    return mergeGeometries([trunk(0.2, 3.9, bark[0], bark[1], 0.25), crown(balls, fine ? 46 : 16, fine ? 1.35 : 2.1, shades(low, high, 2, 5.8), [0, 3.4, 0])])
  }
  const spruce = (seedAt: number) => {
    n = seedAt
    const to: Leafy = { pos: [], nor: [], col: [], uv: [] }
    const shade = shades('#2c3d2a', '#6c8455', 0.8, 7.5)
    // Branches climb the trunk in a spiral, each a little different, so no two rows line up.
    const arms = fine ? 84 : 30
    for (let i = 0; i < arms; i++) {
      const u = Math.pow(i / arms, 0.92)
      const long = (Math.pow(1 - u, 0.8) * 1.95 + 0.22) * (0.72 + any() * 0.5)
      const a = i * 2.39996 + any() * 0.6
      const out = new THREE.Vector3(Math.cos(a), -0.52 + u * 0.75 + (any() - 0.5) * 0.24, Math.sin(a)).normalize()
      const right = new THREE.Vector3(-Math.sin(a), (any() - 0.5) * 0.5, Math.cos(a)).normalize()
      card(to, new THREE.Vector3(0, 1.15 + u * 6.3, 0).addScaledVector(out, long * 0.5), right, out, long * (fine ? 0.85 : 1.25), long * 1.08, [0, 1.9 + u * 5, 0], true, shade)
    }
    return mergeGeometries([trunk(0.16, 7.5), sealed(to)])
  }
  // Tall and open, with a bare reddish trunk
  const pine = (seedAt: number) => {
    n = seedAt
    const balls: [V3, V3][] = [[[0.3, 6.1, 0], [1.6, 0.75, 1.5]], [[-0.9, 5.2, 0.4], [1.1, 0.5, 1]], [[1.3, 5, -0.4], [1, 0.45, 0.9]], [[0.4, 6.9, 0.1], [0.9, 0.5, 0.9]]]
    return mergeGeometries([trunk(0.2, 6.3, '#4a3a30', '#8a573a', 0.35), crown(balls, fine ? 40 : 14, fine ? 1.15 : 1.9, shades('#3c4d34', '#7f9460', 4.4, 7.2), [0.2, 5, 0])])
  }
  // The slim green columns that line streets and schools all over northern India
  const ashoka = (seedAt: number) => {
    n = seedAt
    const balls: [V3, V3][] = Array.from({ length: 7 }, (_, i) => [[0, 1.3 + i * 0.92, 0], [0.78 - i * 0.075, 0.75, 0.78 - i * 0.075]])
    return mergeGeometries([trunk(0.13, 6.4), crown(balls, fine ? 96 : 34, fine ? 1.15 : 1.7, shades('#2c4a22', '#5f7f36', 0.8, 7.4), [0, 3.6, 0])])
  }
  const palm = () => {
    const parts = [tint(new THREE.CylinderGeometry(0.13, 0.22, 6, 7, 6).translate(0, 3, 0), '#5d4b3a', '#8b745b', 0, 6)]
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(2.9, 0.62, 6, 1).translate(1.45, 0, 0)
      const p = g.attributes.position
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j)
        const w = Math.sin(clamp(x / 2.9 + 0.08) * Math.PI) * 0.9 + 0.1
        const up = p.getY(j) * w
        p.setXYZ(j, x, 0.75 * x - 0.42 * x * x - Math.abs(up) * 0.4, up)
      }
      g.computeVertexNormals()
      g.rotateY((i * Math.PI * 2) / 9 + (i % 2) * 0.2).translate(0, 5.95, 0)
      parts.push(tint(g, '#2c5530', '#7c9a4a', 4.6, 6.5))
    }
    const all = mergeGeometries(parts)
    const p = all.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.pow(p.getY(i) / 6, 2) * 0.9)
    return plain(all)
  }
  // Bamboo: a clump of thin jointed stems with light leaves at the top
  const bamboo = (seedAt: number) => {
    n = seedAt
    const parts: THREE.BufferGeometry[] = []
    const to: Leafy = { pos: [], nor: [], col: [], uv: [] }
    const shade = shades('#4f6b2c', '#9db65a', 3, 9)
    for (let i = 0; i < (fine ? 9 : 5); i++) {
      const [x, z, h, lean] = [(any() - 0.5) * 1.9, (any() - 0.5) * 1.9, 7 + any() * 2.4, (any() - 0.5) * 1.6]
      parts.push(trunk(0.075, h, '#66803a', '#a3b45e', lean).translate(x, 0, z))
      for (let k = 0; k < (fine ? 8 : 4); k++) {
        const u = 0.42 + (k / (fine ? 8 : 4)) * 0.6
        const right = new THREE.Vector3(any() - 0.5, (any() - 0.5) * 0.4, any() - 0.5).normalize()
        const s = (fine ? 1.15 : 1.7) * (0.8 + any() * 0.5)
        card(to, new THREE.Vector3(x + lean * u * u + (any() - 0.5) * 0.7, h * u, z + (any() - 0.5) * 0.7), right, new THREE.Vector3(0, 1, 0).cross(right).cross(right).negate().normalize(), s, s * 0.8, [0, h * 0.5, 0], false, shade)
      }
    }
    return mergeGeometries([...parts, sealed(to)])
  }
  return [
    { g: broad(5, '#4a5a30', '#98a45c', ['#3b3129', '#6d5f50'], 1), tall: 1 },
    { g: broad(77, '#5a6234', '#b3ae62', ['#8f8c84', '#d8d4ca'], 0.72), tall: 1.12 },
    { g: spruce(31), tall: 1 },
    { g: pine(12), tall: 1 },
    { g: palm(), tall: 1.1 },
    { g: ashoka(8), tall: 1 },
    { g: broad(41, '#5c6a34', '#a3ab55', ['#4a3f33', '#77685a'], 1.35), tall: 0.92 },
    { g: broad(63, '#7a4326', '#e2622c', ['#5a4c40', '#8b7a68'], 1.3), tall: 0.85 },
    { g: broad(19, '#f08bb4', '#ffe0ec', ['#3a2a28', '#6b5049'], 1.4), tall: 0.82 },
    { g: bamboo(23), tall: 1 },
  ]
}

// Street trees: [city, x, z, kind, size]
const AVENUE: readonly (readonly [number, number, number, number, number])[] = [
  ...[15, 18.4, 21.8, 29, 32.4, 35.8].map((x) => [1, x, -13, 5, 0.95] as const), [1, -45, -13.2, 6, 1.35], [1, 8, -13, 6, 0.9], [1, 47, -14, 7, 1.3], [1, -7.2, -12.9, 6, 0.95],
  ...[-30, 5.2, 16.4, 20, 37.8].map((x) => [2, x, -13, 5, 0.9] as const), [2, -9.8, -13.4, 6, 1.1], [2, -26.8, -13, 7, 1.2], [2, 24, -33, 6, 1.2], [2, -12, -33, 6, 1.3], [2, -25, -33, 5, 1.1], [2, 8, -33, 6, 1.1],
  [3, -30.4, -13.2, 4, 1.15], [3, 35, -14.4, 4, 1.15], [3, 45.5, -15, 7, 1.2], [3, 8.6, -13, 4, 0.8], [3, -5.4, -13, 4, 0.85], [3, -37.5, -16, 6, 1.2], [3, 45, -24, 4, 1.05],
]

// Nothing grows on cliffs or inside the tunnel hills.
const fall = (at: typeof heightAt, x: number, z: number) => Math.abs(at(x, z + 0.8) - at(x, z - 0.8)) + Math.abs(at(x + 0.8, z) - at(x - 0.8, z))
const steep = (x: number, z: number) => {
  if (TUNNELS.some((t) => Math.abs(x - t) < 24 && off(x, z) < 15)) return true
  // The drawn ground settles the clear cases. Only close calls need the exact slope.
  const about = fall(drawnAt, x, z)
  return about < 0.9 || about > 3.4 ? about > 2.1 : fall(heightAt, x, z) > 2.1
}

// Snow country has only firs. Japan has cherry trees in flower, bamboo and pines.
const pickTree = (x: number, z: number) => {
  const usual = pickUsual(x, z)
  const k = noise(x * 7.31 + 3, z * 9.17)
  if (snowy(x) > 0.2 + k * 0.5) return k < 0.86 ? 2 : 3
  if (japan(x) > 0.2 + k * 0.5) return noise(x * 0.06 + 9, z * 0.08) > 0.62 ? 9 : k < 0.62 ? 8 : k < 0.75 ? 3 : 0
  return usual
}
// Firs stand together in woods, birches by themselves, pines near the water.
const pickUsual = (x: number, z: number) => {
  // Neem and flame trees on the plains, with palms round Hyderabad
  if (rand() < urban(x)) { const k = rand(); return k < 0.62 ? 6 : k < 0.74 ? 7 : k < 0.86 ? 0 : x > GAP * 2.5 ? 4 : 5 }
  if (Math.abs(x - RIVER) < 34 && rand() < 0.6) return 3
  if (noise(x * 0.035 + 50, z * 0.05) > 0.5) return rand() < 0.82 ? 2 : 3
  return rand() < 0.5 ? 0 : 1
}

// Leaves and bark share one picture. In the snow country the tops of the crowns are white.
const leafy = () => {
  const leaf = new THREE.MeshStandardMaterial({ map: surfaces().leaves, alphaTest: 0.42, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
  // A card seen from behind is lit like the front, so a crown has no black patches.
  leaf.onBeforeCompile = (s) => {
    s.vertexShader = `varying float vSnow;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float east = (modelMatrix * instanceMatrix * vec4(position, 1.)).x;
      vSnow = smoothstep(${SNOWLINE[0].toFixed(1)}, ${SNOWLINE[1].toFixed(1)}, east) * (1. - smoothstep(${SNOWLINE[2].toFixed(1)}, ${SNOWLINE[3].toFixed(1)}, east)) * smoothstep(-.05, .5, normalize(objectNormal).y);`)
    s.fragmentShader = `varying float vSnow;\n${s.fragmentShader}`
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .82, .94), vSnow * .92);')
  }
  return leaf
}
// Cabins, the pagoda, the hall and the bridge stand here, so no wild tree may.
const CLEAR = [[5, -31, -21, 6], [5, -19.5, -31, 6.5], [5, 20.5, -30, 6.5], [5, 34, -22, 6], [5, 46, -31, 6.5], [5, -46, -29, 6.5], [6, -24.5, -31, 8], [6, 0, -30, 11], [6, 32, -20, 10]].map(([i, x, z, r]) => [i * GAP + x, z, r] as const)
type Spot = { x: number; y: number; z: number; s: number; kind: number }
// A few trees placed by hand
export function grove(spots: readonly Spot[], light: boolean) {
  const out = new THREE.Group()
  const leaf = leafy()
  const d = new THREE.Object3D()
  treeKinds(!light).forEach(({ g, tall }, kind) => {
    const mine = spots.filter((s) => s.kind === kind)
    if (!mine.length) return
    const m = new THREE.InstancedMesh(g, leaf, mine.length)
    mine.forEach((s, i) => {
      d.position.set(s.x, s.y - 0.1, s.z)
      d.rotation.set(0, i * 2.4, 0)
      d.scale.set(s.s, s.s * tall, s.s)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.castShadow = m.receiveShadow = true
    m.computeBoundingSphere()
    out.add(m)
  })
  return out
}

export function plants(light: boolean, time: { value: number }) {
  const out = new THREE.Group()
  const lawns: { m: THREE.InstancedMesh; n: number }[] = []
  const kinds = treeKinds(!light)
  const distant = treeKinds(false)
  const leaf = leafy()
  const blade = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9, side: THREE.DoubleSide })
  blade.onBeforeCompile = (s) => {
    s.uniforms.uTime = time
    s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sin(uTime * 1.6 + instanceMatrix[3].x * .35 + instanceMatrix[3].z * .2) * position.y * position.y * .28;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
  }
  const verts: number[] = []
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05
    const [cx, cz] = [Math.cos(a) * 0.16, Math.sin(a) * 0.16]
    const [wx, wz] = [Math.cos(a + 1.5) * 0.045, Math.sin(a + 1.5) * 0.045]
    verts.push(cx - wx, 0, cz - wz, cx + wx, 0, cz + wz, cx * 2.6, 0.44 + (i % 3) * 0.13, cz * 2.6)
  }
  const tuft = new THREE.BufferGeometry()
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  tuft.computeVertexNormals()
  const d = new THREE.Object3D()
  const c = new THREE.Color()
  const [green, lime, heather] = ['#566436', '#8f8a56', '#76607c'].map((v) => new THREE.Color(v))

  for (let tile = -2; tile <= LAST * 2 + 2; tile++) {
    const k = tile / 2
    const [left, right] = [(tile - 0.5) * TILE, (tile + 0.5) * TILE]
    // The far side of the line, seen only when driving. It stays behind the normal camera.
    const spots: Spot[] = []
    for (let i = 0; i < (light ? 76 : 150); i++) {
      const x = between(left, right)
      const near = tile % 2 === 0 && Math.abs(x - k * GAP) < 24
      const z = between(-92, near ? -31 : -9)
      const y = heightAt(x, z)
      if (y < SEA + 1.3 || harbour(x, z) > 0.02 || island(x, z) > 0.02 || (tea(x, z) > 0.3 && noise(x * 5.1, z * 3.7) < 0.9) || z > across(x).z - 8 * across(x).n || built(x, z) || steep(x, z) || rand() < urban(x) * 0.42) continue
      if (z > -60 && k === 0 && near && z < -31 && rand() < 0.5) continue
      const kind = k >= LAST - 0.1 ? 4 : pickTree(x, z)
      const s = between(0.8, 1.45)
      spots.push({ x, y, z, s: CLEAR.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) ? 0.001 : s, kind })
    }
    for (const [i, x, z, kind, s] of AVENUE) if (i * GAP + x >= left && i * GAP + x < right) spots.push({ x: i * GAP + x, z, y: heightAt(i * GAP + x, z), s, kind })
    // Trees at the back are simpler and cast no shadow: nobody can see the difference from the train.
    const plant = ({ g, tall }: Tree, kind: number, back: boolean, from = spots) => {
      const mine = from.filter((s) => s.kind === kind && (s.z < BACK || s.z > 50) === back)
      if (!mine.length) return
      const m = new THREE.InstancedMesh(g, leaf, mine.length)
      mine.forEach((s, i) => {
        d.position.set(s.x, s.y - 0.1, s.z)
        d.rotation.set(0, rand() * 6.3, 0)
        d.scale.set(s.s, s.s * tall * between(0.9, 1.2), s.s)
        d.updateMatrix()
        m.setMatrixAt(i, d.matrix)
        m.setColorAt(i, c.setRGB(between(0.8, 1.15), between(0.85, 1.1), between(0.8, 1.05)))
      })
      m.castShadow = m.receiveShadow = !back
      m.computeBoundingSphere()
      out.add(m)
    }
    const beyond = Array.from({ length: light ? 28 : 54 }, () => {
      const x = between(left, right)
      const z = between(60, 96)
      return { x, z, y: heightAt(x, z), s: between(0.9, 1.6), kind: k >= LAST ? 4 : pickTree(x, z) }
    }).filter((s) => s.y > SEA + 1.3 && !steep(s.x, s.z))
    distant.forEach((t, i) => plant(t, i, true, beyond))
    kinds.forEach((t, i) => plant(t, i, false))
    distant.forEach((t, i) => plant(t, i, true))
    const n = light ? 1700 : 5600
    const grass = new THREE.InstancedMesh(tuft, blade, n)
    let used = 0
    for (let i = 0; i < n; i++) {
      const x = between(left, right)
      const side = rand() < 0.86 ? 1 : -1
      const z = across(x).z + side * between(2.7, side > 0 ? 24 : 7) * across(x).n
      const about = drawnAt(x, z)
      const y = Math.abs(about - SEA - 1) < 0.8 ? heightAt(x, z) : about
      if (y < SEA + 1 || harbour(x, z) > 0.1 || island(x, z) > 0.1 || (tea(x, z) > 0.4 && side < 0) || off(x, z) < 2.7 || (side < 0 && tile % 2 === 0 && Math.abs(x - k * GAP) < 16) || (side < 0 && built(x, z)) || steep(x, z)) continue
      const field = ramp(0.5, 0.62, fbm(x * 0.05 + 40, z * 0.09))
      d.position.set(x, y - 0.05, z)
      d.rotation.set(0, rand() * 6.3, 0)
      d.scale.setScalar((between(0.45, 0.85) + field * 0.25) * (1 - ramp(12, 24, z) * 0.35))
      d.updateMatrix()
      grass.setMatrixAt(used, d.matrix)
      c.copy(green).lerp(lime, rand())
      if (field > 0.3 && rand() < 0.5 * field * (1 - urban(x))) c.copy(heather)
      grass.setColorAt(used, c)
      // Only a few dry stalks stand out of the snow.
      if (snowy(x) > 0.1 + 0.8 * noise(x * 5.3, z * 6.1) && noise(x * 11.3, z * 8.7) < 0.86) continue
      used++
    }
    grass.count = used
    grass.receiveShadow = true
    grass.computeBoundingSphere()
    out.add(grass)
    lawns.push({ m: grass, n: used })
  }
  // The tufts are scattered in no order, so any share of them still covers all of the ground.
  return { wood: out, mow: (share: number) => { for (const { m, n } of lawns) m.count = Math.ceil(n * share) } }
}

// Broken stone, seen from above.
function gravel() {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#5f574f'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 2600; i++) {
      const [x, y, r] = [rand() * 512, rand() * 512, between(5, 11)]
      const v = Math.floor(between(108, 178))
      // Stones that cross an edge are drawn again on the other side, so the tiles meet.
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        if (x + ox < -r || x + ox > 512 + r || y + oy < -r || y + oy > 512 + r) continue
        c.fillStyle = `rgb(${v} ${v - 8} ${v - 17})`
        c.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = k * 1.05 + i
          const q = r * (0.72 + ((i * 7 + k * 5) % 10) / 26)
          c.lineTo(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q)
        }
        c.fill()
        c.strokeStyle = 'rgb(48 42 38 / .55)'
        c.lineWidth = 1.6
        c.stroke()
      }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

type Sweep = (profile: readonly (readonly [number, number])[], m: THREE.Material, banked?: boolean, from?: number, to?: number, size?: number) => void

export function railway() {
  const out = new THREE.Group()
  // Pulls a cross-section along the line. Points are [distance from the centre, height].
  const sweep: Sweep = (profile, m, banked = true, from = FROM, to = TO, size = 2.4) => {
    const parts = Math.ceil((to - from) / (TILE * 2))
    const length = (to - from) / parts
    for (let k = 0; k < parts; k++) {
      const pos: number[] = []
      const uv: number[] = []
      const index: number[] = []
      const n = Math.max(8, Math.ceil(length / 1.7))
      let along = 0
      for (let i = 0; i <= n; i++) {
        const s = from + (k + i / n) * length
        along += i ? (length / n) * Math.hypot(1, slope(s)) : 0
        const a = Math.atan(slope(s))
        const tip = banked ? cant(s) : 0
        let run = 0
        profile.forEach(([o, y], j) => {
          pos.push(s - Math.sin(a) * o, trackY(s) + y - o * tip, trackZ(s) + Math.cos(a) * o)
          if (j) run += Math.hypot(o - profile[j - 1][0], y - profile[j - 1][1])
          uv.push(along / size, run / size)
        })
        if (i < n) for (let j = 0; j < profile.length - 1; j++) {
          const p = i * profile.length + j
          const q = p + profile.length
          index.push(p, p + 1, q, p + 1, q + 1, q)
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(index)
      // Flat faces keep the edges of a rail crisp.
      const flat = g.toNonIndexed()
      flat.computeVertexNormals()
      const r = new THREE.Mesh(flat, m)
      r.receiveShadow = true
      out.add(r)
    }
  }
  const stone = new THREE.MeshStandardMaterial({ map: gravel(), roughness: 1, color: '#c9c4bc' })
  stone.bumpMap = stone.map
  stone.bumpScale = 2.5
  sweep([[-2.75, -0.2], [-1.62, 0.23], [1.62, 0.23], [2.75, -0.2]], stone)
  const rust = mat('#6e4f3f', 0.85, 0.2)
  const shine = mat('#c3c4c6', 0.38, 0.85)
  for (const o of [-0.62, 0.62]) {
    sweep([[o - 0.13, 0.32], [o - 0.12, 0.345], [o - 0.028, 0.365], [o - 0.028, 0.42], [o - 0.065, 0.435]], rust)
    sweep([[o + 0.065, 0.435], [o + 0.028, 0.42], [o + 0.028, 0.365], [o + 0.12, 0.345], [o + 0.13, 0.32]], rust)
    sweep([[o - 0.065, 0.43], [o - 0.06, 0.465], [o + 0.06, 0.465], [o + 0.065, 0.43]], shine)
  }

  // Old timber sleepers, each with its two iron chairs. No two are quite the same colour.
  const pace = 0.66
  const d = new THREE.Object3D()
  d.rotation.order = 'YZX'
  const beam = mergeGeometries([new THREE.BoxGeometry(0.27, 0.17, 2.25), new THREE.BoxGeometry(0.3, 0.05, 0.4).translate(0, 0.09, -0.62), new THREE.BoxGeometry(0.3, 0.05, 0.4).translate(0, 0.09, 0.62)])
  const timber = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  const shade = new THREE.Color()
  for (let s0 = FROM; s0 < TO; s0 += GAP) {
    const at: number[] = []
    for (let s = s0; s < Math.min(TO, s0 + GAP); s += pace / Math.hypot(1, slope(s))) at.push(s)
    const count = at.length
    const row = new THREE.InstancedMesh(beam, timber, count)
    for (let i = 0; i < count; i++) {
      const s = at[i]
      d.position.set(s, trackY(s) + 0.225, trackZ(s))
      d.rotation.set(cant(s), -Math.atan(slope(s)), Math.atan(grade(s)))
      d.updateMatrix()
      row.setMatrixAt(i, d.matrix)
      row.setColorAt(i, shade.set('#66594d').multiplyScalar(0.7 + ((i * 7919) % 97) / 190))
    }
    row.receiveShadow = true
    row.computeBoundingSphere()
    out.add(row)
  }

  // Wooden telegraph poles beside the line, joined by sagging wires. Stations, tunnels and viaducts have none.
  const poles = new THREE.Group()
  const wood = mat('#5a4c40', 0.95)
  const wire = mat('#2a2a30', 0.7)
  const up = new THREE.Vector3(0, 1, 0)
  let prev: THREE.Vector3[] | null = null
  for (let s = 0; s < LAST * GAP; s += 13) {
    if (Math.abs(s - Math.round(s / GAP) * GAP) < 24 || TUNNELS.some((t) => Math.abs(s - t) < 26) || VIADUCTS.some(([a, b]) => s > a - 6 && s < b + 6)) { prev = null; continue }
    const a = Math.atan(slope(s))
    const [x, z] = [s + Math.sin(a) * 6, trackZ(s) - Math.cos(a) * 6]
    const pole = new THREE.Group()
    pole.position.set(x, heightAt(x, z), z)
    pole.rotation.y = -a
    pole.add(cyl(0.08, 0.12, 6, 8, wood, [0, 2.8, 0]), box(0.1, 0.12, 1.5, wood, [0, 5.35, 0]), box(0.1, 0.12, 1.1, wood, [0, 4.8, 0]))
    const ends = ([[-0.62, 5.5], [0.62, 5.5], [0.45, 4.95]] as const).map(([o, y]) => {
      pole.add(cyl(0.05, 0.07, 0.16, 8, '#dfe8ea', [0, y, o]))
      return new THREE.Vector3(x - Math.sin(a) * o, pole.position.y + y + 0.06, z + Math.cos(a) * o)
    })
    poles.add(pole)
    if (prev) for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
      const point = (u: number) => new THREE.Vector3().lerpVectors(prev![i], ends[i], u).addScaledVector(up, -2.4 * u * (1 - u))
      const [p, q] = [point(k / 6), point((k + 1) / 6)]
      const line = mesh(new THREE.CylinderGeometry(0.014, 0.014, p.distanceTo(q), 4), wire)
      line.position.copy(p).add(q).multiplyScalar(0.5)
      line.quaternion.setFromUnitVectors(up, q.sub(p).normalize())
      poles.add(line)
    }
    prev = ends
  }
  out.add(bake(poles))
  // Viaducts: arches below, and one unbroken deck and parapet that follow the curve
  const ashlar = masonry('#c9c5bc')
  for (const [a, b] of VIADUCTS) {
    out.add(viaduct(a, b, ashlar))
    const [from, to] = [a - 5, b + 5]
    for (const k of [-1, 1]) {
      const wall: [number, number][] = [[2.75, -0.3], [2.75, 0.95], [3.2, 0.95], [3.2, -0.62]]
      const coping: [number, number][] = [[2.66, 0.95], [2.66, 1.12], [3.32, 1.12], [3.32, 0.95], [2.66, 0.95]]
      const course: [number, number][] = [[3.2, -0.5], [3.42, -0.55], [3.42, -0.82], [2.6, -0.95]]
      for (const p of [wall, coping, course]) sweep(k > 0 ? p : p.map(([o, y]) => [-o, y] as const).reverse(), ashlar, false, from, to, 5)
    }
    sweep([[-2.8, -0.15], [2.8, -0.15]], stone, false, from, to)
  }
  for (const t of TUNNELS) out.add(tunnel(t, ashlar))
  return out
}

// A viaduct that follows the track. Every column of stone is set out along the curve, so there are no corners between the arches.
function viaduct(from: number, to: number, stone: THREE.Material) {
  const pos: number[] = []
  const uv: number[] = []
  let arc = 0
  for (let s = from; s < to; s++) arc += Math.hypot(1, slope(s))
  const count = Math.round(arc / 8.6)
  const wide = (to - from) / count
  const [SIZE, WALL] = [5, 2.95]
  const quad = (a: V3, b: V3, c: V3, d: V3, ua: readonly [number, number], uc: readonly [number, number]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d)
    uv.push(ua[0] / SIZE, ua[1] / SIZE, uc[0] / SIZE, ua[1] / SIZE, uc[0] / SIZE, uc[1] / SIZE, ua[0] / SIZE, ua[1] / SIZE, uc[0] / SIZE, uc[1] / SIZE, ua[0] / SIZE, uc[1] / SIZE)
  }
  let run = 0
  for (let i = 0; i < count; i++) {
    const a = from + i * wide
    const mid = a + wide / 2
    const long = wide * Math.hypot(1, slope(mid))
    const r = long / 2 - 0.85
    const top = (s: number) => trackY(s) - 0.6
    const foot = Math.min(heightAt(a, trackZ(a)), heightAt(a + wide, trackZ(a + wide)), heightAt(mid, trackZ(mid))) - 1.5
    const spring = Math.min(top(a), top(a + wide)) - r - 0.7
    const open = spring > foot + 1
    // Points across one arch: the edge of a pier, the curve, the next pier
    const cuts = [-long / 2, ...Array.from({ length: 21 }, (_, j) => -r * Math.cos((j / 20) * Math.PI)), long / 2]
    for (let j = 0; j + 1 < cuts.length; j++) {
      const [s0, s1] = [mid + (cuts[j] / long) * wide, mid + (cuts[j + 1] / long) * wide]
      const [u0, u1] = [run + cuts[j] + long / 2, run + cuts[j + 1] + long / 2]
      const under = (d: number) => (open ? spring + Math.sqrt(Math.max(0, r * r - d * d)) : foot)
      const pier = j === 0 || j === cuts.length - 2
      const [y0, y1] = pier ? [foot, foot] : [under(cuts[j]), under(cuts[j + 1])]
      // Piers are a little thicker at the bottom.
      const o = (y: number) => WALL + (pier ? clamp((top(mid) - y) / 14) * 0.7 : 0)
      const levels = pier ? [0, 0.5, 1] : [0, 1]
      for (let l = 0; l + 1 < levels.length; l++) {
        const [t0, t1] = [levels[l], levels[l + 1]]
        const [a0, b0, a1, b1] = [y0 + (top(s0) - y0) * t0, y1 + (top(s1) - y1) * t0, y0 + (top(s0) - y0) * t1, y1 + (top(s1) - y1) * t1]
        for (const k of [1, -1]) {
          const q: [V3, V3, V3, V3] = [beside(s0, k * o(a0), a0), beside(s1, k * o(b0), b0), beside(s1, k * o(b1), b1), beside(s0, k * o(a1), a1)]
          if (k > 0) quad(...q, [u0, a0], [u1, b1])
          else quad(q[1], q[0], q[3], q[2], [u1, a0], [u0, b1])
        }
      }
      if (!open) continue
      // The underside of the arch, and the inner faces of its two piers
      if (!pier) quad(beside(s0, -WALL, y0), beside(s1, -WALL, y1), beside(s1, WALL, y1), beside(s0, WALL, y0), [0, u0 * 1.4], [WALL * 2, u1 * 1.4])
      else {
        const s = j === 0 ? s1 : s0
        const w = o(foot)
        const [p, q] = [beside(s, WALL, spring), beside(s, w, foot)]
        const [p2, q2] = [beside(s, -WALL, spring), beside(s, -w, foot)]
        if (j === 0) quad(q, q2, p2, p, [0, foot], [w * 2, spring])
        else quad(q2, q, p, p2, [0, foot], [w * 2, spring])
      }
    }
    run += long
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  const wall = new THREE.Mesh(g, stone)
  wall.castShadow = wall.receiveShadow = true
  return wall
}

// A tunnel that bends with the track through a grassy hill, with a stone front at each end
function tunnel(at: number, stone: THREE.MeshStandardMaterial) {
  const out = new THREE.Group()
  const HALF = 15
  const level = (s: number) => trackY(s) - 0.3
  const strip = (n: number, m: number, at: (i: number, j: number) => V3, color?: (p: V3) => THREE.Color, size = 5) => {
    const pos: number[] = []
    const col: number[] = []
    const uv: number[] = []
    const index: number[] = []
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const p = at(i, j)
      pos.push(...p)
      uv.push((i * 1.1) / size, (j * 0.8) / size)
      if (color) color(p).toArray(col, col.length)
      if (i < n && j < m) { const q = i * (m + 1) + j; index.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  const c = new THREE.Color()
  // The hill narrows towards each end, where it tucks in behind the stone front.
  const hill = strip(44, 40, (i, j) => {
    const u = (i / 44) * 2 - 1
    const s = at + u * HALF
    const swell = 1 - ramp(0.62, 1, Math.abs(u))
    const a = Math.PI * (1 - j / 40)
    const lump = 1 + (fbm(s * 0.16 + 3, a * 2.2 + at) - 0.5) * 0.5 * swell
    const [w, h] = [8.1 + swell * 9.5, 9.4 + swell * 3.6]
    return beside(s, Math.cos(a) * w * lump, level(s) - 1.6 + Math.pow(Math.sin(a), 0.62) * (h + 1.6) * (0.5 + lump * 0.5))
  }, (p) => cover(c, p[0], p[2], 8))
  const shell = new THREE.Mesh(hill, ground())
  const soot = masonry('#5d5852')
  soot.side = THREE.DoubleSide
  const [R, UP] = [4.3, 3.4]
  const inside = new THREE.Mesh(strip(26, 26, (i, j) => {
    const s = at - HALF - 0.4 + (i / 26) * (HALF * 2 + 0.8)
    const v = j / 26
    if (v < 0.15) return beside(s, -R, level(s) - 1 + (v / 0.15) * (UP + 1))
    if (v > 0.85) return beside(s, R, level(s) - 1 + ((1 - v) / 0.15) * (UP + 1))
    const a = Math.PI * (1 - (v - 0.15) / 0.7)
    return beside(s, Math.cos(a) * R, level(s) + UP + Math.sin(a) * R)
  }), soot)
  out.add(shell, inside)
  const front = new THREE.Shape()
  front.moveTo(-9.4, -2).lineTo(-9.4, 5.2).lineTo(-6.6, 9.6).lineTo(6.6, 9.6).lineTo(9.4, 5.2).lineTo(9.4, -2).lineTo(R, -2)
  front.lineTo(R, UP).absarc(0, UP, R, 0, Math.PI, false).lineTo(-R, -2)
  const ring = new THREE.Shape()
  ring.moveTo(-5.1, -1).lineTo(-5.1, UP).absarc(0, UP, 5.1, Math.PI, 0, true).lineTo(5.1, -1).lineTo(R - 0.08, -1)
  ring.lineTo(R - 0.08, UP).absarc(0, UP, R - 0.08, 0, Math.PI, false).lineTo(-R + 0.08, -1)
  const pale = masonry('#fff3dd')
  const block = (g: THREE.BufferGeometry, o: V3, m: THREE.Material = stone) => {
    return mesh(lay(g, 5), m, o)
  }
  for (const k of [-1, 1]) {
    const s = at + k * HALF
    const gate = new THREE.Group()
    gate.add(block(new THREE.ExtrudeGeometry(front, { depth: 1.1, bevelEnabled: false, curveSegments: 28 }), [0, 0, 0]))
    gate.add(block(new THREE.ExtrudeGeometry(ring, { depth: 0.42, bevelEnabled: false, curveSegments: 28 }), [0, 0, 1], pale))
    gate.add(block(new THREE.BoxGeometry(14.2, 0.5, 1.7), [0, 9.75, 0.6]), block(new THREE.BoxGeometry(1.2, 1.7, 0.5), [0, 8.35, 1.25]))
    for (const o of [-1, 1]) gate.add(block(new THREE.BoxGeometry(1.5, 10.8, 1.7), [o * 7.1, 3.6, 0.7]), block(new THREE.BoxGeometry(1.8, 0.4, 2), [o * 7.1, 9.1, 0.7]))
    const done = bake(gate)
    done.position.set(s, level(s), trackZ(s))
    done.rotation.y = (k * Math.PI) / 2 - Math.atan(slope(s))
    out.add(done)
  }
  for (const m of [shell, inside]) m.castShadow = m.receiveShadow = true
  return out
}
