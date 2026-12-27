import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { ArrowRight, ChevronsRight, Megaphone, OctagonMinus, Volume2, VolumeX, X } from 'lucide-react'
import { Line } from './icons'
import { STOPS } from './Ride'
import { mute, rolling, wake, whistle } from './sound'
import { GAP, JOINT } from './kit'
import { STROKE } from './train'
import type { World } from './world'

const END = STOPS.length - 1
const TAP = 280

// Phones that can vibrate do: a thud for each stroke at low speed, then a double knock at every rail joint
// with a rumble in between, which lasts until the next joint. Pulses under about 15 ms are lost on many phones.
const feel = () => {
  let [joint, stroke, last, on] = [0, 0, 0, false]
  const send = (pattern: number | number[]) => navigator.vibrate?.(pattern)
  return (place: number, kmh: number, brake: number) => {
    const [a, b, now] = [Math.floor(place / JOINT), Math.floor(place / STROKE), performance.now()]
    const [crossed, beat] = [a !== joint, b !== stroke]
    joint = a
    stroke = b
    if (kmh < 1) {
      if (on) send(0)
      on = false
      return
    }
    if (now - last < 90) return
    const pace = kmh / 5
    if (crossed && kmh > 2) {
      const [hit, gap] = [Math.round(28 + kmh / 2.5), Math.round(Math.min(220, Math.max(45, 1700 / pace)))]
      const pattern = [hit, gap, Math.round(hit * 0.7)]
      const left = Math.min(1500, (JOINT / pace) * 1000) - hit * 1.7 - gap - 60
      const hum = brake > 0.5 ? 24 : 15
      if (kmh >= 18) for (let t = 0; t < left; t += 45 + hum) pattern.push(45, hum)
      send(pattern)
    } else if (beat && kmh < 18) send(brake > 0.5 ? 30 : 22)
    else return
    last = now
    on = true
  }
}

// The visitor drives. Holding a button or an arrow key works the motor and the brake,
// and a short tap on Go rides to the next station.
export function Drive({ world, line, leave, pass }: { world: World; line: RefObject<HTMLElement | null>; leave: (stop: number) => void; pass: (stop: number) => void }) {
  const speed = useRef<HTMLElement>(null)
  const where = useRef(0)
  const since = useRef(0)
  const blast = useRef<(() => void) | null>(null)
  const [at, setAt] = useState({ here: 0, next: 1, slow: true, auto: false })
  const [quiet, setQuiet] = useState(false)
  const [held, setHeld] = useState(0)
  const blow = () => { blast.current ??= whistle(); world.whistle(true) }
  const hush = () => { blast.current?.(); blast.current = null; world.whistle(false) }
  const push = (v: number) => {
    if (v > 0) since.current = performance.now()
    // Letting go of Go quickly means "take me to the next one".
    const next = Math.floor(where.current + 0.06) + 1
    const tapped = v === 0 && since.current > 0 && performance.now() - since.current < TAP
    if (v <= 0) since.current = 0
    setHeld(v)
    world.throttle(v)
    if (tapped && next <= END) world.ride(next)
  }

  useEffect(() => {
    wake()
    const buzz = feel()
    world.drive(({ t, kmh, power, brake, night, dest }) => {
      where.current = t
      if (speed.current) speed.current.textContent = String(Math.round(kmh))
      line.current?.style.setProperty('--at', String(t / END))
      rolling(kmh, power, brake, t * GAP, night)
      buzz(t * GAP, kmh, brake)
      const near = Math.round(t)
      pass(near)
      const auto = dest >= 0
      const next = { here: Math.abs(t - near) < 0.13 ? near : -1, next: auto ? dest : Math.min(END, Math.floor(t + 0.06) + 1), slow: kmh < 6, auto }
      setAt((o) => (o.here === next.here && o.next === next.next && o.slow === next.slow && o.auto === next.auto ? o : next))
    })
    const keys = new Set<string>()
    const steer = () => push((keys.has('ArrowRight') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('ArrowDown') ? 1 : 0))
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave(Math.round(where.current))
      if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) blow() }
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      if (e.repeat) return
      keys.add(e.key)
      steer()
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ') hush()
      if (keys.delete(e.key)) steer()
    }
    const lost = () => { hush(); since.current = 0; if (keys.size) { keys.clear(); push(0) } }
    const hold = (e: Event) => e.preventDefault()
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', lost)
    addEventListener('wheel', hold, { passive: false })
    addEventListener('touchmove', hold, { passive: false })
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
      removeEventListener('blur', lost)
      removeEventListener('wheel', hold)
      removeEventListener('touchmove', hold)
      hush()
      navigator.vibrate?.(0)
      rolling(0, 0, 0, 0, -1)
      world.drive(null)
    }
    // The controls belong to one world for as long as the visitor drives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world])

  // The scene makes room for the controls on small screens.
  const info = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fit = () => { if (info.current) world.clear(info.current.getBoundingClientRect().top / innerHeight) }
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [world, at])

  const press = (on: () => void, off: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); on() },
    onPointerUp: off,
    onPointerCancel: off,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onKeyDown: (e: { key: string; repeat: boolean }) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on() },
    onKeyUp: (e: { key: string }) => { if (e.key === ' ' || e.key === 'Enter') off() },
  })
  const parked = at.here >= 0 && at.slow && !at.auto
  const over = parked && at.here === END
  const coming = STOPS[at.next].label
  return (
    <div className="cab" role="group" aria-label="Drive the train">
      <div className="cab-top">
        <Button size="lg" label={quiet ? 'Turn sound on' : 'Turn sound off'} isIconOnly icon={<Line of={quiet ? VolumeX : Volume2} />} onClick={() => { mute(!quiet); setQuiet(!quiet) }} />
        <Button size="lg" label="Stop driving" icon={<Line of={X} />} onClick={() => leave(Math.round(where.current))} />
      </div>
      <div className="cab-info" ref={info}>
        <p className="next" aria-live="polite"><span>{parked ? 'You’re at' : 'Coming up'}</span>{parked ? STOPS[at.here].label : coming}</p>
        <p className="speed"><b ref={speed}>0</b> km/h</p>
        {parked && <Button variant="primary" size="lg" label={at.here === 0 ? 'Get off here' : `Get off at ${STOPS[at.here].label}`} endContent={<Line of={ArrowRight} />} onClick={() => leave(at.here)} />}
      </div>
      <div className="pedals">
        <button type="button" className="pedal" data-held={held < 0 ? '' : undefined} {...press(() => push(-1), () => push(0))}><Line of={OctagonMinus} />Brake</button>
        <button type="button" className="pedal" {...press(blow, hush)}><Line of={Megaphone} />Whistle</button>
        <button type="button" className="pedal go" data-held={held > 0 || at.auto ? '' : undefined} disabled={over} {...press(() => push(1), () => push(0))}><Line of={ChevronsRight} />{over ? 'Last stop' : at.auto ? 'On the way' : 'Go'}</button>
      </div>
      <p className="keys">{over ? 'End of the line. Hold the brake to roll back.' : at.auto ? `Riding to ${coming}. Hold Go or Brake to take over.` : `Tap Go to ride to ${coming}, or hold it to drive yourself.`}<span> Arrow keys work too, and space is the whistle.</span></p>
    </div>
  )
}
