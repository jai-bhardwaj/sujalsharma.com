import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Link } from '@astryxdesign/core/Link'
import { ArchiveRestore, ArrowRight, ArrowUpRight, Gamepad2, ChartLine, Check, Copy as CopyIcon, Database, Gauge, Globe, Inbox, Mail, MapPin, Briefcase, Server, type LucideIcon } from 'lucide-react'
import { Cpp, GitHub, Line, LinkedIn, PLACES, Swift, Tools, TypeScript } from './icons'
import { Ticket, useOrderBook } from './OrderBook'
import { QuoteCheck, SECRETS, SecretList } from './demos'
import { STOPS, goTo, useRide } from './Ride'
import { Drive } from './Drive'
import { Loader } from './Loader'
import { whistle } from './sound'

const GITHUB = 'https://github.com/jai-bhardwaj'
const LINKEDIN = 'https://www.linkedin.com/in/sharmasujal/'
const EMAIL = '0987sujals@gmail.com'

type Pairs = readonly (readonly [string, string])[]

const Figures = ({ items }: { items: Pairs }) => (
  <dl className="figures">{items.map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
)
const Points = ({ items }: { items: readonly (readonly [LucideIcon | null, string, ReactNode])[] }) => (
  <dl className="points">{items.map(([icon, k, v]) => <div key={k}><dt>{icon && <Line of={icon} />}{k}</dt><dd>{v}</dd></div>)}</dl>
)

function Copy({ done }: { done: () => void }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = () => navigator.clipboard.writeText(EMAIL).then(() => { setState('copied'); done() }, () => setState('failed'))
  return <Button variant="primary" size="lg" label={{ idle: 'Copy email', copied: 'Copied', failed: 'Select the address to copy it' }[state]} icon={<Line of={state === 'copied' ? Check : CopyIcon} />} onClick={copy} />
}

export default function App() {
  const { canvas, world, line, failed, ready, near, stop, beat } = useRide()
  const m = useOrderBook()
  const [open, setOpen] = useState<readonly boolean[]>(SECRETS.map(() => false))
  const toggle = useCallback((i: number) => setOpen((o) => o.map((v, k) => (k === i ? !v : v))), [])
  const onCheck = useCallback((ok: boolean) => world?.quote(ok), [world])
  useEffect(() => world?.book(m.book), [world, m.book])
  useEffect(() => world?.lanterns(open), [world, open])
  useEffect(() => { if (m.filled > 0) world?.celebrate(4) }, [world, m.filled])

  const [loader, setLoader] = useState(true)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setLoader(false), 900)
    return () => clearTimeout(t)
  }, [ready])

  const [driving, setDriving] = useState(false)
  const [passing, setPassing] = useState(0)
  const leave = (i: number) => {
    setDriving(false)
    goTo(i, 0, true)
  }
  // The button holds its place while the scene loads, so nothing jumps when it is ready.
  const canDrive = !failed && (world === null || !matchMedia('(prefers-reduced-motion: reduce)').matches)

  // The scene makes room: when the text is tall, the train moves up to stay clear of it.
  useEffect(() => {
    const fit = () => {
      if (driving) return
      const top = document.querySelector('.beat[data-on] .when')?.getBoundingClientRect().top
      if (top !== undefined) world?.clear(top / innerHeight)
    }
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [world, stop, beat, m.note, driving])

  const jump = (i: number) => (e: MouseEvent) => {
    e.preventDefault()
    if (driving) leave(i)
    else goTo(i)
  }
  const pick = (e: MouseEvent) => {
    if (!world) return
    const [x, y] = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]
    const i = near === 6 ? world.pick(x, y) : -1
    if (i >= 0) toggle(i)
    else if (world.onTrain(x, y)) {
      const hush = whistle()
      world.whistle(true)
      setTimeout(() => { hush(); world.whistle(false) }, 1100)
    }
  }

  const section = (i: number, icon: ReactNode, when: string, beats: readonly ReactNode[]) => (
    <section id={STOPS[i].id} style={{ height: `${100 + STOPS[i].beats * 55}svh` }} aria-labelledby={`${STOPS[i].id}-title`}>
      <div className="stage">
        <header className={failed && stop === i ? 'name' : 'name hidden'}>
          {i === 0 ? <h1 id="start-title">Sujal Sharma</h1> : <h2 id={`${STOPS[i].id}-title`}>{STOPS[i].label}</h2>}
        </header>
        {beats.map((b, k) => (
          <div key={k} className="beat" data-on={!driving && stop === i && beat === k ? '' : undefined} onFocus={() => (stop !== i || beat !== k) && goTo(i, k)}>
            <div className="top">
              <p className="when">{icon}{when}</p>
              {canDrive && i > 0 && i < STOPS.length - 1 && <>
                <span className="wide"><Button size="lg" label="Drive from here" icon={<Line of={Gamepad2} />} isDisabled={!ready} onClick={() => setDriving(true)} /></span>
                <span className="slim"><Button size="lg" label="Drive from here" isIconOnly icon={<Line of={Gamepad2} />} isDisabled={!ready} onClick={() => setDriving(true)} /></span>
              </>}
            </div>
            {b}
          </div>
        ))}
      </div>
    </section>
  )

  return (
    <>
      <canvas ref={canvas} className="world" onClick={pick} role="img" aria-label="A steam train travelling from Darjeeling’s tea gardens past Ghaziabad’s clock tower, Noida’s glass offices, Charminar in Hyderabad, Manhattan at night across the harbour, a snowy mountain village and a Japanese temple garden by night, to San Francisco Bay at sunrise" />

      {loader && <Loader done={ready} />}

      <nav className="line" aria-label="Stops" ref={line}>
        <ol>
          {STOPS.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} onClick={jump(i)} aria-current={i === (driving ? passing : near) ? 'step' : undefined}><span><Line of={PLACES[i]} />{s.label}</span></a></li>
          ))}
        </ol>
        <i className="train" aria-hidden="true" />
      </nav>

      {driving && world && <Drive world={world} line={line} leave={leave} pass={setPassing} />}
      <main inert={driving}>
        {section(0, <Line of={Server} />, 'Backend, full-stack and AI engineer', [
          <>
            <p className="say">I build backends and AI apps in TypeScript and Node.js. This is the ride so far: three cities, three side projects.</p>
            <div className="row contact">
              <Button variant="primary" size="lg" label="Start the ride" endContent={<Line of={ArrowRight} />} onClick={() => goTo(1)} />
              {canDrive && <Button size="lg" label="Drive the train" icon={<Line of={Gamepad2} />} isDisabled={!ready} onClick={() => setDriving(true)} />}
              <Button size="lg" label="Hiring? Say hello" icon={<Line of={Mail} />} onClick={() => goTo(7, 1)} />
            </div>
          </>,
        ])}

        {section(1, <Line of={PLACES[1]} />, '2020 to 2024', [
          <>
            <p className="say">Four years of computer science, and a first job before the last one was over.</p>
            <p className="aside">B.Tech, Dr. A. P. J. Abdul Kalam Technical University</p>
          </>,
        ])}

        {section(2, <Line of={Briefcase} />, 'Mudraksh & McShaw, 2023 to 2024', [
          <>
            <p className="say">I joined as an intern and became a full-time engineer.</p>
            <Figures items={[['15 s to 1.2 s', 'analytics page load'], ['40%', 'less time to deploy']]} />
          </>,
          <Points items={[
            [Gauge, 'Faster analytics', 'Replaced slow MongoDB queries with pandas pipelines.'],
            [ChartLine, 'Better backtests', 'A clustering and ML engine for portfolio allocation made them 20% more efficient.'],
            [Globe, 'tradesage.in', 'Built its frontend in React.'],
          ]} />,
        ])}

        {section(3, <Line of={Briefcase} />, 'Fairground (formerly Orbital), 2024\u00a0to\u00a0now', [
          <p className="say">I scaled the system that keeps customers’ CRM data in sync, from five sources into Postgres.</p>,
          <Points items={[
            [ArchiveRestore, 'No lost records', 'Failed BullMQ jobs wait in a dead-letter queue and can be replayed. Retries never add duplicates.'],
            [Inbox, 'Inbound Page', 'Shipped end to end in Next.js, tRPC and MobX, with OAuth for HubSpot, Attio and Salesforce.'],
            [Database, 'Vendor data', 'Built the monthly pipeline, then moved it from AWS Glue to Databricks.'],
          ]} />,
        ])}

        {section(4, <Cpp />, 'A matching engine in C++23', [
          <>
            <p className="note" aria-live="polite">{m.note}</p>
            <Ticket m={m} />
          </>,
          <>
            <p className="say">The real engine is written from scratch, with only the standard library.</p>
            <Figures items={[['122 ns', 'per order'], ['8.17M', 'orders a second']]} />
            <div className="row">
              <Button size="lg" label="Source on GitHub" icon={<GitHub />} href={`${GITHUB}/matching-engine`} />
              <p className="aside">10M orders on a MacBook Air M1, -O2</p>
            </div>
          </>,
        ])}

        {section(5, <TypeScript />, 'Answers from your own documents, in\u00a0TypeScript', [
          <QuoteCheck onCheck={onCheck} />,
          <>
            <p className="say">If the quote isn’t in the file, word for word, you don’t get the answer.</p>
            <Figures items={[['653', 'automated tests'], ['35', 'questions in the eval']]} />
            <div className="row">
              <Button variant="primary" size="lg" label="Open the live app" endContent={<Line of={ArrowUpRight} />} href="https://sourced-rag.vercel.app" />
              <Button size="lg" label="Source on GitHub" icon={<GitHub />} href={`${GITHUB}/sourced`} />
            </div>
          </>,
        ])}

        {section(6, <Swift />, 'A native macOS app for Kubernetes, in\u00a0Swift', [
          <>
            <p className="note">Kubernetes secrets stay masked until you ask. Reveal one to light its lantern.</p>
            <SecretList open={open} toggle={toggle} />
          </>,
          <>
            <p className="say">Pod logs, shells, port-forwards and secrets, with a window for each cluster.</p>
            <Figures items={[['23k+', 'lines of Swift'], ['v0.7.5', 'on Homebrew']]} />
            <div className="row">
              <Button size="lg" label="Source on GitHub" icon={<GitHub />} href={`${GITHUB}/k8secret`} />
              <p className="aside">Open source, formerly K8Secret</p>
            </div>
          </>,
        ])}

        {section(7, <Line of={MapPin} />, 'Hyderabad, open to remote or relocation', [
          <>
            <Points items={[
              [null, 'Backend', <Tools names={['TypeScript', 'Node.js', 'tRPC', 'Express', 'BullMQ', 'Redis', 'OAuth 2.0', 'Python', 'C++']} />],
              [null, 'Frontend', <Tools names={['React', 'Next.js', 'MobX', 'Tailwind CSS']} />],
              [null, 'Data and infrastructure', <Tools names={['PostgreSQL', 'ClickHouse', 'Snowflake', 'Databricks', 'Docker', 'Kubernetes', 'AWS', 'Azure', 'Google Cloud']} />],
            ]} />
            <p className="aside">Smaller tools: {(['driftscan', 'evalgate', 'restore-proof'] as const).map((n, i) => (
              <span key={n}>{i > 0 && ', '}<Link href={`${GITHUB}/${n}`} hasUnderline>{n}</Link></span>
            ))}</p>
          </>,
          <>
            <p className="say">Hiring for backend, full-stack or AI?<br /><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
            <div className="row contact">
              <Copy done={() => world?.celebrate(7)} />
              <Button size="lg" label="LinkedIn" icon={<LinkedIn />} href={LINKEDIN} />
              <Button size="lg" label="GitHub" icon={<GitHub />} href={GITHUB} />
            </div>
            <p className="credit">Engine recording by <Link href="https://soundbible.com/2164-Steam-Train.html">Daniel Simion</Link>, whistle by <Link href="https://freesound.org/people/eliasheuninck/sounds/170464/">eliasheuninck</Link> and steam by Janis Lukss, all edited, <Link href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</Link></p>
          </>,
        ])}
      </main>
    </>
  )
}
