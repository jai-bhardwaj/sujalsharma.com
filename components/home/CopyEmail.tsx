'use client'

import { useEffect, useRef, useState } from 'react'

export default function CopyEmail({ email }: { email: string }) {
  const [label, setLabel] = useState('Copy email')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function onClick() {
    try {
      await navigator.clipboard.writeText(email)
      setLabel('Copied')
    } catch {
      setLabel('Select and copy')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setLabel('Copy email'), 1800)
  }

  return (
    <button className="btn" type="button" onClick={onClick} aria-live="polite">
      {label}
    </button>
  )
}
