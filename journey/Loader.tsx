import { useLayoutEffect, useRef, type RefObject } from 'react'

// Stands in for the 3D scene until its first picture is ready: a ride through a dark tunnel towards the first station.
// The scene is built on the page's main thread, so everything here moves by transform and opacity, which keep running meanwhile.
// The brick roof is eight flat strips around half a circle. `site.css` holds the sizes that go with these.
const ROOF = Array.from({ length: 8 }, (_, i) => ({ transform: `rotateZ(${(i - 3.5) * 22.5}deg) translate3d(0, -130px, 0) rotateX(-90deg)`, backgroundPositionX: `${-i * 51.7}px` }))

type Props = { done?: boolean; scene?: RefObject<HTMLCanvasElement | null>; gone?: () => void }

export function Loader({ done = false, scene, gone }: Props) {
  const exit = useRef<HTMLElement>(null)

  // The train leaves the tunnel: its mouth, wherever it has got to, opens up over the real scene.
  useLayoutEffect(() => {
    if (!done || !gone) return
    const canvas = scene?.current
    const mouth = exit.current?.getBoundingClientRect()
    if (!canvas || !mouth || matchMedia('(prefers-reduced-motion: reduce)').matches) { gone(); return }
    const box = canvas.getBoundingClientRect()
    const round = mouth.width / 2
    const far = Math.max(box.width, box.height) / 2
    canvas.style.zIndex = '1'
    const opening = canvas.animate([
      { clipPath: `inset(${mouth.top}px ${box.width - mouth.right}px ${box.height - mouth.bottom}px ${mouth.left}px round ${round}px ${round}px 0px 0px)` },
      { clipPath: `inset(${-far * 0.6}px ${-far * 0.2}px 0px ${-far * 0.2}px round ${far}px ${far}px 0px 0px)` },
    ], { duration: 1200, easing: 'cubic-bezier(.6, 0, .35, 1)', fill: 'both' })
    const end = () => { opening.cancel(); canvas.style.zIndex = ''; gone() }
    // A hidden tab can hold an animation back, so the clock has the last word.
    const last = setTimeout(end, 1700)
    opening.onfinish = () => { clearTimeout(last); end() }
    return () => { clearTimeout(last); opening.onfinish = null; opening.cancel(); canvas.style.zIndex = '' }
  }, [done, scene, gone])

  return (
    <div className="load" role="status">
      <span className="hidden">{done ? 'The train is ready' : 'Getting the train ready'}</span>
      <div className="load-view" aria-hidden="true">
        <div className="load-bore">
          <div className="load-run">
            {ROOF.map((style) => <i key={style.transform} className="load-roof" style={style} />)}
            <i className="load-wall" />
            <i className="load-wall" />
            <i className="load-floor" />
          </div>
        </div>
        <i className="load-dark" />
        <i className="load-gleam" />
        <i className="load-exit" ref={exit} />
        <i className="load-steam" />
        <i className="load-steam" />
      </div>
    </div>
  )
}
