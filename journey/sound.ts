// The train's sounds. The engine, the whistle and the steam are recordings; the browser plays them in time with the train.
// Engine: "Steam Train" by Daniel Simion, from SoundBible. Whistle: "steam train horn 01" by eliasheuninck, edited by Wuzzy.
// Steam: by Janis Lukss. The last two are from OpenSFX. All are CC BY 3.0.
// Wheels, rumble, rail joints, brakes, birds and crickets are made in the browser.
// Nothing plays until the visitor presses something.

import { JOINT, TUNNELS, clamp, ramp } from './kit'
import { STROKE } from './train'

type Desk = { ctx: AudioContext; out: GainNode; air: AudioBuffer; wheels: GainNode; tone: BiquadFilterNode; rumble: Rumble; hiss: GainNode; pistons: GainNode; tunnel: GainNode; wild: GainNode; crickets: GainNode; squeal: GainNode; horns: GainNode; clips: Promise<Clips> }
let desk: Desk | null = null
let jet: Clips | null = null
let muted = false
let joint = 0
let stroke = 0
let clock = 0
let call = 0
const LEVEL = 0.6

const noise = (c: BaseAudioContext, seconds: number, shape: (white: number, at: number) => number) => {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = shape(Math.random() * 2 - 1, i / c.sampleRate)
  return b
}

// Sound rolling back off hills and buildings: a few clear echoes, then a long soft tail.
function outdoors(c: BaseAudioContext) {
  let low = 0
  const b = noise(c, 3, (w, t) => { low += (w - low) * (0.42 * Math.exp(-t * 1.1) + 0.04); return low * Math.exp(-t * 2.3) * Math.min(1, t * 14) * 0.5 })
  const d = b.getChannelData(0)
  for (const [at, k] of [[0.09, 0.32], [0.21, 0.24], [0.38, 0.17], [0.61, 0.1]]) for (let i = 0; i < 90; i++) d[Math.floor(at * c.sampleRate) + i] += k * Math.exp(-i / 22)
  const v = c.createConvolver()
  v.buffer = b
  return v
}

// Recordings travel inside the page as text, so nothing has to be fetched.
const fetchClip = (name: string) => fetch(`/ride/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer() })
type Clips = { blast: { b: AudioBuffer; from: number; to: number }[]; end: AudioBuffer; steam: AudioBuffer; engine: AudioBuffer; lead: number }
// The middle of the whistle is joined to itself without a seam, so it can be held for as long as the visitor likes.
const held = (c: BaseAudioContext, src: AudioBuffer, from: number, to: number) => {
  const [x, rate] = [src.getChannelData(0), src.sampleRate]
  const [a, z, mix] = [Math.floor(from * rate), Math.floor(to * rate), Math.floor(0.2 * rate)]
  const b = c.createBuffer(1, z, rate)
  const y = b.getChannelData(0)
  for (let i = 0; i < z; i++) {
    const k = i - (z - mix)
    y[i] = k < 0 ? x[i] : x[i] * Math.cos((k / mix) * (Math.PI / 2)) + x[a - mix + k] * Math.sin((k / mix) * (Math.PI / 2))
  }
  return { b, from: a / rate, to: z / rate }
}
export async function load(c: BaseAudioContext): Promise<Clips> {
  const [w, steam, engine] = await Promise.all(['whistle', 'steam', 'engine'].map((name) => fetchClip(name).then((data) => c.decodeAudioData(data))))
  // Browsers pad an MP3 by different amounts, so the first stroke is found by listening for it.
  const lead = Math.max(0, engine.getChannelData(0).findIndex((v) => Math.abs(v) > 0.05)) / engine.sampleRate
  return { engine, lead, blast: [held(c, w, 0.5, 1.12), held(c, w, 0.38, 0.97)], end: w, steam }
}

// A real steam whistle. Two takes of the same recording run a hair apart, so a long blast never sounds like a loop.
export function blow(c: BaseAudioContext, to: AudioNode, { blast, end }: Clips) {
  const mix = c.createGain()
  mix.gain.value = 1.5
  const room = outdoors(c)
  const wet = c.createGain()
  wet.gain.value = 0.55
  mix.connect(to)
  mix.connect(room).connect(wet).connect(to)
  const at = c.currentTime + 0.01
  const takes = blast.map(({ b, from, to: until }, i) => {
    const s = c.createBufferSource()
    s.buffer = b
    s.loop = true
    s.loopStart = from
    s.loopEnd = until
    const rate = i ? 0.996 : 1
    s.playbackRate.setValueAtTime(rate * 0.95, at)
    s.playbackRate.linearRampToValueAtTime(rate, at + 0.16)
    const g = c.createGain()
    g.gain.value = i ? 0.45 : 0.75
    s.connect(g).connect(mix)
    s.start(at + i * 0.012)
    return { s, g, rate }
  })
  return (when: number) => {
    const stop = Math.max(when, at + 0.45)
    // The cord is let go: the note sinks and thins out into the last part of the recording.
    for (const { s, g, rate } of takes) {
      s.playbackRate.setTargetAtTime(rate * 0.93, stop, 0.2)
      g.gain.setTargetAtTime(0, stop, 0.11)
      s.stop(stop + 1.2)
    }
    const s = c.createBufferSource()
    s.buffer = end
    s.playbackRate.setValueAtTime(0.99, stop)
    s.playbackRate.linearRampToValueAtTime(0.92, stop + 0.6)
    const g = c.createGain()
    g.gain.setValueAtTime(0, stop)
    g.gain.linearRampToValueAtTime(0.4, stop + 0.08)
    g.gain.setTargetAtTime(0, stop + 0.15, 0.16)
    s.connect(g).connect(mix)
    s.start(stop, 1.25)
  }
}

// Twelve strokes in a row from a real engine pulling away: where each begins, in seconds after the first, and where the last ends.
// Played in their own order they keep that engine's uneven gait.
const CUTS = [0, 0.308, 0.609, 0.935, 1.23, 1.543, 1.838, 2.131, 2.421, 2.71, 2.998, 3.296, 3.55]
const RISE = 0.012
export function chuff(c: BaseAudioContext, to: AudioNode, { engine, lead, steam }: Clips, at: number, gap: number, work: number, beat: number) {
  const n = ((beat % 12) + 12) % 12
  const loud = 0.3 + work * 0.7
  // Slow, heavy strokes sound deeper than quick, light ones.
  const rate = 0.86 + 0.16 * clamp((0.42 - gap) / 0.3)
  const room = (CUTS[n + 1] - CUTS[n]) / rate
  const long = Math.min(room, Math.max(0.13, gap * 1.25))
  const s = c.createBufferSource()
  s.buffer = engine
  s.playbackRate.value = rate
  // Working hard, the engine barks. Running easily, it only breathes.
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 2200 + work * 7000
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(loud * 1.1, at + RISE)
  g.gain.setValueAtTime(loud * 1.1, at + long * 0.5)
  g.gain.setTargetAtTime(0, at + long * 0.5, long * 0.12)
  s.connect(f).connect(g).connect(to)
  s.start(at, Math.max(0, lead + CUTS[n] - RISE), long * rate + 0.02)
  // The push of air under it, and steam trailing off between slow strokes
  const tail = Math.min(0.75, gap * 1.2)
  for (const [type, hz, k, speed, last] of [['lowpass', 330 + work * 120, 0.9, 0.11, 0.8], ['highpass', 2600, 0.26 * clamp((gap - 0.15) / 0.3), 0.9, 1]] as const) {
    const a = c.createBufferSource()
    a.buffer = steam
    a.playbackRate.value = speed
    const b = c.createBiquadFilter()
    b.type = type
    b.frequency.value = hz
    const h = c.createGain()
    h.gain.setValueAtTime(0.0001, at)
    h.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud * k), at + 0.05)
    h.gain.exponentialRampToValueAtTime(0.0002, at + tail * last)
    a.connect(b).connect(h).connect(to)
    a.start(at, 0.06 + Math.random() * 0.45)
    a.stop(at + tail * last + 0.02)
  }
}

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

function start(): Desk {
  if (desk) {
    void desk.ctx.resume()
    return desk
  }
  const ctx = new AudioContext()
  const out = ctx.createGain()
  out.gain.value = muted ? 0 : LEVEL
  const safe = ctx.createDynamicsCompressor()
  safe.threshold.value = -12
  safe.ratio.value = 14
  safe.attack.value = 0.002
  const trim = ctx.createGain()
  trim.gain.value = 0.82
  out.connect(safe).connect(trim).connect(ctx.destination)
  const horns = ctx.createGain()
  horns.gain.value = 0.85
  horns.connect(out)
  const air = noise(ctx, 2, (w) => w)
  let low = 0
  const roll = ctx.createBufferSource()
  roll.buffer = noise(ctx, 2, (w) => { low = (low + 0.02 * w) / 1.02; return low * 3.5 })
  roll.loop = true
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  const quiet = () => { const g = ctx.createGain(); g.gain.value = 0; return g }
  const wheels = quiet()
  roll.connect(tone).connect(wheels).connect(out)
  roll.start()
  const rumble = shudder(ctx, wheels)
  // Steam always leaks a little. The chuffs go through a touch of echo.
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
  const pistons = ctx.createGain()
  pistons.gain.value = 1.1
  const hills = outdoors(ctx)
  const some = ctx.createGain()
  some.gain.value = 0.22
  pistons.connect(out)
  pistons.connect(hills).connect(some).connect(out)
  // Inside a tunnel every sound comes back off the walls: close, dense and dark.
  const walls = ctx.createConvolver()
  let dull = 0
  walls.buffer = noise(ctx, 2.2, (w, t) => { dull += (w - dull) * 0.34; return dull * Math.exp(-t * 2.6) * 0.6 })
  const tunnel = quiet()
  for (const from of [pistons, wheels, horns]) from.connect(walls)
  walls.connect(tunnel).connect(out)
  // Birds by day, crickets by night
  const wild = quiet()
  wild.connect(out)
  wild.connect(hills)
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
  desk = { ctx, out, air, wheels, tone, rumble, hiss, pistons, tunnel, wild, crickets, squeal, horns, clips: load(ctx) }
  void desk.clips.then((c) => { jet = c })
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
  })
  return () => {
    gone = true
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

// `kmh` is the speed, `power` and `brake` run from 0 to 1, `place` is the distance along the line,
// and `night` runs from 0 to 1. Below 0 means the ride is over, so everything goes quiet.
export function rolling(kmh: number, power: number, brake: number, place: number, night: number) {
  if (!desk) return
  const { ctx, out, air, wheels, tone, rumble, hiss, pistons, tunnel, wild, crickets, squeal } = desk
  const now = ctx.currentTime
  const speed = Math.min(1.4, kmh / 65)
  wheels.gain.setTargetAtTime(speed * 0.6, now, 0.12)
  tone.frequency.setTargetAtTime(90 + speed * 320, now, 0.12)
  rumble.deep.gain.setTargetAtTime(2.6 + power * 0.8, now, 0.2)
  rumble.body.gain.setTargetAtTime(3.4 + power * 1.6 + brake * 2, now, 0.2)
  rumble.flutter.playbackRate.setTargetAtTime(0.7 + speed * 0.45, now, 0.2)
  rumble.hz.frequency.setTargetAtTime(150 + speed * 90, now, 0.2)
  hiss.gain.setTargetAtTime(night < 0 ? 0 : 0.014 + power * 0.012, now, 0.25)
  squeal.gain.setTargetAtTime(kmh > 1 && kmh < 30 ? brake * 0.12 * (1 - kmh / 30) : 0, now, 0.1)
  const under = 1 - ramp(12, 24, Math.min(...TUNNELS.map((t) => Math.abs(place - t))))
  tunnel.gain.setTargetAtTime(under * 0.9, now, 0.1)
  // The slower the train, the more of the countryside comes through.
  const open = (1 - under) * (1 - 0.55 * Math.min(1, speed))
  wild.gain.setTargetAtTime(night < 0 ? 0 : open * clamp(1 - night * 1.6) * 0.07, now, 0.4)
  crickets.gain.setTargetAtTime(open * clamp(night * 1.6 - 0.6) * 0.022, now, 0.6)
  if (night >= 0 && night < 0.6 && now > call) {
    if (call) bird(ctx, wild, now + 0.02)
    call = now + 0.5 + Math.random() * 2.2
  }
  // Four strokes to a turn of the wheels, in time with the rods and the puffs of steam
  const beat = Math.floor(place / STROKE)
  if (beat !== stroke) {
    const quick = kmh / 5 / STROKE
    if (jet && kmh > 0.6 && now > clock) {
      chuff(ctx, pistons, jet, now + 0.01, 1 / Math.max(quick, 1), Math.max(0.1, power) / (1 + speed * 0.6), beat)
      // Pulling hard and slowly, every stroke shoves the whole engine.
      const shove = clamp(1.25 - speed * 1.6) * (0.12 + power * 0.4)
      if (shove > 0.03) thud(ctx, pistons, now + 0.012, 46, shove, 0.2)
      clock = now + 0.045
    }
    stroke = beat
  }
  const n = Math.floor(place / JOINT)
  if (n === joint) return
  joint = n
  if (speed < 0.04) return
  // Two axles pass each joint, close together.
  const apart = Math.min(0.16, 0.07 / Math.max(speed, 0.2))
  for (const wait of [0, apart]) {
    thud(ctx, wheels, now + wait, wait ? 58 : 52, 0.44 / Math.max(0.35, speed * 0.6) * (0.45 + 0.4 * Math.min(1, speed)), 0.17)
    const s = ctx.createBufferSource()
    s.buffer = air
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = wait ? 520 : 610
    f.Q.value = 2.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.16 + 0.3 * Math.min(1, speed), now + wait)
    g.gain.exponentialRampToValueAtTime(0.001, now + wait + 0.08)
    s.connect(f).connect(g).connect(out)
    s.start(now + wait, Math.random())
    s.stop(now + wait + 0.1)
  }
}

export function mute(off: boolean) {
  muted = off
  if (desk) desk.out.gain.setTargetAtTime(off ? 0 : LEVEL, desk.ctx.currentTime, 0.03)
}
export const wake = () => { start() }
