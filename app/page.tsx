import { Fragment } from 'react'
import { Inter, Space_Grotesk } from 'next/font/google'
import OrderBook from '@/components/home/OrderBook'
import CopyEmail from '@/components/home/CopyEmail'
import Motion from '@/components/home/Motion'
import LiveCounter from '@/components/home/LiveCounter'
import { SOCIAL_LINKS } from '@/lib/constants'
import './home.css'

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-home-sans',
  display: 'swap',
})
const grotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-home-disp',
  display: 'swap',
})

const GITHUB = 'https://github.com/jai-bhardwaj'
const EMAIL = SOCIAL_LINKS.email

const CLAIM: { t: string; hl?: boolean }[] = [
  { t: 'I' },
  { t: 'build' },
  { t: 'fast' },
  { t: 'systems,' },
  { t: 'and' },
  { t: 'prove it', hl: true },
  { t: 'with' },
  { t: 'numbers.' },
]

function Arrow() {
  return <span className="ar">→</span>
}

export default function Home() {
  return (
    <div className={`home ${inter.variable} ${grotesk.variable}`}>
      <Motion />
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#top">
            <span className="mark">S</span>Sujal Sharma
          </a>
          <nav className="nav" aria-label="Sections">
            <a href="#work">Work</a>
            <a href="#experience">Experience</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-bg" aria-hidden="true">
            <span className="grid-lines" />
            <span className="glow g1" />
            <span className="glow g2" />
          </div>
          <div className="wrap">
            <div>
              <div className="status rise">
                <span className="dot" aria-hidden="true" />
                Open to remote roles, and to India, Singapore, Hong Kong and Europe
              </div>
              <h1>
                <span className="who rise d1">Sujal Sharma · Backend &amp; C++ engineer</span>
                <span className="claim">
                  {CLAIM.map((w, i) => (
                    <Fragment key={i}>
                      <span
                        className={`w${w.hl ? ' hl' : ''}`}
                        style={{ '--w': i } as React.CSSProperties}
                      >
                        {w.t}
                      </span>{' '}
                    </Fragment>
                  ))}
                </span>
              </h1>
              <p className="lede rise d3">
                2.5 years building data sync systems at <b>Fairground (formerly Orbital)</b>. On
                the side: a C++ order book that matches an order in about 125 ns, and Sourced, a
                document Q&amp;A app that checks every quote before it answers.
              </p>
              <div className="cta rise d4">
                <a className="btn pri" href="#contact">
                  Get in touch
                </a>
                <a className="btn" href={GITHUB}>
                  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.66 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z" />
                  </svg>
                  GitHub
                </a>
              </div>
              <p className="where rise d5">Based in Hyderabad, India</p>
            </div>

            <div className="rise d3">
              <OrderBook />
              <LiveCounter />
              <p className="cap">
                Illustration of the book. Numbers are from the repo&apos;s benchmark on a MacBook
                Air (M1).
              </p>
            </div>
          </div>
          <div className="wrap proof-wrap">
            <div className="proof" data-reveal aria-label="Results I can point to">
              <div>
                <div className="big num acc">
                  <span data-count="125">125</span>
                  <small>ns</small>
                </div>
                <div className="lab">per order, in the benchmark</div>
                <div className="src">C++ order book</div>
              </div>
              <div>
                <div className="big num wrapok">
                  <span>
                    15<small>s</small>
                  </span>{' '}
                  <span>
                    → 1.2<small>s</small>
                  </span>
                </div>
                <div className="lab">analytics page load</div>
                <div className="src">Mudraksh &amp; McShaw</div>
              </div>
              <div>
                <div className="big num">
                  <span data-count="50">50</span>
                  <small>%</small>
                </div>
                <div className="lab">faster builds on key pages</div>
                <div className="src">Fairground</div>
              </div>
              <div>
                <div className="big num">
                  <span data-count="653">653</span>
                </div>
                <div className="lab">automated tests</div>
                <div className="src">Sourced</div>
              </div>
            </div>
          </div>
        </section>

        <section className="band" id="work">
          <div className="wrap">
            <div className="shead" data-reveal>
              <div>
                <div className="eyebrow">01 · Work</div>
                <h2>Selected work</h2>
              </div>
              <p>
                Things I built and measured myself. Every number here comes from the project&apos;s
                own repo.
              </p>
            </div>

            <div className="grid">
              <article className="card wide" data-reveal>
                <div className="stackcol">
                  <div>
                    <div className="kind">C++23 · systems</div>
                    <h3>Order book &amp; matching engine</h3>
                  </div>
                  <p className="d">
                    A limit order book I wrote by hand, standard library only. Best price first,
                    then first in, first out at each price. Partial fills, trades at the resting
                    order&apos;s price, cancel by order id, and prices in integer ticks so nothing
                    rounds.
                  </p>
                  <div className="figs">
                    <div>
                      <div className="big num acc">
                        <span data-count="125">125</span>
                        <small>ns</small>
                      </div>
                      <div className="lab">per order at 1M</div>
                    </div>
                    <div>
                      <div className="big num">
                        <span data-count="122">122</span>
                        <small>ns</small>
                      </div>
                      <div className="lab">per order at 10M</div>
                    </div>
                    <div>
                      <div className="big num">
                        <span data-count="8">8</span>
                      </div>
                      <div className="lab">tests</div>
                    </div>
                  </div>
                  <div className="links">
                    <a href={`${GITHUB}/matching-engine`}>
                      Source on GitHub <Arrow />
                    </a>
                  </div>
                </div>
                <div className="how">
                  <ol>
                    <li>Each side is an ordered map of price levels.</li>
                    <li>Each level is a first-in, first-out queue of orders.</li>
                    <li>A hash map from order id to its place makes cancel quick.</li>
                    <li>Matching walks the other side from the best price while prices cross.</li>
                  </ol>
                </div>
              </article>

              <article className="card" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
                <div>
                  <div className="kind">TypeScript · RAG</div>
                  <h3>Sourced</h3>
                </div>
                <p className="d">
                  Ask questions about your own documents. Every answer cites the exact passage, and
                  the server checks each quote word for word before it shows anything. No verified
                  quote, no answer.
                </p>
                <div className="figs">
                  <div>
                    <div className="big num">BM25</div>
                    <div className="lab">plus vector search</div>
                  </div>
                  <div>
                    <div className="big acc">Verified</div>
                    <div className="lab">quotes only</div>
                  </div>
                  <div>
                    <div className="big num">
                      <span data-count="653">653</span>
                    </div>
                    <div className="lab">tests</div>
                  </div>
                </div>
                <div className="tags">
                  <span>Next.js</span>
                  <span>Express</span>
                  <span>SQLite FTS5</span>
                  <span>Claude API</span>
                </div>
                <div className="links">
                  <a href="https://sourced-rag.vercel.app">
                    Try the live demo <Arrow />
                  </a>
                  <a href={`${GITHUB}/sourced`}>
                    Source <Arrow />
                  </a>
                </div>
              </article>

              <article className="card" data-reveal style={{ '--i': 2 } as React.CSSProperties}>
                <div>
                  <div className="kind">Swift · macOS</div>
                  <h3>K8Secret</h3>
                </div>
                <p className="d">
                  A native macOS app for Kubernetes: secrets decoded in place, bulk .env import,
                  live pod logs and port-forwarding, across many clusters. Values stay masked by
                  default.
                </p>
                <div className="figs">
                  <div>
                    <div className="big">Native</div>
                    <div className="lab">SwiftUI app</div>
                  </div>
                  <div>
                    <div className="big">MIT</div>
                    <div className="lab">open source</div>
                  </div>
                  <div>
                    <div className="big">brew</div>
                    <div className="lab">install</div>
                  </div>
                </div>
                <div className="tags">
                  <span>Swift</span>
                  <span>SwiftUI</span>
                  <span>Kubernetes API</span>
                </div>
                <div className="links">
                  <a href="/k8secret">
                    Project page <Arrow />
                  </a>
                  <a href={`${GITHUB}/k8secret`}>
                    Source <Arrow />
                  </a>
                </div>
              </article>
            </div>

            <div className="more" data-reveal>
              <h3>Also built</h3>
              <a href={`${GITHUB}/driftscan`}>
                <b>driftscan</b>
                <span>Finds rows that differ between ClickHouse and Postgres without comparing every row.</span>
                <i>Python →</i>
              </a>
              <a href={`${GITHUB}/evalgate`}>
                <b>evalgate</b>
                <span>Compares prompt versions and won&apos;t name a winner the data can&apos;t back.</span>
                <i>Python →</i>
              </a>
              <a href={`${GITHUB}/restore-proof`}>
                <b>restore-proof</b>
                <span>Proves Postgres backups work by restoring and querying each one.</span>
                <i>Postgres →</i>
              </a>
            </div>
          </div>
        </section>

        <section className="band" id="experience">
          <div className="wrap">
            <div className="shead" data-reveal>
              <div>
                <div className="eyebrow">02 · Experience</div>
                <h2>Experience</h2>
              </div>
            </div>
            <div className="xp" data-reveal>
              <div>
                <b>Fairground</b>formerly Orbital · Hyderabad
                <br />
                <span className="num">Jun 2024 – now</span>
              </div>
              <div>
                <h3>Software Engineer</h3>
                <ul>
                  <li>
                    Built the sync system that brings records from Salesforce, HubSpot, Attio, CSVs
                    and Snowflake into Postgres, on BullMQ jobs running on Kubernetes.
                  </li>
                  <li>
                    Added OAuth for HubSpot, Attio and Salesforce, with webhooks for the first two
                    and a 5-minute sync for Salesforce. Writes are idempotent, and failed jobs
                    replay from a dead-letter queue.
                  </li>
                  <li>
                    Shipped the Inbound Page end to end on Next.js, tRPC and MobX, and cut build
                    times by 50% on key pages.
                  </li>
                </ul>
              </div>
              <div>
                <b>Mudraksh &amp; McShaw Tech</b>Noida
                <br />
                <span className="num">Sep 2023 – May 2024</span>
              </div>
              <div>
                <h3>Software Development Engineer</h3>
                <ul>
                  <li>
                    Took an analytics page from 15 s to 1.2 s by moving MongoDB queries to pandas
                    pipelines.
                  </li>
                  <li>
                    Built the React frontend for tradesage.in and set up CI/CD with Jenkins, Docker
                    and Nginx; deploys got 40% faster.
                  </li>
                </ul>
              </div>
              <div>
                <b>AKTU</b>Uttar Pradesh
                <br />
                <span className="num">2020 – 2024</span>
              </div>
              <div>
                <h3>B.Tech, Computer Science</h3>
              </div>
            </div>
            <div className="stack" data-reveal aria-label="Languages and tools">
              {[
                'C++',
                'TypeScript',
                'Python',
                'Swift',
                'Node.js',
                'Next.js',
                'PostgreSQL',
                'Redis',
                'Kubernetes',
                'Docker',
              ].map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </div>
        </section>
      </main>

      <section className="contact" id="contact">
        <div className="contact-bg" aria-hidden="true" />
        <div className="wrap" data-reveal>
          <div>
            <h2>Hiring for backend or C++ work?</h2>
            <p>Email is the quickest way to reach me.</p>
          </div>
          <div>
            <div className="mail">
              <code>{EMAIL}</code>
              <CopyEmail email={EMAIL} />
            </div>
            <div className="side">
              <a className="btn ghost" href={`mailto:${EMAIL}`}>
                Email
              </a>
              <a className="btn ghost" href={GITHUB}>
                GitHub
              </a>
              <a className="btn ghost" href={SOCIAL_LINKS.linkedin}>
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="foot">
        <div className="wrap">
          <span>© 2026 Sujal Sharma</span>
          <span>Hyderabad, India</span>
        </div>
      </footer>
    </div>
  )
}
