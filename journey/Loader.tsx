import { useLayoutEffect, useRef } from 'react'

// Stands in for the 3D scene until it runs: a slow glide through a brick tunnel towards the first station.
// Building the scene keeps the graphics card busy, so this is only two flat pictures that grow together. Nothing in it can load late or flicker.
// The tunnel picture has a real hole at its far end. When the scene is ready, the glide speeds up and carries you out through the hole.

type Props = { done?: boolean; gone?: () => void }

export function Loader({ done = false, gone }: Props) {
  const far = useRef<HTMLElement>(null)
  const tunnel = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (!done || !gone) return
    const [sight, walls] = [far.current, tunnel.current]
    if (!sight || !walls || matchMedia('(prefers-reduced-motion: reduce)').matches) { gone(); return }
    const from = new DOMMatrix(getComputedStyle(walls).transform).a
    const grow = (k: number) => `scale(${(from * k).toFixed(3)})`
    // Coming closer at an even speed looks like this: slow at first, then all at once.
    const path = [0, 0.35, 0.6, 0.78, 0.9, 1].map((offset) => ({ offset, transform: grow(1 / (1 - offset * 0.945)) }))
    const time = { duration: 1300, easing: 'cubic-bezier(.45, 0, .8, .8)', fill: 'forwards' } as const
    const ride = [walls.animate(path, time), sight.animate(path, time), sight.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }), walls.animate([{ opacity: 1, offset: 0.8 }, { opacity: 0 }], time)]
    // A hidden tab can hold an animation back, so the clock has the last word.
    const last = setTimeout(gone, 1900)
    ride[0].onfinish = gone
    return () => { clearTimeout(last); for (const a of ride) { a.onfinish = null; a.cancel() } }
  }, [done, gone])

  return (
    <div className="load" data-done={done ? '' : undefined} role="status">
      <span className="hidden">{done ? 'The train is ready' : 'Getting the train ready'}</span>
      <i className="load-far" ref={far} aria-hidden="true" />
      <i className="load-tunnel" ref={tunnel} aria-hidden="true" />
    </div>
  )
}
