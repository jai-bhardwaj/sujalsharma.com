import Fig from '../Fig'
import { PROJECTS } from '@/lib/constants'

const BOOK = PROJECTS.find((p) => p.id === 'order-book') ?? PROJECTS[0]

export default function OrderBookFig() {
  return (
    <section style={{ marginBottom: 'var(--s-section)' }}>
      <Fig
        number="01"
        title="Order Book & Matching Engine"
        caption="C++23 · written by hand · price-time priority · MIT"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-x-10 gap-y-8 items-start">
          {/* Architecture diagram */}
          <div
            style={{
              background: 'var(--paper)',
              padding: 'var(--s-card)',
              border: '1px solid var(--rule)',
            }}
            aria-label="Order book diagram"
          >
            <div className="diagram-scroll">
              <div className="diagram-scroll-inner">
                <ArchitectureDiagram />
              </div>
            </div>

            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 mt-6 pt-6"
              style={{ borderTop: '1px solid var(--rule)' }}
            >
              <Spec label="ns / order · 1M" value="125" />
              <Spec label="orders / sec" value="~8M" />
              <Spec label="tests" value="8" />
            </div>
          </div>

          {/* Description + links */}
          <div style={{ maxWidth: '38ch' }}>
            <p
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--t-base)',
                lineHeight: 1.6,
                color: 'var(--ink)',
                marginBottom: 'var(--s-6)',
              }}
            >
              {BOOK.longDescription}
            </p>

            <ul
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--t-xs)',
                color: 'var(--graphite)',
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--s-3)',
              }}
            >
              {BOOK.repos?.map((r) => (
                <li key={r.url}>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ink"
                    style={{ color: 'var(--ink)' }}
                  >
                    → source on {r.label}
                  </a>
                </li>
              ))}
            </ul>

            <div
              style={{
                marginTop: 'var(--s-6)',
                paddingTop: 'var(--s-4)',
                borderTop: '1px solid var(--rule)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--t-xs)',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--graphite)',
                lineHeight: 1.7,
              }}
            >
              {BOOK.technologies.join(' · ')}
            </div>
          </div>
        </div>
      </Fig>
    </section>
  )
}

function ArchitectureDiagram() {
  return (
    <svg
      viewBox="0 0 600 220"
      className="w-full h-auto"
      style={{ maxHeight: 220, minHeight: 140 }}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Orders flow into the price-time matcher, which outputs trades"
    >
      <Node x={20} y={70} label="ORDERS" sub="buy · sell" />
      <Node x={220} y={70} label="MATCHER" sub="price-time" highlight />
      <Node x={420} y={70} label="TRADES" sub="fills · rests" />

      <Line x1={180} y1={100} x2={220} y2={100} />
      <Line x1={380} y1={100} x2={420} y2={100} />

      {/* Flowing data pulse: travels orders → trades */}
      <g
        className="flow-dot"
        style={
          {
            '--flow-distance': '240px',
            '--flow-dur': '3.8s',
          } as React.CSSProperties
        }
      >
        <circle cx={180} cy={100} r={4.5} fill="oklch(0.58 0.20 32)" />
        <circle cx={180} cy={100} r={9} fill="oklch(0.58 0.20 32)" opacity={0.25} />
      </g>

      <Line x1={300} y1={130} x2={300} y2={185} dashed />
      <text
        x={314}
        y={188}
        fontFamily="var(--font-mono)"
        fontSize="14"
        letterSpacing="0.1em"
        fill="oklch(0.62 0.014 85)"
      >
        ↳ cancel by order id
      </text>
    </svg>
  )
}

function Node({
  x,
  y,
  label,
  sub,
  highlight,
}: {
  x: number
  y: number
  label: string
  sub: string
  highlight?: boolean
}) {
  const w = 160
  const h = 60
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={highlight ? 'oklch(0.30 0.022 65)' : 'transparent'}
        stroke="oklch(0.86 0.014 85)"
        strokeWidth="1.4"
      />
      <text
        x={x + w / 2}
        y={y + 26}
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="14"
        fontWeight="500"
        letterSpacing="0.14em"
        fill="oklch(0.86 0.014 85)"
      >
        {label}
      </text>
      <text
        x={x + w / 2}
        y={y + 46}
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="12"
        fill="oklch(0.62 0.014 85)"
      >
        {sub}
      </text>
    </g>
  )
}

function Line({
  x1,
  y1,
  x2,
  y2,
  dashed,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  dashed?: boolean
}) {
  return (
    <>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="oklch(0.86 0.014 85)"
        strokeWidth="1.2"
        strokeDasharray={dashed ? '3 4' : undefined}
      />
      {!dashed && (
        <polygon
          points={`${x2},${y2 - 4} ${x2 + 6},${y2} ${x2},${y2 + 4}`}
          fill="oklch(0.86 0.014 85)"
        />
      )}
    </>
  )
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div
        className="label"
        style={{ marginBottom: 4, color: 'var(--graphite)' }}
      >
        {label}
      </div>
      <div
        className="tab"
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--t-base)',
          color: 'var(--ink)',
          fontWeight: 500,
        }}
      >
        {value}
      </div>
    </div>
  )
}
