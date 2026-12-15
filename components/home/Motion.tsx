'use client'

import { useEffect } from 'react'

/**
 * Page motion for the home page, all progressive: with no JS the page is
 * fully visible and static.
 *  - [data-reveal] blocks fade and rise in as they scroll into view
 *  - [data-count] numbers count up once, when first seen
 *  - .card elements get a soft light that follows the pointer
 *  - the header gains a shadow once the page scrolls
 * Everything is skipped when the visitor asks for reduced motion.
 */
export default function Motion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.home')
    if (!root) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // Header shadow on scroll
    const onScroll = () => root.classList.toggle('scrolled', window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    if (reduced || !('IntersectionObserver' in window)) {
      return () => window.removeEventListener('scroll', onScroll)
    }

    root.classList.add('js')

    const countUp = (el: HTMLElement) => {
      const target = Number(el.dataset.count)
      if (!Number.isFinite(target)) return
      const start = performance.now()
      const dur = 1100
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / dur))
        const eased = 1 - Math.pow(1 - t, 4)
        el.textContent = String(Math.round(target * eased))
        if (t < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const el = e.target as HTMLElement
          el.classList.add('in')
          el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp)
          io.unobserve(el)
          // Once in place, hand the element back to its own hover transitions.
          window.setTimeout(() => el.removeAttribute('data-reveal'), 1300)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )
    const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    blocks.forEach((el) => io.observe(el))

    // Safety net: never leave anything hidden if the observer misses it.
    const safety = window.setTimeout(() => {
      blocks.forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top < window.innerHeight) el.classList.add('in')
      })
    }, 2500)

    // Pointer light on cards (fine pointers only)
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const onMove = (ev: PointerEvent) => {
      const card = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.card')
      if (!card) return
      const r = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`)
      card.style.setProperty('--my', `${ev.clientY - r.top}px`)
    }
    if (fine) root.addEventListener('pointermove', onMove, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      root.removeEventListener('pointermove', onMove)
      window.clearTimeout(safety)
      io.disconnect()
    }
  }, [])

  return null
}
