'use client'

import { useEffect, useState } from 'react'

type Level = [price: number, size: number]

const START_ASKS: Level[] = [
  [104.75, 88],
  [105, 35],
  [105.25, 62],
  [105.5, 40],
]
const START_BIDS: Level[] = [
  [104.25, 70],
  [104, 44],
  [103.75, 96],
  [103.5, 52],
]

const copy = (levels: Level[]): Level[] => levels.map(([p, q]) => [p, q])

type State = { asks: Level[]; bids: Level[]; last: string; flash: 'a' | 'b' | null; tick: number }

export default function OrderBook() {
  const [s, setS] = useState<State>({
    asks: copy(START_ASKS),
    bids: copy(START_BIDS),
    last: 'filled',
    flash: null,
    tick: 0,
  })

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      setS((prev) => {
        const asks = copy(prev.asks)
        const bids = copy(prev.bids)
        const buy = Math.random() < 0.5
        const side = buy ? asks : bids
        const other = buy ? bids : asks
        const q = 5 + Math.floor(Math.random() * 20)
        side[0][1] -= q
        if (side[0][1] <= 8) side[0][1] = 30 + Math.floor(Math.random() * 60)
        const k = Math.floor(Math.random() * other.length)
        other[k][1] = Math.max(12, other[k][1] + Math.floor(Math.random() * 21) - 10)
        return { asks, bids, last: `${buy ? 'buy' : 'sell'} ${q}`, flash: buy ? 'a' : 'b', tick: prev.tick + 1 }
      })
    }, 1400)
    return () => window.clearInterval(id)
  }, [])

  let t = 0
  const askTotals = s.asks.map(([, q]) => (t += q))
  t = 0
  const bidTotals = s.bids.map(([, q]) => (t += q))
  const max = Math.max(askTotals[askTotals.length - 1], bidTotals[bidTotals.length - 1])
  const mid = ((s.asks[0][0] + s.bids[0][0]) / 2).toFixed(2)

  // Asks show highest price on top, so the best ask sits next to the spread.
  const askRows = s.asks.map((lvl, i) => ({ lvl, tot: askTotals[i], best: i === 0 })).reverse()
  const bidRows = s.bids.map((lvl, i) => ({ lvl, tot: bidTotals[i], best: i === 0 }))

  const row = (cls: 'ask' | 'bid', r: { lvl: Level; tot: number; best: boolean }) => {
    const flash = r.best && s.flash === (cls === 'ask' ? 'a' : 'b')
    return (
      <div
        key={`${cls}-${r.lvl[0]}`}
        className={`row ${cls}${flash ? (s.tick % 2 ? ' flash' : ' flash2') : ''}`}
      >
        <div className="bar" style={{ width: `${Math.round((r.tot / max) * 100)}%` }} />
        <span className="p num">{r.lvl[0].toFixed(2)}</span>
        <span className="num">{r.lvl[1]}</span>
        <span className="num">{r.tot}</span>
      </div>
    )
  }

  return (
    <div
      className="book"
      role="img"
      aria-label="An order book: sell orders above, buy orders below, with the benchmark numbers underneath"
    >
      <div className="bhead">
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>
          <b>order-book</b> · price-time priority
        </span>
        <span className="tag">C++23</span>
      </div>
      <div className="cols">
        <span>Price</span>
        <span>Size</span>
        <span>Total</span>
      </div>
      <div className="rows">{askRows.map((r) => row('ask', r))}</div>
      <div className="spread">
        <span className="trade">
          Last trade <span className="tag">{s.last}</span>
        </span>
        <b className="num">{mid}</b>
      </div>
      <div className="rows">{bidRows.map((r) => row('bid', r))}</div>
      <div className="bfoot">
        <div>
          <div className="big num">
            125<small>ns</small>
          </div>
          <div className="lab">per order, 1M orders</div>
        </div>
        <div>
          <div className="big num">~8M</div>
          <div className="lab">orders a second</div>
        </div>
      </div>
    </div>
  )
}
