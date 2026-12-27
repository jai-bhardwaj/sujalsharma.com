import type { LucideIcon } from 'lucide-react'
import { ChartColumn, Cloud, FileSearch, Flag, GraduationCap, Building2, KeyRound, Landmark, Layers, ShipWheel, TrainFront } from 'lucide-react'
import {
  siClickhouse, siCplusplus, siDatabricks, siDocker, siExpress, siGithub, siGooglecloud, siKubernetes, siMobx, siNextdotjs,
  siNodedotjs, siPostgresql, siPython, siReact, siRedis, siSnowflake, siSwift, siTailwindcss, siTrpc, siTypescript,
} from 'simple-icons'

// Line icons (Lucide) for actions and places, one-colour brand marks (Simple Icons) for tools.

const Mark = ({ path }: { path: string }) => <svg className="icon mark" viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="currentColor" /></svg>
export const Line = ({ of: Of }: { of: LucideIcon }) => <Of className="icon" size={20} strokeWidth={2} aria-hidden="true" />

export const GitHub = () => <Mark path={siGithub.path} />
export const LinkedIn = () => (
  <Mark path="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
)
export const Cpp = () => <Mark path={siCplusplus.path} />
export const TypeScript = () => <Mark path={siTypescript.path} />
export const Swift = () => <Mark path={siSwift.path} />

// In the order of the stops
export const PLACES: readonly LucideIcon[] = [TrainFront, GraduationCap, Building2, Landmark, ChartColumn, FileSearch, ShipWheel, Flag]

const TOOLS: Record<string, string> = {
  TypeScript: siTypescript.path, 'Node.js': siNodedotjs.path, tRPC: siTrpc.path, Express: siExpress.path, Redis: siRedis.path, Python: siPython.path, 'C++': siCplusplus.path,
  React: siReact.path, 'Next.js': siNextdotjs.path, MobX: siMobx.path, 'Tailwind CSS': siTailwindcss.path,
  PostgreSQL: siPostgresql.path, ClickHouse: siClickhouse.path, Snowflake: siSnowflake.path, Databricks: siDatabricks.path, Docker: siDocker.path, Kubernetes: siKubernetes.path, 'Google Cloud': siGooglecloud.path,
}
export function Tools({ names }: { names: readonly string[] }) {
  return (
    <ul className="tools">
      {names.map((n) => <li key={n}>{TOOLS[n] ? <Mark path={TOOLS[n]} /> : <Line of={n === 'BullMQ' ? Layers : n === 'OAuth 2.0' ? KeyRound : Cloud} />}{n}</li>)}
    </ul>
  )
}
