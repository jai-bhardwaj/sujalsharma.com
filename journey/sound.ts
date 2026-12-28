// The train's sounds, mixed the way a film would: a real engine up close, real wheels on real joints, and a deep whistle.
// All four recordings are of working steam railways, shared on Radio Aporee and marked public domain:
// strokes and joints by david.j.pitt (Toddington), the ride behind the engine also by david.j.pitt (Brecon Mountain Railway),
// the whistle is Big Boy No. 4014, by Pierrot Desperes, and the steam let go is by Richard Bentley (Swanage).
// The rumble, birds and crickets are made in the browser. Nothing plays until the visitor presses something.

import { JOINT, TUNNELS, clamp, ramp } from './kit'
import { STROKE } from './train'

type Desk = { ctx: AudioContext; out: GainNode; wheels: GainNode; tone: BiquadFilterNode; rumble: Rumble; ride: GainNode; near: BiquadFilterNode; hiss: GainNode; pistons: GainNode; rails: GainNode; tunnel: GainNode; wild: GainNode; crickets: GainNode; squeal: GainNode; horns: GainNode; train: GainNode; clips: Promise<Clips> }
let desk: Desk | null = null
let jet: Clips | null = null
let bed: AudioBufferSourceNode | null = null
let muted = false
let call = 0
// Where the train was at the last frame, and which beats are already planned
const was = { time: 0, place: 0, phase: 0, beat: 0, planned: -1, joint: NaN, moving: false, pump: 0 }
const LEVEL = 0.5
// Sounds are planned this far ahead, so a slow frame never makes the rhythm stumble.
const AHEAD = 0.13

const noise = (c: BaseAudioContext, seconds: number, shape: (white: number, at: number) => number) => {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = shape(Math.random() * 2 - 1, i / c.sampleRate)
  return b
}

// Sound rolling back off hills and buildings: a few clear echoes, then a long soft tail, different in each ear.
function outdoors(c: BaseAudioContext) {
  const b = c.createBuffer(2, c.sampleRate * 3, c.sampleRate)
  for (const side of [0, 1]) {
    let low = 0
    const d = b.getChannelData(side)
    d.set(noise(c, 3, (w, t) => { low += (w - low) * (0.42 * Math.exp(-t * 1.1) + 0.04); return low * Math.exp(-t * 2.3) * Math.min(1, t * 14) * 0.5 }).getChannelData(0))
    for (const [at, k] of [[0.09, 0.32], [0.21, 0.24], [0.38, 0.17], [0.61, 0.1]]) for (let i = 0; i < 90; i++) d[Math.floor(at * (side ? 1.13 : 1) * c.sampleRate) + i] += k * Math.exp(-i / 22)
  }
  const v = c.createConvolver()
  v.buffer = b
  return v
}

// Recordings travel inside the page as text, so nothing has to be fetched.
const fetchClip = (name: string) => fetch(`/sound/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer() })
type Clips = { strokes: AudioBuffer; joints: AudioBuffer; ride: AudioBuffer; steam: AudioBuffer; whistle: AudioBuffer; blast: AudioBuffer; late: Map<AudioBuffer, number> }
// The held note of the whistle is joined to itself without a seam, so it lasts for as long as the visitor holds the cord.
const [HOLD, LET_GO, SEAM] = [1.2, 4.9, 0.5]
// Browsers pad an MP3 by different amounts, so each set of cuts is lined up by listening for its first sound.
const drift = (b: AudioBuffer, first: number) => { const i = b.getChannelData(0).findIndex((v) => Math.abs(v) > 0.05); return i < 0 ? 0 : i / b.sampleRate - first }
const held = (c: BaseAudioContext, src: AudioBuffer) => {
  const [a, z, mix] = [HOLD, LET_GO, SEAM].map((s) => Math.floor(s * src.sampleRate))
  const b = c.createBuffer(src.numberOfChannels, z, src.sampleRate)
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const [x, y] = [src.getChannelData(ch), b.getChannelData(ch)]
    for (let i = 0; i < z; i++) {
      const k = i - (z - mix)
      y[i] = k < 0 ? x[i] : x[i] * Math.cos((k / mix) * (Math.PI / 2)) + x[a - mix + k] * Math.sin((k / mix) * (Math.PI / 2))
    }
  }
  return b
}
export async function load(c: BaseAudioContext): Promise<Clips> {
  const [strokes, joints, ride, steam, whistle] = await Promise.all(['strokes', 'joints', 'ride', 'steam', 'whistle'].map((name) => fetchClip(name).then((data) => c.decodeAudioData(data))))
  return { strokes, joints, ride, steam, whistle, blast: held(c, whistle), late: new Map([[strokes, drift(strokes, 0.103)], [joints, drift(joints, 0.105)]]) }
}

// Big Boy's three-note whistle. The note swells in, holds, and sinks a little as the cord is let go.
export function blow(c: BaseAudioContext, to: AudioNode, { whistle, blast }: Clips) {
  const at = c.currentTime + 0.01
  const play = (buffer: AudioBuffer) => {
    const s = c.createBufferSource()
    s.buffer = buffer
    const g = c.createGain()
    s.connect(g).connect(to)
    return { s, g }
  }
  const { s, g } = play(blast)
  s.loop = true
  s.loopStart = HOLD
  s.loopEnd = LET_GO
  s.playbackRate.setValueAtTime(0.955, at)
  s.playbackRate.linearRampToValueAtTime(1, at + 0.22)
  g.gain.setValueAtTime(1, at)
  s.start(at)
  return (when: number) => {
    const stop = Math.max(when, at + 0.5)
    s.playbackRate.setTargetAtTime(0.955, stop, 0.25)
    g.gain.setTargetAtTime(0, stop, 0.09)
    s.stop(stop + 1)
    const tail = play(whistle)
    tail.s.playbackRate.setValueAtTime(1, stop)
    tail.s.playbackRate.linearRampToValueAtTime(0.955, stop + 0.7)
    tail.g.gain.setValueAtTime(0, stop)
    tail.g.gain.linearRampToValueAtTime(0.85, stop + 0.12)
    tail.s.start(stop, 5.15)
  }
}

type Slice = readonly [from: number, long: number]
// Where each sound sits in its recording, in seconds: strokes of an engine pulling away, slow to quick, and single wheels crossing a joint
const STROKES: Slice[] = [[0.115, 0.95], [1.13, 0.95], [2.145, 0.945], [3.155, 0.895], [4.115, 0.718], [4.898, 0.613], [5.576, 0.632], [6.273, 0.633], [6.971, 0.52]]
const JOINTS: Slice[] = [[0.11, 0.4], [0.57, 0.4], [1.03, 0.4], [1.49, 0.4], [1.95, 0.4], [2.41, 0.4], [2.87, 0.4], [3.33, 0.4], [3.79, 0.4], [4.25, 0.4]]
const RISE = 0.01
type Shape = { loud: number; rate?: number; long?: number; bright?: number; side?: number }
function hit(c: BaseAudioContext, to: AudioNode, buffer: AudioBuffer, [start, long]: Slice, at: number, { loud, rate = 1, bright = 16000, side = 0, ...o }: Shape) {
  const from = start + (jet?.late.get(buffer) ?? 0)
  const last = Math.min(long / rate, o.long ?? 9)
  const s = c.createBufferSource()
  s.buffer = buffer
  s.playbackRate.value = rate
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 0.3
  f.frequency.value = bright
  const g = c.createGain()
  g.gain.setValueAtTime(0, at - RISE)
  g.gain.linearRampToValueAtTime(loud, at)
  g.gain.setValueAtTime(loud, at + last * 0.45)
  g.gain.linearRampToValueAtTime(0, at + last)
  const p = c.createStereoPanner()
  p.pan.value = side
  s.connect(f).connect(g).connect(p).connect(to)
  s.start(at - RISE, Math.max(0, from - RISE * rate))
  s.stop(at + last + 0.02)
}
let last = -1
// Slow engines take the long, open strokes; quick ones take the short, sharp ones. The same stroke never comes twice in a row.
const stroke = (quick: number) => {
  const first = Math.round(clamp((quick - 1) / 2.4) * (STROKES.length - 5))
  let n = first + Math.floor(Math.random() * 5)
  if (n === last) n = first + ((n - first + 1) % 5)
  last = n
  return STROKES[n]
}

// Small wheels on a small railway would beat eleven times a second at full speed, which is only a buzz.
// Up to three a second the beat follows the wheels exactly; above that it climbs gently, to about five, like a big engine at speed.
export const beats = (turning: number) => (turning < 3 ? turning : 3 + (turning - 3) * 0.26)

// The vibration of a heavy train, in two layers. The deep one is felt on headphones and big speakers.
// The upper one flutters many times a second, which is what a small phone speaker can still pass on.
type Rumble = { deep: GainNode; body: GainNode; flutter: AudioBufferSourceNode; hz: BiquadFilterNode }
function shudder(c: BaseAudioContext, to: AudioNode): Rumble {
  const loop = (b: AudioBuffer) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s }
  const gain = (v: number) => { const g = c.createGain(); g.gain.value = v; return g }
  const pass = (type: BiquadFilterType, hz: number, q = 0.7) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f }
  let low = 0
  const ground = loop(noise(c, 5.3, (w) => { low = (low + 0.02 * w) / 1.02; return low * 3.5 }))
  // Uneven beats, about 20 a second, so the shudder never sounds like a motor
  const beats = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
  const d = beats.getChannelData(0)
  for (let i = 0, at = 0; at < d.length - c.sampleRate * 0.03; i++) {
    const [long, hard] = [c.sampleRate * (0.038 + Math.random() * 0.024), 0.45 + Math.random() * 0.55]
    for (let k = 0; k < long && at + k < d.length; k++) d[Math.floor(at + k)] = hard * Math.sin((k / long) * Math.PI) ** 2
    at += long
  }
  const flutter = loop(beats)
  const [deep, body] = [gain(0), gain(0)]
  const [slow, quick] = [gain(0.55), gain(0.25)]
  const depth = gain(0.6)
  const hz = pass('bandpass', 190, 0.8)
  flutter.connect(depth)
  depth.connect(slow.gain)
  flutter.connect(quick.gain)
  ground.connect(pass('highpass', 32)).connect(pass('lowpass', 105)).connect(slow).connect(deep).connect(to)
  ground.connect(hz).connect(quick).connect(body).connect(to)
  return { deep, body, flutter, hz }
}

// A heavy blow you feel more than hear: a wheel on a rail joint, or a piston turning the engine over.
function thud(c: BaseAudioContext, to: AudioNode, at: number, hz: number, loud: number, long: number) {
  for (const [k, level, last] of [[1, 1, long], [2.1, 0.45, long * 0.6]]) {
    const o = c.createOscillator()
    o.frequency.setValueAtTime(hz * k * 1.7, at)
    o.frequency.exponentialRampToValueAtTime(hz * k, at + 0.05)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud * level), at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0002, at + last)
    o.connect(g).connect(to)
    o.start(at)
    o.stop(at + last + 0.02)
  }
}

// Small speakers cannot play deep notes. Adding the overtones of those notes lets the ear fill in the weight.
function weight(c: BaseAudioContext, from: AudioNode, to: AudioNode) {
  const pass = (type: BiquadFilterType, hz: number) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; return f }
  const drive = c.createGain()
  drive.gain.value = 5
  const bend = c.createWaveShaper()
  bend.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(2.2 * x + 0.5) - Math.tanh(0.5) })
  const some = c.createGain()
  some.gain.value = 0.16
  from.connect(pass('lowpass', 150)).connect(drive).connect(bend).connect(pass('highpass', 190)).connect(pass('lowpass', 1100)).connect(some).connect(to)
}

function start(): Desk {
  if (desk) {
    void desk.ctx.resume()
    return desk
  }
  const ctx = new AudioContext()
  const quiet = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g }
  const out = quiet(muted ? 0 : LEVEL)
  const safe = ctx.createDynamicsCompressor()
  safe.threshold.value = -9
  safe.knee.value = 8
  safe.ratio.value = 12
  safe.attack.value = 0.003
  safe.release.value = 0.16
  out.connect(safe).connect(quiet(0.92)).connect(ctx.destination)
  weight(ctx, out, safe)
  const hills = outdoors(ctx)
  hills.connect(out)
  // Everything the train itself makes. It steps back a little while the whistle blows.
  const train = quiet(1)
  train.connect(out)
  const horns = quiet(1.25)
  horns.connect(out)
  horns.connect(quiet(0.5)).connect(hills)
  const air = noise(ctx, 2, (w) => w)
  let low = 0
  const roll = ctx.createBufferSource()
  roll.buffer = noise(ctx, 2, (w) => { low = (low + 0.02 * w) / 1.02; return low * 3.5 })
  roll.loop = true
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  const wheels = quiet()
  roll.connect(tone).connect(wheels).connect(train)
  roll.start()
  const rumble = shudder(ctx, wheels)
  // The whole ride, recorded just behind an engine at work. It opens up as the train gathers speed.
  const near = ctx.createBiquadFilter()
  near.type = 'lowpass'
  near.Q.value = 0.3
  const ride = quiet()
  near.connect(ride).connect(train)
  // Steam always leaks a little.
  const hiss = quiet()
  const leak = ctx.createBufferSource()
  leak.buffer = air
  leak.loop = true
  const thin = ctx.createBiquadFilter()
  thin.type = 'bandpass'
  thin.frequency.value = 3800
  thin.Q.value = 0.5
  leak.connect(thin).connect(hiss).connect(out)
  leak.start()
  const pistons = quiet(1)
  pistons.connect(train)
  pistons.connect(quiet(0.2)).connect(hills)
  const rails = quiet(1)
  rails.connect(train)
  rails.connect(quiet(0.07)).connect(hills)
  // Inside a tunnel every sound comes back off the walls: close, dense and dark.
  const walls = ctx.createConvolver()
  let dull = 0
  walls.buffer = noise(ctx, 2.2, (w, t) => { dull += (w - dull) * 0.34; return dull * Math.exp(-t * 2.6) * 0.6 })
  const tunnel = quiet()
  for (const from of [pistons, wheels, rails, ride, horns]) from.connect(walls)
  walls.connect(tunnel).connect(out)
  // Birds by day, crickets by night
  const wild = quiet()
  wild.connect(out)
  wild.connect(quiet(0.22)).connect(hills)
  const crickets = quiet()
  const sing = ctx.createOscillator()
  sing.frequency.value = 4150
  const pulse = ctx.createGain()
  pulse.gain.value = 0
  const trill = ctx.createBufferSource()
  // Three quick chirps, then a rest
  const song = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const line = song.getChannelData(0)
  for (let i = 0; i < line.length; i++) { const t = i / ctx.sampleRate; line[i] = t < 0.3 ? Math.max(0, Math.sin(2 * Math.PI * 10 * t)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 70 * t)) : 0 }
  trill.buffer = song
  trill.loop = true
  trill.connect(pulse.gain)
  sing.connect(pulse).connect(crickets).connect(out)
  sing.start()
  trill.start()
  const squeal = quiet()
  const rub = ctx.createBufferSource()
  rub.buffer = air
  rub.loop = true
  const ring = ctx.createBiquadFilter()
  ring.type = 'bandpass'
  ring.frequency.value = 2650
  ring.Q.value = 14
  rub.connect(ring).connect(squeal).connect(out)
  rub.start()
  desk = { ctx, out, wheels, tone, rumble, ride, near, hiss, pistons, rails, tunnel, wild, crickets, squeal, horns, train, clips: load(ctx) }
  void desk.clips.then((c) => {
    bed = ctx.createBufferSource()
    bed.buffer = c.ride
    bed.loop = true
    // The clip repeats itself exactly every 12 seconds, so any 12 seconds of it join up.
    bed.loopStart = 0.1
    bed.loopEnd = 12.1
    bed.connect(near)
    bed.start()
    jet = c
  })
  return desk
}

// Blows for as long as it is held. Call the function it returns to let go.
export function whistle(): () => void {
  const d = start()
  let release: ((when: number) => void) | null = null
  let gone = false
  void d.clips.then((c) => {
    release = blow(d.ctx, d.horns, c)
    if (gone) release(d.ctx.currentTime)
    else d.train.gain.setTargetAtTime(0.5, d.ctx.currentTime, 0.08)
  })
  return () => {
    gone = true
    d.train.gain.setTargetAtTime(1, d.ctx.currentTime + 0.5, 0.4)
    release?.(d.ctx.currentTime)
  }
}

// A short bird call: two to five quick notes that slide up or down.
function bird(c: BaseAudioContext, to: AudioNode, at: number) {
  const pick = (a: number, b: number) => a + Math.random() * (b - a)
  const [base, bend, gap, loud] = [pick(2300, 3900), pick(0.78, 1.35), pick(0.09, 0.2), pick(0.35, 1)]
  const side = c.createStereoPanner()
  side.pan.value = pick(-0.8, 0.8)
  side.connect(to)
  for (let i = 0, n = Math.floor(pick(2, 6)); i < n; i++) {
    const t = at + i * gap
    const o = c.createOscillator()
    const g = c.createGain()
    const f = base * (1 + (i % 2) * 0.13)
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * bend, t + gap * 0.6)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(loud, t + gap * 0.15)
    g.gain.exponentialRampToValueAtTime(0.001, t + gap * 0.75)
    o.connect(g).connect(side)
    o.start(t)
    o.stop(t + gap)
  }
}

// Steam pushed out at the rails: long as the train comes to rest, short with each stroke as it sets off
const vent = (d: Desk, c: Clips, at: number, loud: number, long: number, bright = 7000) =>
  hit(d.ctx, d.pistons, c.steam, [0.1, 2.7], at, { loud, long, bright, rate: 0.9 + Math.random() * 0.12, side: Math.random() * 0.8 - 0.4 })

function engine(d: Desk, c: Clips, now: number, h: number, kmh: number, power: number, pace: number, place: number, speed: number) {
  const turning = kmh / 5 / STROKE
  const quick = beats(turning)
  const old = was.phase
  was.phase += quick * h
  // At walking pace the beat is pulled into step with the rods and the puffs of steam.
  if (turning < 3) {
    const off = ((((pace < 0 ? -place : place) / STROKE - was.phase) % 1) + 1.5) % 1 - 0.5
    was.phase += off * Math.min(1, h * 6)
  }
  was.phase = Math.max(old, was.phase)
  const next = Math.floor(was.phase) + 1
  const wait = (next - was.phase) / Math.max(quick, 0.01)
  if (kmh < 0.6 || wait > AHEAD || next <= was.planned) return
  was.planned = next
  const at = now + Math.max(0.02, wait)
  const gap = 1 / quick
  // Working hard, the engine barks. Running easily, it only breathes. The first of every four is the heaviest.
  const work = clamp(power)
  const loud = (0.4 + work * 0.6) * [1, 0.7, 0.86, 0.66][next % 4] * 1.5
  hit(d.ctx, d.pistons, c.strokes, stroke(quick), at, { loud, long: Math.max(0.26, gap * 1.5), rate: (0.9 + 0.12 * clamp(quick / 5)) * (0.985 + Math.random() * 0.03), bright: 2600 + work * 11000 })
  const shove = clamp(1.25 - speed * 1.4) * (0.12 + work * 0.42)
  if (shove > 0.03) thud(d.ctx, d.pistons, at, 46, shove, 0.24)
  if (kmh < 16 && power > 0.3) vent(d, c, at + 0.05, 0.3 * (1 - kmh / 16), Math.min(0.7, gap * 0.8))
}

// Two pairs of wheels to a joint: da-dum, da-dum
function track(d: Desk, c: Clips, now: number, pace: number, place: number, speed: number) {
  const ahead = pace > 0 ? Math.floor(place / JOINT) + 1 : Math.ceil(place / JOINT) - 1
  const wait = (ahead * JOINT - place) / (pace || 1)
  if (speed < 0.04 || wait > AHEAD || ahead === was.joint) return
  was.joint = ahead
  const at = now + Math.max(0.02, wait)
  const apart = Math.min(0.2, 0.09 / Math.max(speed, 0.2))
  const between = JOINT / Math.max(Math.abs(pace), 0.1)
  const loud = 0.3 + 0.5 * Math.min(1, speed)
  for (const [bogie, k] of [[0, 1], [Math.min(0.6, between * 0.42), 0.62]]) for (const axle of [0, 1]) {
    const n = JOINTS[Math.floor(Math.random() * JOINTS.length)]
    const t = at + bogie + axle * apart
    hit(d.ctx, d.rails, c.joints, n, t, { loud: loud * k * (axle ? 1 : 0.8), rate: (axle ? 0.92 : 1.02) * (0.97 + Math.random() * 0.06), long: 0.32, bright: 3500 + speed * 7000, side: bogie ? -0.25 : 0.2 })
    thud(d.ctx, d.wheels, t, axle ? 58 : 52, (0.5 * k) / Math.max(0.35, speed), 0.17)
  }
}

// `kmh` is the speed, `power` and `brake` run from 0 to 1, `place` is the distance along the line,
// and `night` runs from 0 to 1. Below 0 means the ride is over, so everything goes quiet.
export function rolling(kmh: number, power: number, brake: number, place: number, night: number) {
  if (!desk) return
  const { ctx, wheels, tone, rumble, ride, near, hiss, tunnel, wild, crickets, squeal } = desk
  const now = ctx.currentTime
  const h = Math.min(0.1, Math.max(0, now - was.time))
  const forward = place >= was.place ? 1 : -1
  // After a jump to another stop, the beats start afresh.
  if (Math.abs(place - was.place) > 5) was.joint = NaN
  was.time = now
  was.place = place
  const over = night < 0
  const speed = Math.min(1.4, kmh / 65)
  wheels.gain.setTargetAtTime(speed * 0.5, now, 0.12)
  tone.frequency.setTargetAtTime(90 + speed * 320, now, 0.12)
  rumble.deep.gain.setTargetAtTime(2.6 + power * 0.8, now, 0.2)
  rumble.body.gain.setTargetAtTime(3 + power * 1.4 + brake * 2, now, 0.2)
  rumble.flutter.playbackRate.setTargetAtTime(0.7 + speed * 0.45, now, 0.2)
  rumble.hz.frequency.setTargetAtTime(150 + speed * 90, now, 0.2)
  ride.gain.setTargetAtTime(over ? 0 : Math.min(1, speed) ** 1.3 * (0.52 + power * 0.36), now, 0.25)
  near.frequency.setTargetAtTime(700 + speed * 6500 + power * 4000, now, 0.25)
  bed?.playbackRate.setTargetAtTime(0.84 + speed * 0.16, now, 0.3)
  hiss.gain.setTargetAtTime(over ? 0 : 0.012 + power * 0.012, now, 0.25)
  squeal.gain.setTargetAtTime(kmh > 1 && kmh < 30 ? brake * 0.09 * (1 - kmh / 30) : 0, now, 0.1)
  const under = 1 - ramp(12, 24, Math.min(...TUNNELS.map((t) => Math.abs(place - t))))
  tunnel.gain.setTargetAtTime(under * 0.8, now, 0.1)
  // The slower the train, the more of the countryside comes through.
  const open = (1 - under) * (1 - 0.55 * Math.min(1, speed))
  wild.gain.setTargetAtTime(over ? 0 : open * clamp(1 - night * 1.6) * 0.07, now, 0.4)
  crickets.gain.setTargetAtTime(open * clamp(night * 1.6 - 0.6) * 0.022, now, 0.6)
  if (!over && night < 0.6 && now > call) {
    if (call) bird(ctx, wild, now + 0.02)
    call = now + 0.5 + Math.random() * 2.2
  }
  if (!jet) return
  const pace = (kmh / 5) * forward
  engine(desk, jet, now, h, kmh, power, pace, place, speed)
  track(desk, jet, now, pace, place, speed)
  if (over) { was.moving = false; return }
  // Setting off, the couplings pull tight one after another. At rest, the engine lets its steam go and the pump ticks over.
  if (!was.moving && kmh > 1.2) {
    was.moving = true
    for (const [i, wait] of [0.05, 0.3, 0.49].entries()) hit(ctx, desk.rails, jet.joints, JOINTS[(i * 3 + 1) % JOINTS.length], now + wait, { loud: 0.5 - i * 0.13, rate: 0.72 + i * 0.05, bright: 5000 - i * 1200, side: -i * 0.3 })
  } else if (was.moving && kmh < 0.4) {
    was.moving = false
    was.pump = now + 3
    hit(ctx, desk.rails, jet.joints, JOINTS[4], now + 0.04, { loud: 0.4, rate: 0.7, bright: 3500 })
    vent(desk, jet, now + 0.2, 0.7, 2.6, 6000)
  } else if (!was.moving && now > was.pump) {
    was.pump = now + 1.05 + Math.random() * 0.12
    vent(desk, jet, now + 0.03, 0.05, 0.3, 3000)
  }
}

export function mute(off: boolean) {
  muted = off
  if (desk) desk.out.gain.setTargetAtTime(off ? 0 : LEVEL, desk.ctx.currentTime, 0.03)
}
export const wake = () => { start() }
