// The rules of the C++ order book, rewritten for the browser:
// best price first, then first in, first out at each price.
// Prices are integer ticks (cents), so nothing rounds.

export type Side = 'buy' | 'sell'
export type Order = { id: number; side: Side; price: number; qty: number; mine: boolean }
export type Fill = { price: number; qty: number }
export type Book = { nextId: number; levels: ReadonlyMap<number, readonly Order[]> }
export type Placed = { book: Book; fills: Fill[]; resting: number }

export function place(book: Book, side: Side, price: number, qty: number, mine: boolean): Placed {
  const levels = new Map(book.levels)
  const fills: Fill[] = []
  let left = qty
  const other: Side = side === 'buy' ? 'sell' : 'buy'
  const prices = [...levels.keys()]
    .filter((p) => levels.get(p)?.[0]?.side === other && (side === 'buy' ? p <= price : p >= price))
    .sort((a, b) => (side === 'buy' ? a - b : b - a))

  for (const p of prices) {
    const queue = [...(levels.get(p) ?? [])]
    let traded = 0
    while (left > 0 && queue.length > 0) {
      const first = queue[0]
      const take = Math.min(left, first.qty)
      traded += take
      left -= take
      if (take === first.qty) queue.shift()
      else queue[0] = { ...first, qty: first.qty - take }
    }
    if (traded > 0) fills.push({ price: p, qty: traded })
    if (queue.length > 0) levels.set(p, queue)
    else levels.delete(p)
    if (left === 0) break
  }
  if (left > 0) {
    levels.set(price, [...(levels.get(price) ?? []), { id: book.nextId, side, price, qty: left, mine }])
  }
  return { book: { nextId: book.nextId + 1, levels }, fills, resting: left }
}

export function cancel(book: Book, id: number): Book {
  const levels = new Map(book.levels)
  for (const [p, queue] of levels) {
    const rest = queue.filter((o) => o.id !== id)
    if (rest.length === queue.length) continue
    if (rest.length > 0) levels.set(p, rest)
    else levels.delete(p)
  }
  return { ...book, levels }
}

export const MID = 10450
export const TICK = 25
export const COLUMNS = Array.from({ length: 17 }, (_, i) => MID + (i - 8) * TICK)

const SEED = [
  [40, 25, 15],
  [30, 45, 20],
  [60, 20, 35],
  [50, 40, 25, 30],
  [70, 35, 40],
  [45, 60, 30, 40],
  [80, 50, 65],
  [60, 90, 40, 45],
]

export function seedBook(): Book {
  let book: Book = { nextId: 1, levels: new Map() }
  SEED.forEach((sizes, i) => {
    const step = (i + 1) * TICK
    sizes.forEach((q) => (book = place(book, 'buy', MID - step, q, false).book))
    const flipped = [...sizes].reverse()
    flipped.forEach((q) => (book = place(book, 'sell', MID + step, q + (i % 2 ? 5 : -5), false).book))
  })
  return book
}
