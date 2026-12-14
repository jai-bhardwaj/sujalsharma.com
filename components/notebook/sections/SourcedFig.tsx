import Fig from '../Fig'
import { PROJECTS } from '@/lib/constants'

const SRCD = PROJECTS.find((p) => p.id === 'sourced') ?? PROJECTS[0]

export default function SourcedFig() {
  return (
    <section style={{ marginBottom: 'var(--s-section)' }}>
      <Fig
        number="02"
        title="Sourced"
        caption="TypeScript · RAG from scratch · every quote checked · live demo"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-x-10 gap-y-8 items-start">
          {/* Pipeline diagram */}
          <div
            style={{
              background: 'var(--paper)',
              padding: 'var(--s-card)',
              border: '1px solid var(--rule)',
            }}
            aria-label="Sourced pipeline: upload, search, Claude, quote check"
          >
            <div className="diagram-scroll">
              <div className="diagram-scroll-inner">
                <PipelineDiagram />
              </div>
            </div>

            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 mt-6 pt-6"
              style={{ borderTop: '1px solid var(--rule)' }}
            >
              <Spec label="search" value="BM25 + vectors" sub="rank fusion" />
              <Spec label="quotes" value="checked" sub="word for word" />
              <Spec label="tests" value="653" sub="npm test" />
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
              {SRCD.longDescription}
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
              {SRCD.demo && (
                <li>
                  <a
                    href={SRCD.demo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ink"
                    style={{ color: 'var(--stamp)' }}
                  >
                    → try the live demo
                  </a>
                </li>
              )}
              {SRCD.repos?.map((r) => (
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
              {SRCD.technologies.join(' · ')}
            </div>
          </div>
        </div>
      </Fig>
    </section>
  )
}

function PipelineDiagram() {
  // Five stages in a row, with broker as terminal node
  return (
    <svg
      viewBox="0 0 600 220"
      className="w-full h-auto"
      style={{ maxHeight: 220, minHeight: 140 }}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Sourced pipeline diagram"
    >
      <Stage x={10} y={70} label="UPLOAD" sub="pdf · docx · csv" />
      <Stage x={140} y={70} label="SEARCH" sub="bm25 + vectors" />
      <Stage x={290} y={70} label="CLAUDE" sub="must quote" highlight />
      <Stage x={420} y={70} label="VERIFY" sub="every quote" terminal />

      <Arrow x1={130} y1={100} x2={140} y2={100} />
      <Arrow x1={270} y1={100} x2={290} y2={100} />
      <Arrow x1={400} y1={100} x2={420} y2={100} />

      {/* Flowing pulse: travels upload → verify. */}
      <g
        className="flow-dot"
        style={
          {
            '--flow-distance': '410px',
            '--flow-dur': '4.4s',
          } as React.CSSProperties
        }
      >
        <circle cx={130} cy={100} r={4.5} fill="oklch(0.58 0.20 32)" />
        <circle cx={130} cy={100} r={9} fill="oklch(0.58 0.20 32)" opacity={0.25} />
      </g>

      {/* Frontend branch */}
      <line
        x1={365}
        y1={130}
        x2={365}
        y2={185}
        stroke="oklch(0.86 0.014 85)"
        strokeWidth="1.2"
        strokeDasharray="3 4"
      />
      <text
        x={377}
        y={188}
        fontFamily="var(--font-mono)"
        fontSize="14"
        letterSpacing="0.1em"
        fill="oklch(0.62 0.014 85)"
      >
        ↳ no verified quote, no answer
      </text>
    </svg>
  )
}

function Stage({
  x,
  y,
  label,
  sub,
  highlight,
  terminal,
}: {
  x: number
  y: number
  label: string
  sub: string
  highlight?: boolean
  terminal?: boolean
}) {
  const w = 120
  const h = 60
  const fill = highlight
    ? 'oklch(0.30 0.022 65)'
    : terminal
      ? 'oklch(0.45 0.18 32 / 0.10)'
      : 'transparent'
  const stroke = terminal ? 'oklch(0.58 0.20 32)' : 'oklch(0.86 0.014 85)'
  const labelColor = terminal ? 'oklch(0.58 0.20 32)' : 'oklch(0.86 0.014 85)'
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={fill}
        stroke={stroke}
        strokeWidth="1.4"
      />
      <text
        x={x + w / 2}
        y={y + 26}
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="13"
        fontWeight="500"
        letterSpacing="0.12em"
        fill={labelColor}
      >
        {label}
      </text>
      <text
        x={x + w / 2}
        y={y + 46}
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="11"
        fill="oklch(0.62 0.014 85)"
      >
        {sub}
      </text>
    </g>
  )
}

function Arrow({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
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
      />
      <polygon
        points={`${x2},${y2 - 4} ${x2 + 6},${y2} ${x2},${y2 + 4}`}
        fill="oklch(0.86 0.014 85)"
      />
    </>
  )
}

function Spec({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub?: string
}) {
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
      {sub && (
        <div
          style={{
            marginTop: 2,
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--graphite)',
          }}
        >
          {sub}
        </div>
      )}
    </div>
  )
}
