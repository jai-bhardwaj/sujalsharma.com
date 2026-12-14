export const PERSON = {
  firstName: 'Sujal',
  lastName: 'Sharma',
  full: 'Sujal Sharma',
  handle: 'sujal',
  role: 'software engineer',
  level: 'SWE:L2',
  years: 2.5,
  company: 'Fairground (formerly Orbital)',
  companyBlurb: 'AI sales intel for SMBs',
  companyUrl: 'https://withorbital.com',
  orbitalStartDate: '2024-06-01T00:00:00Z',
  orbitalBlurb:
    "At work I build the sync system: it pulls prospect records from Salesforce, HubSpot, Attio, CSV uploads and Snowflake into Postgres, with OAuth, webhooks, idempotent writes and a replayable dead-letter queue, on BullMQ jobs running on Kubernetes. Before this, at Mudraksh & McShaw, I took an analytics page from 15 s to 1.2 s.",
  location: 'Hyderabad, India',
  workMode: 'onsite',
  availability: 'open to opportunities',
  focus: 'low-latency C++ · backend data systems · RAG',
  stack: [
    'C++20',
    'TypeScript',
    'React',
    'Next.js',
    'Python',
    'PostgreSQL',
    'Linux',
  ],
  education: {
    degree: 'B.Tech · Computer Science',
    school: 'Dr. A.P.J. Abdul Kalam Technical University',
    schoolShort: 'AKTU',
    years: '2020–2024',
  },
} as const

export const SOCIAL_LINKS = {
  github: 'https://github.com/jai-bhardwaj',
  githubHandle: 'jai-bhardwaj',
  email: '0987sujals@gmail.com',
  linkedin: 'https://www.linkedin.com/in/sharmasujal/',
  linkedinHandle: 'sharmasujal',
} as const

export interface Project {
  id: string
  ticker: string
  title: string
  lang: string
  status: 'OSS' | 'WIP' | 'PRIVATE' | 'ARCHIVED'
  lastCommit: string
  description: string
  longDescription: string
  featured: boolean
  technologies: string[]
  repos?: Array<{ label: string; url: string }>
  demo?: string
  metrics?: { label: string; target: string; note?: string }[]
}

export const PROJECTS: Project[] = [
  {
    id: 'order-book',
    ticker: 'LOB',
    title: 'Order Book & Matching Engine',
    lang: 'C++23',
    status: 'OSS',
    lastCommit: 'dec 2026',
    featured: true,
    description: 'Limit order book and matching engine in C++23, price-time priority, measured',
    longDescription:
      "A limit order book and matching engine I wrote myself in C++23: one file, standard library only. Price-time priority (best price first, then first in, first out at each price), partial fills, trades at the resting order's price, cancel by order id, and prices in integer ticks so there is no floating-point rounding. Each side is an ordered map of price levels, each level a FIFO list, with a hash map from order id to its place for cancel. 8 tests cover fills, FIFO priority, multi-level walks and cancels. On a MacBook Air (M1) at -O2 it matches 1M orders in about 125 ms (about 8M orders a second), and stays between 122 and 161 ns per order from 1M to 100M orders.",
    technologies: ['C++23', 'STL', 'Price-time priority', 'Benchmarks', 'MIT'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/matching-engine' }],
  },
  {
    id: 'sourced',
    ticker: 'SRCD',
    title: 'Sourced',
    lang: 'TypeScript',
    status: 'OSS',
    lastCommit: 'dec 2026',
    featured: true,
    description: 'Ask questions about your own documents; every answer cites the exact passage',
    longDescription:
      "Upload PDF, Word, Excel, PowerPoint or CSV files and ask questions in plain English. Every answer cites the exact passage it came from. Retrieval is written from scratch, with no LangChain and no vector-database service: BM25 keyword search in SQLite FTS5 plus optional Voyage embeddings, merged by reciprocal rank fusion. Claude has to quote its sources, and the server checks each quote word for word against the passage. An answer with no verified quote is never shown; the closest passages are shown instead. A new version of a file deletes the old text in the same transaction, every query is scoped to the signed-in user, and text in a document that tries to give the AI orders is flagged and treated as plain content. 653 tests.",
    technologies: ['TypeScript', 'Next.js 16', 'Tailwind 4', 'Express 5', 'SQLite FTS5', 'Claude API', 'Voyage AI'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/virallens-takehome' }],
    demo: 'https://virallens-takehome.vercel.app',
  },
  {
    id: 'restore-proof',
    ticker: 'RSTR',
    title: 'restore-proof',
    lang: 'PostgreSQL · Bash',
    status: 'OSS',
    lastCommit: 'oct 2026',
    featured: true,
    description: 'A backup you have not restored is not a backup, it is a claim',
    longDescription:
      "Backup tooling reports the claim as the fact: the dump exited zero, the file is on disk, the dashboard is green. None of that establishes the data can come back. This runs Postgres with streaming replication and WAL archiving, then continuously tries to disprove its own backups by restoring each one into a throwaway instance and querying it. Three states and no fourth \u2014 VERIFIED, UNVERIFIED, FAILED \u2014 and the backup script writes UNVERIFIED on success, because exiting zero is not evidence. It caught its own failure mode while being built: a permissions mistake meant the restored container ran initdb and came up as a pristine empty cluster, perfectly healthy and completely empty. Only the query step noticed.",
    technologies: ['PostgreSQL', 'Replication', 'PITR', 'Ansible', 'Prometheus', 'Docker'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/restore-proof' }],
  },
  {
    id: 'driftscan',
    ticker: 'DRIFT',
    title: 'driftscan',
    lang: 'Python',
    status: 'OSS',
    lastCommit: 'oct 2026',
    featured: true,
    description: 'A sync that reports success has not told you the two stores agree',
    longDescription:
      "The sync failure that matters is not the one that pages you, it is the one where the job completes, logs a row count and is quietly wrong. Checking properly means comparing every row on both sides every time, so nobody runs it. driftscan buckets the key space and compares a row count plus an order-independent XOR of row hashes per bucket \u2014 one grouped query per side whatever the table size \u2014 then opens only the buckets that disagree: finding six bad rows in fifty thousand reads 1,195 of them. It normalises decimal scale, timestamp precision and bool/int before hashing, because a detector that reports every type round-trip as drift stops being read after the third false alarm; each normalisation is lossy on purpose, so each is named in the report. And it has three verdicts rather than two, because \u201cI found nothing\u201d and \u201cI stopped looking\u201d call for opposite responses.",
    technologies: ['Python', 'BLAKE2b', 'ClickHouse', 'PostgreSQL', 'Zero deps'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/driftscan' }],
  },
  {
    id: 'evalgate',
    ticker: 'EVAL',
    title: 'evalgate',
    lang: 'Python',
    status: 'OSS',
    lastCommit: 'oct 2026',
    featured: true,
    description: 'An eval harness that refuses to report a difference it cannot defend',
    longDescription:
      "Most eval tooling reports that prompt A scored 73% and prompt B scored 76%, and leaves you to draw the obvious conclusion. On sixty cases at a non-zero temperature that conclusion is usually wrong. evalgate repeats every case, pairs the comparison so case difficulty cancels, and separates \u201cno difference\u201d from \u201cnot measured\u201d \u2014 withholding a winner when the bootstrap interval spans zero and saying how many cases would have been needed. Detecting a +3-point improvement on a 73% baseline takes roughly 3,300 cases per variant; most published comparisons use 50\u2013100.",
    technologies: ['Python', 'Wilson intervals', 'Paired bootstrap', 'Zero deps'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/evalgate' }],
  },
  {
    id: 'spsc-queue',
    ticker: 'SPSC',
    title: 'spsc-queue',
    lang: 'C++20',
    status: 'OSS',
    lastCommit: 'oct 2026',
    featured: false,
    description: 'Wait-free SPSC ring buffer, with a benchmark that polices itself',
    longDescription:
      "Single-producer/single-consumer queue: power-of-two capacity so the wrap is a mask rather than a division, cache-line padded indices so the producer's store does not invalidate the consumer's line, and each side caching the other's cursor so the steady state touches no shared line at all. Release/acquire ordering is verified by a 500,000-item two-thread soak under ThreadSanitizer. The first version of its README claimed a 4.3\u00d7 speedup over a mutex; that turned out to be a measurement artifact, and the benchmark now reports per-run spread and withholds every derived ratio when the machine is too busy for the number to mean anything.",
    technologies: ['C++20', 'ThreadSanitizer', 'CMake', 'Atomics'],
    repos: [{ label: 'github', url: 'https://github.com/jai-bhardwaj/spsc-queue' }],
  },
  {
    id: 'k8secret',
    ticker: 'K8S-1',
    title: 'K8Secret',
    lang: 'Swift',
    status: 'OSS',
    lastCommit: '1d ago',
    featured: false,
    description: 'Native macOS app for managing Kubernetes — secrets, deployments, pods, logs, port-forwards',
    longDescription:
      "A native macOS app that talks directly to the Kubernetes API. Decodes Opaque secrets in-place, edits with bulk .env import, scales deployments, streams pod logs with severity filters, and handles port-forwarding with retry. Multi-cluster, multi-window, keyboard-driven. MIT.",
    technologies: ['Swift', 'SwiftUI', 'macOS', 'Kubernetes API', 'kubectl'],
    repos: [
      { label: 'source', url: 'https://github.com/jai-bhardwaj/k8secret' },
    ],
    metrics: [
      { label: 'platform',    target: 'macOS native', note: 'menu bar + windows' },
      { label: 'license',     target: 'MIT',           note: 'OSS' },
      { label: 'multi-cluster', target: '✓',           note: 'context-aware' },
    ],
  },
]
