import * as THREE from 'three'
import { GAP, LAST, clamp, ramp, rand, between } from './kit'

// Small moving things that make each stop feel lived in.

const near = (t: number, i: number, reach: number) => Math.abs(t - i) < reach

// Landmarks spring up out of the ground as the train comes near.
export function rise(o: THREE.Object3D, base: number, t: number, i: number) {
  const x = clamp((0.72 - Math.abs(t - i)) / 0.36)
  const k = x >= 1 ? 1 : 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2)
  o.visible = x > 0
  o.scale.set(base * (0.8 + 0.2 * x), base * Math.max(0.001, k), base * (0.8 + 0.2 * x))
}

export function kites(scene: THREE.Scene) {
  const colors = ['#ff4b36', '#ffc62e', '#2f6bff', '#ff7ab0', '#2fae7a', '#ff8a2b']
  const v = [0, 1.1, 0, -0.85, 0, 0, 0, -1.1, 0, 0, 1.1, 0, 0, -1.1, 0, 0.85, 0, 0]
  for (let i = 0; i < 7; i++) {
    const [a, b] = [-1.1 - i * 0.42, -1.1 - (i + 1) * 0.42]
    const [x, y] = [Math.sin(i * 1.1) * 0.22, Math.sin((i + 1) * 1.1) * 0.22]
    v.push(x - 0.07, a, 0, x + 0.07, a, 0, y, b, 0)
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 4)
  m.frustumCulled = false
  const at = [[-25, 11.5, -19], [-28, 16, -31], [24.5, 13, -20], [30, 15.5, -27]]
  at.forEach((_, i) => m.setColorAt(i, new THREE.Color(colors[i])))
  scene.add(m)
  const d = new THREE.Object3D()
  return (t: number, time: number) => {
    m.visible = near(t, 1, 0.9)
    if (!m.visible) return
    at.forEach(([x, y, z], i) => {
      d.position.set(GAP + x + Math.sin(time * 0.5 + i * 2) * 1.5, y + Math.sin(time * 0.8 + i * 1.7) * 0.9, z)
      d.rotation.set(-0.25, Math.sin(time * 0.6 + i) * 0.4, Math.sin(time * 1.1 + i * 2.1) * 0.35)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }
}

// Loose pages drift up out of the open file.
export function pages(scene: THREE.Scene) {
  const n = 14
  const g = new THREE.PlaneGeometry(0.95, 1.25, 4, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) * 2.6) * 0.18)
  g.computeVertexNormals()
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#fff0d4', emissiveIntensity: 0.32, side: THREE.DoubleSide }), n)
  m.frustumCulled = false
  scene.add(m)
  const d = new THREE.Object3D()
  return (t: number, time: number) => {
    m.visible = near(t, 5, 0.75)
    if (!m.visible) return
    for (let i = 0; i < n; i++) {
      const k = (time * 0.055 + i / n) % 1
      const a = i * 2.4 + k * 3.4
      const r = 4.5 + k * 24
      d.position.set(GAP * 5 + 1 + Math.cos(a) * r, 5 + k * 13 + Math.sin(time + i) * 0.4, -20 + Math.sin(a) * 5)
      d.rotation.set(time * 0.7 + i, a, time * 0.5 + i * 2)
      d.scale.setScalar(ramp(0, 0.14, k) * (1 - ramp(0.8, 1, k)))
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }
}

// Fireworks for the moments worth celebrating: a filled order, or a copied email address.
export function fireworks(scene: THREE.Scene, light: boolean) {
  const SHELLS = 6
  const EACH = light ? 70 : 130
  const dir: number[] = []
  const shell: number[] = []
  for (let s = 0; s < SHELLS; s++) for (let i = 0; i < EACH; i++) {
    const y = between(-1, 1)
    const a = between(0, Math.PI * 2)
    const r = Math.sqrt(1 - y * y)
    const k = i % 3 ? between(0.86, 1) : between(0.4, 0.6)
    dir.push(Math.cos(a) * r * k, y * k, Math.sin(a) * r * k)
    shell.push(s, rand())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(dir, 3))
  g.setAttribute('shell', new THREE.Float32BufferAttribute(shell, 2))
  const uniforms = {
    from: { value: Array.from({ length: SHELLS }, () => new THREE.Vector3()) },
    age: { value: new Array<number>(SHELLS).fill(9) },
    ink: { value: ['#ffe08a', '#ff8fb0', '#ffffff', '#9fd8ff', '#ffc65c', '#ffa07a'].map((c) => new THREE.Color(c)) },
    px: { value: 1 },
  }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec2 shell; uniform vec3 from[${SHELLS}]; uniform float age[${SHELLS}]; uniform vec3 ink[${SHELLS}]; uniform float px;
      varying vec4 tone;
      void main(){
        int s = int(shell.x + .5); float a = age[s];
        vec3 p = from[s];
        if (a < 0.) p.y -= -a * 16.;
        else { p += position * 7. * (1. - exp(-a * 2.6)); p.y -= a * a * 1.5; }
        float fade = a < 0. ? step(-.8, a) * step(shell.y, .06) : 1. - smoothstep(.7, 2.1 + shell.y * .5, a);
        float flick = a > .9 ? .55 + .45 * sin(a * 40. + shell.y * 60.) : 1.;
        tone = vec4(ink[s] * 1.7, fade * flick);
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = fade > .01 ? px * (440. / -v.z) * (.55 + .45 * shell.y) : 0.;
      }`,
    fragmentShader: 'varying vec4 tone; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(tone.rgb, tone.a * smoothstep(.5, .08, d)); }',
  }))
  m.frustumCulled = false
  scene.add(m)
  const born = new Array<number>(SHELLS).fill(-99)
  let next = 0
  const fire = (i: number, at: number) => {
    const s = next++ % SHELLS
    born[s] = at + 0.8
    const side = next % 2 ? -1 : 1
    uniforms.from.value[s].set(GAP * i + side * (5 + ((next * 7) % 15)), 13 + ((next * 5) % 5), -22)
  }
  return {
    size: (ratio: number) => { uniforms.px.value = ratio },
    burst: (i: number, time: number) => { for (let k = 0; k < (i === LAST ? SHELLS : 3); k++) fire(i, time + k * 0.28) },
    update: (t: number, time: number) => {
      let live = false
      born.forEach((b, i) => {
        const a = time - b
        uniforms.age.value[i] = a
        if (a < 2.8) live = true
      })
      m.visible = live && (near(t, 4, 0.5) || near(t, LAST, 0.5))
    },
  }
}

// Pigeons circle the old city's minarets.
export function pigeons(scene: THREE.Scene) {
  const n = 8
  const v = [0, 0, 0.16, 0, 0, -0.16, 1, 0.3, -0.1, 0, 0, 0.16, -1, 0.3, -0.1, 0, 0, -0.16, 0, 0, 0.5, -0.12, 0, -0.5, 0.12, 0, -0.5]
  const m = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.MeshBasicMaterial({ color: '#3b3550', side: THREE.DoubleSide }), n)
  m.frustumCulled = false
  scene.add(m)
  const d = new THREE.Object3D()
  return (t: number, time: number, flee: number) => {
    m.visible = near(t, 3, 0.7)
    if (!m.visible) return
    for (let i = 0; i < n; i++) {
      const a = time * 0.42 + (i % 4) * 0.21 + (i > 3 ? Math.PI : 0)
      const r = 9 + (i % 5) * 0.8 + flee * 9
      d.position.set(GAP * 3 + 2 + Math.cos(a) * r * 1.5, 7.5 + (i % 7) * 0.55 + Math.sin(a * 2 + i) * 0.6 + flee * 4, -15 + Math.sin(a) * r * 0.7)
      d.rotation.set(0.1, -a, 0.25)
      d.scale.set(0.5, 0.5 * Math.sin(time * (9 + flee * 8) + i * 2), 0.6)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }
}
