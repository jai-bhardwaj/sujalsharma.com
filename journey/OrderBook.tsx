import { useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { ArrowRight, X } from 'lucide-react'
import { Line } from './icons'
import { cancel, place, seedBook, type Side } from './engine'

const money = (ticks: number) => (ticks / 100).toFixed(2)

export function useOrderBook() {
  const [book, setBook] = useState(seedBook)
  const [side, setSide] = useState<Side>('buy')
  const [price, setPrice] = useState(105)
  const [qty, setQty] = useState(120)
  const [note, setNote] = useState('Blue towers are buyers, orange are sellers. The lowest block in a tower trades first.')
  const [filled, setFilled] = useState(0)
  const mine = [...book.levels.values()].flat().filter((o) => o.mine)

  const submit = () => {
    const ticks = Math.round((price * 100) / 25) * 25
    const r = place(book, side, ticks, qty, true)
    setBook(r.book)
    const done = qty - r.resting
    if (done > 0) setFilled((n) => n + 1)
    const verb = side === 'buy' ? 'Bought' : 'Sold'
    const parts = r.fills.map((f) => `${f.qty} at ${money(f.price)}`).join(', ')
    const rest = r.resting > 0 ? `Your ${r.resting} left over ${r.resting === 1 ? 'waits' : 'wait'} at ${money(ticks)}, in yellow.` : ''
    setNote(done > 0 ? `${verb} ${parts}. ${rest}` : `Nothing to match yet. ${rest}`)
  }
  const drop = () => {
    setBook(mine.reduce((b, o) => cancel(b, o.id), book))
    setNote('Your order is cancelled. Everyone behind it keeps their place.')
  }
  const choose = (v: string) => {
    if (v !== 'buy' && v !== 'sell') return
    setSide(v)
    setPrice(v === 'buy' ? 105 : 104)
  }
  return { book, side, choose, price, setPrice, qty, setQty, note, filled, submit, drop, waiting: mine.length > 0 }
}

export function Ticket({ m }: { m: ReturnType<typeof useOrderBook> }) {
  return (
    <form
      className="desk ticket"
      aria-label="Place an order"
      onSubmit={(e) => {
        e.preventDefault()
        m.submit()
      }}
    >
      <SegmentedControl label="Side" layout="fill" size="lg" value={m.side} onChange={m.choose}>
        <SegmentedControlItem value="buy" label="Buy" />
        <SegmentedControlItem value="sell" label="Sell" />
      </SegmentedControl>
      <NumberInput label="Quantity" size="lg" value={m.qty} onChange={m.setQty} min={1} max={500} isIntegerOnly width="100%" />
      <NumberInput label="Limit price" size="lg" value={m.price} onChange={m.setPrice} min={103.5} max={105.5} step={0.25} formatValue={(v) => v.toFixed(2)} hasNumberSteppers width="100%" />
      <Button type="submit" variant="primary" size="lg" label="Place order" endContent={<Line of={ArrowRight} />} />
      {m.waiting && <Button size="lg" label="Cancel mine" icon={<Line of={X} />} onClick={m.drop} />}
    </form>
  )
}
