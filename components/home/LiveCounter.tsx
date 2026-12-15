'use client'

import { useEffect, useRef } from 'react'

// The repo's benchmark: about 8M orders a second (README, 1M orders).
const RATE = 8_000_000

export default function LiveCounter() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fmt = new Intl.NumberFormat('en-US')
    const t0 = performance.now()
    let raf = 0
    let last = -Infinity
    const tick = (now: number) => {
      if (now - last >= (reduced ? 1000 : 40)) {
        last = now
        el.textContent = fmt.format(Math.max(0, Math.floor(((now - t0) / 1000) * RATE)))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="live">
      <div className="live-lab">
        <span className="dot" aria-hidden="true" />
        Orders this engine could have matched since you opened this page
      </div>
      <div className="live-num num" aria-hidden="true">
        <span ref={ref}>0</span>
      </div>
      <div className="live-foot">At the benchmark&apos;s rate of about 8M orders a second.</div>
    </div>
  )
}
