import { useEffect, useRef, useState } from 'react'
import { createWorld, type Sign, type World } from './world'

// `beats` is how many screens of text a stop has. The train waits until they are read.
export const STOPS = [
  { id: 'start', label: 'Start', title: 'SUJAL SHARMA', beats: 1 },
  { id: 'ghaziabad', label: 'Ghaziabad', title: 'GHAZIABAD', beats: 1 },
  { id: 'noida', label: 'Noida', title: 'NOIDA', beats: 2 },
  { id: 'hyderabad', label: 'Hyderabad', title: 'HYDERABAD', beats: 2 },
  { id: 'order-book', label: 'Order book', title: 'ORDER BOOK', beats: 2 },
  { id: 'sourced', label: 'Sourced', title: 'SOURCED', beats: 2 },
  { id: 'lanternhex', label: 'Lanternhex', title: 'LANTERNHEX', beats: 2 },
  { id: 'next-stop', label: 'Next stop', title: 'NEXT STOP', beats: 2 },
] as const

const NONE: Sign = { local: '', name: '' }
const SIGNS: readonly Sign[] = [
  NONE,
  { local: 'गाज़ियाबाद', name: 'Ghaziabad' },
  { local: 'नोएडा', name: 'Noida' },
  { local: 'హైదరాబాద్  हैदराबाद', name: 'Hyderabad' },
]

type Place = { t: number; stop: number; beat: number }

// The train stands still while a stop is on screen and travels in the gaps.
function journeyAt(stops: readonly HTMLElement[]): Place {
  const vh = innerHeight
  const y = scrollY
  let t = 0
  let stop = -1
  let beat = 0
  stops.forEach((el, i) => {
    const arrive = el.offsetTop
    const depart = arrive + el.offsetHeight - vh
    if (i > 0) {
      const prev = stops[i - 1]
      const leave = prev.offsetTop + prev.offsetHeight - vh
      const k = Math.max(0, Math.min(1, (y - leave) / (arrive - leave)))
      t += k * k * (3 - 2 * k)
    }
    const slack = vh * 0.24
    if (y < arrive - slack || y > depart + slack) return
    stop = i
    const n = STOPS[i].beats
    beat = Math.max(0, Math.min(n - 1, Math.floor(((y - arrive) / Math.max(1, depart - arrive)) * n)))
  })
  return { t, stop, beat }
}

export function goTo(stop: number, beat = 0, now = false) {
  const el = document.getElementById(STOPS[stop].id)
  if (!el) return
  const room = el.offsetHeight - innerHeight
  scrollTo({ top: el.offsetTop + (beat ? (room * (beat + 0.35)) / STOPS[stop].beats : 0), behavior: now ? 'instant' : undefined })
}

export function useRide() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const line = useRef<HTMLElement>(null)
  const [world, setWorld] = useState<World | null>(null)
  const [at, setAt] = useState({ near: 0, stop: 0, beat: 0 })
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let made: World | null = null
    let gone = false
    const stops = STOPS.map((s) => document.getElementById(s.id)).filter((s) => s !== null)
    const sync = () => {
      const { t, stop, beat } = journeyAt(stops)
      made?.go(still ? Math.round(t) : t)
      line.current?.style.setProperty('--at', String(t / (STOPS.length - 1)))
      const near = Math.round(t)
      setAt((o) => (o.near === near && o.stop === stop && o.beat === beat ? o : { near, stop, beat }))
    }
    const size = () => { made?.resize(); sync() }
    const point = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') made?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    }
    const fonts = Promise.all([
      document.fonts.load('800 80px "Big Shoulders Variable"', 'SUJAL'),
      document.fonts.load('800 80px Mukta', 'Noida नोएडा'),
      document.fonts.load('700 80px "Noto Sans Telugu"', 'హై'),
    ])
    const wait = new Promise((r) => setTimeout(r, 2500))
    // The loading picture is on screen before the building starts, because building holds the page up.
    const painted = new Promise((r) => { setTimeout(r, 150); requestAnimationFrame(() => setTimeout(r)) })
    Promise.all([Promise.race([fonts, wait]).catch(() => undefined), painted]).then(() => {
      if (gone) return
      try {
        made = createWorld(el, SIGNS, STOPS.map((s) => s.title), still)
      } catch (e) {
        console.warn('3D is not available, showing the page without it.', e)
        setFailed(true)
        return
      }
      setWorld(made)
      // The scene opens once it runs evenly, not at its first picture, because the first few are the slowest.
      const open = () => {
        const start = performance.now()
        let last = start
        let even = 0
        const look = (now: number) => {
          if (gone) return
          even = now - last < 45 ? even + 1 : 0
          last = now
          if (even > 5 || now - start > 900) setReady(true)
          else requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }
      made.ready.then(open, () => setReady(true))
      sync()
    })
    sync()
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', size)
    addEventListener('pointermove', point, { passive: true })
    return () => {
      gone = true
      removeEventListener('scroll', sync)
      removeEventListener('resize', size)
      removeEventListener('pointermove', point)
      made?.dispose()
    }
  }, [])
  return { canvas, world, line, failed, ready: ready || failed, ...at }
}
