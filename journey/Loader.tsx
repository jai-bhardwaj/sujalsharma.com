// Stands in for the 3D scene until its first picture is ready. The scene is built on the page's main thread,
// so everything that moves here moves by transform and opacity on elements of its own, which keeps running meanwhile.
const BIG = [396, 446, 496] as const
const SMALL = [22, 52, 172, 202, 268, 296, 324, 542, 570] as const
const W = 620
const H = 150

const Wheel = ({ x, r }: { x: number; r: number }) => (
  <i className="load-wheel" style={{ left: `${((x - r) / W) * 100}%`, top: `${((H - 6 - 2 * r) / H) * 100}%`, width: `${((2 * r) / W) * 100}%` }}>
    <svg viewBox="-20 -20 40 40">
      <circle r="17.5" fill="none" stroke="currentColor" strokeWidth="4" />
      <path d="M0-17V17M-17 0H17M-12-12 12 12M-12 12 12-12" stroke="currentColor" strokeWidth="2" />
      <circle r="4.5" fill="currentColor" />
    </svg>
  </i>
)

export function Loader({ done }: { done: boolean }) {
  return (
    <div className="load" data-done={done ? '' : undefined} role="status">
      <span className="hidden">{done ? 'The train is ready' : 'Getting the train ready'}</span>
      <div className="load-view" aria-hidden="true">
        <i className="load-peaks" />
        <i className="load-hills" />
        <i className="load-ground" />
        <i className="load-ties" />
        <div className="load-train">
          {[0, 1, 2, 3].map((i) => <i key={i} className="load-puff" style={{ animationDelay: `${i * -0.6}s` }} />)}
          <svg viewBox={`0 0 ${W} ${H}`} className="load-body">
            {/* coach */}
            <path d="M2 48q0-10 12-10h210q12 0 12 10z" fill="#6b5a4e" />
            <path d="M4 48h230v66H4z" fill="#8c1f22" />
            <path d="M4 88h230v3H4z" fill="#d9a441" />
            {[16, 47, 78, 109, 140, 171, 202].map((x) => <rect key={x} x={x} y="56" width="21" height="24" rx="2" fill="#ffe2a8" />)}
            <path d="M12 114h214v8H12zM234 108h20v5h-20zM344 108h16v5h-16z" fill="#17141c" />
            {/* tender */}
            <path d="M256 66q10-12 22-6t24-3 22 4 16 5z" fill="#0d0b11" />
            <path d="M252 66h94v52h-94z" fill="#1d1a24" />
            <path d="M259 74h80v34h-80z" fill="none" stroke="#d9a441" strokeWidth="1.5" />
            {/* engine */}
            <path d="M354 40q0-6 6-6h54v6h-6v26h148q14 0 14 14v26h22v12H356z" fill="#1d1a24" />
            <path d="M364 46h32v22h-32z" fill="#c99b8a" />
            <path d="M548 66V46h-6v-6h28v6h-6v20zM446 66v-6q0-8 9-8t9 8v6zM500 66v-4q0-6 7-6t7 6v4z" fill="#1d1a24" />
            <path d="M428 66h3v40h-3zM476 66h3v40h-3zM526 66h3v40h-3z" fill="#b5532f" />
            <path d="M436 86h56v11h-56z" fill="#a32a24" />
            <path d="M592 104h8v18h-8z" fill="#c0302a" />
            <path d="M600 108h12v4h-12zM592 122l16 14h-22z" fill="#17141c" />
          </svg>
          {SMALL.map((x) => <Wheel key={x} x={x} r={12} />)}
          {BIG.map((x) => <Wheel key={x} x={x} r={23} />)}
          <i className="load-rod" />
        </div>
      </div>
    </div>
  )
}
