import { useEffect, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { TextInput } from '@astryxdesign/core/TextInput'
import { CircleCheck, CircleX, Eye, EyeOff, Pencil, Undo2 } from 'lucide-react'
import { Line } from './icons'

const PASSAGE =
  'The deposit is held in a separate account. It is returned within 30 days of the end of the tenancy, less the cost of any repairs. The tenant gives two months of notice in writing.'
const QUOTE = 'returned within 30 days of the end of the tenancy'

const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

export function QuoteCheck({ onCheck }: { onCheck: (ok: boolean) => void }) {
  const [quote, setQuote] = useState(QUOTE)
  const q = squash(quote)
  const ok = q.split(' ').length >= 3 && PASSAGE.includes(q)
  useEffect(() => onCheck(ok), [ok, onCheck])
  return (
    <>
      <p className="note verdict" data-ok={ok} role="status">
        <strong><Line of={ok ? CircleCheck : CircleX} />{ok ? 'Found on page 2 of the lease.' : 'Not in the lease.'}</strong>{' '}
        {ok ? 'You get your deposit back within 30 days, minus repairs.' : 'So Sourced shows no answer.'}
      </p>
      <div className="desk quote">
        <TextInput label="Quote behind the answer" size="lg" value={quote} onChange={setQuote} width="100%" />
        {quote === QUOTE
          ? <Button variant="primary" size="lg" label="Change one word" icon={<Line of={Pencil} />} onClick={() => setQuote(QUOTE.replace('30', '14'))} />
          : <Button variant="primary" size="lg" label="Put it back" icon={<Line of={Undo2} />} onClick={() => setQuote(QUOTE)} />}
      </div>
    </>
  )
}

export const SECRETS = [
  { key: 'DATABASE_URL', encoded: 'cG9zdGdyZXM6Ly9kZW1vQGRiOjU0MzIvc2hvcA==' },
  { key: 'REDIS_HOST', encoded: 'cmVkaXMuZGVtby5zdmM=' },
  { key: 'WEBHOOK_SECRET', encoded: 'bm90LWEtcmVhbC1zZWNyZXQ=' },
  { key: 'LOG_LEVEL', encoded: 'aW5mbw==' },
]

export function SecretList({ open, toggle }: { open: readonly boolean[]; toggle: (i: number) => void }) {
  return (
    <ul className="secrets">
      {SECRETS.map(({ key, encoded }, i) => (
        <li key={key}>
          <button type="button" aria-pressed={open[i]} aria-label={`${open[i] ? 'Hide' : 'Reveal'} ${key}`} onClick={() => toggle(i)}>
            <code>{key}</code>
            <Line of={open[i] ? Eye : EyeOff} />
            <code className="val">{open[i] ? atob(encoded) : '••••••••••'}</code>
          </button>
        </li>
      ))}
    </ul>
  )
}
