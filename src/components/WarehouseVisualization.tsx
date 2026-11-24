import { useEffect, useRef, useState } from 'react'
import { Layers, Target } from 'lucide-react'
import { Badge, Card, ProgressBar, SectionHeader } from './ui'
import { formatKgNumber, formatPct, formatQuantity } from '../lib/format'

type WarehouseVisualizationProps = {
  totalQuantityMt: number
  monthlyTargetMt: number
  targetAchievementPct: number
  targetRemainingMt: number
}

const W = 10
const D = 7
const H = 8
const FILL_MAX = 6.4
const S = 18
const OX = 322
const OY = 196
const COS = Math.sqrt(3) / 2
const SIN = 0.5

type Point = [number, number]

function iso(x: number, y: number, z = 0): Point {
  return [OX + (x - y) * COS * S, OY + (x + y) * SIN * S - z * S]
}

function toPoints(points: Point[]) {
  return points.map((point) => `${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(' ')
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = mulberry32(20240517)
const SHELLS = Array.from({ length: 26 }, () => ({
  x: 0.4 + random() * (W - 0.8),
  y: 0.4 + random() * (D - 0.8),
  rx: 0.14 + random() * 0.2,
  ry: 0.08 + random() * 0.11,
  rot: random() * 180,
  shade: random(),
}))

function useTween(target: number, duration = 950) {
  const [value, setValue] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      current.current = target
      setValue(target)
      return
    }
    const from = current.current
    if (Math.abs(from - target) < 0.0005) {
      setValue(target)
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = from + (target - from) * eased
      current.current = next
      setValue(next)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return value
}

const GAUGE = { x: 616, width: 15, top: 92, bottom: 372 }

export function WarehouseVisualization({
  totalQuantityMt,
  monthlyTargetMt,
  targetAchievementPct,
  targetRemainingMt,
}: WarehouseVisualizationProps) {
  const fillTarget = Math.max(0, Math.min(1, targetAchievementPct / 100))
  const fill = useTween(fillTarget)
  const fillHeight = fill * FILL_MAX
  const overflow = targetAchievementPct > 100

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [tooltip, setTooltip] = useState<{ x: number; y: number } | null>(null)

  const handleMove = (event: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setTooltip({ x: event.clientX - rect.left, y: event.clientY - rect.top })
  }

  const gaugeFillTop = GAUGE.bottom - fill * (GAUGE.bottom - GAUGE.top)

  const columnPoints: Array<[number, number]> = [
    [0, 0],
    [W, 0],
    [0, D],
    [W, D],
    [W, D / 2],
    [W / 2, D],
  ]

  return (
    <Card className="warehouse-card">
      <SectionHeader
        title="Warehouse fill level"
        subtitle="Accumulated PKS stockpile visualised against the monthly delivery target."
        actions={
          <Badge tone={overflow ? 'green' : targetAchievementPct >= 50 ? 'green' : 'amber'}>
            <Target size={13} />
            {formatPct(targetAchievementPct)} of target
          </Badge>
        }
      />
      <div
        className="warehouse-body"
        ref={containerRef}
        onMouseLeave={() => setTooltip(null)}
      >
        <svg
          className="warehouse-svg"
          viewBox="0 0 720 440"
          role="img"
          aria-label={`Isometric warehouse showing PKS stockpile at ${formatPct(
            targetAchievementPct,
          )} of the monthly target. ${formatKgNumber(totalQuantityMt)} of ${formatKgNumber(
            monthlyTargetMt,
          )} kilograms delivered.`}
        >
          <defs>
            <linearGradient id="wh-floor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#eef3f1" />
              <stop offset="100%" stopColor="#dbe6e1" />
            </linearGradient>
            <linearGradient id="wh-wall-right" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2b4a68" />
              <stop offset="100%" stopColor="#1d3853" />
            </linearGradient>
            <linearGradient id="wh-wall-left" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#244260" />
              <stop offset="100%" stopColor="#162c45" />
            </linearGradient>
            <linearGradient id="wh-fill-top" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c5733" />
              <stop offset="100%" stopColor="#5d3f22" />
            </linearGradient>
            <linearGradient id="wh-fill-left" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4a3018" />
              <stop offset="100%" stopColor="#352011" />
            </linearGradient>
            <linearGradient id="wh-fill-right" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5e3f22" />
              <stop offset="100%" stopColor="#442b15" />
            </linearGradient>
            <linearGradient id="wh-gauge" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#178461" />
              <stop offset="70%" stopColor="#46b586" />
              <stop offset="100%" stopColor="#a7e05f" />
            </linearGradient>
            <radialGradient id="wh-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0b2a1e" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0b2a1e" stopOpacity="0" />
            </radialGradient>
          </defs>

          <ellipse
            cx={OX + 30}
            cy={OY + 150}
            rx={190}
            ry={64}
            fill="url(#wh-shadow)"
          />

          {/* Floor slab */}
          <polygon
            points={toPoints([iso(W, 0, 0), iso(W, D, 0), iso(W, D, -0.5), iso(W, 0, -0.5)])}
            fill="#c3d1cb"
          />
          <polygon
            points={toPoints([iso(0, D, 0), iso(W, D, 0), iso(W, D, -0.5), iso(0, D, -0.5)])}
            fill="#b2c2bb"
          />
          <polygon
            points={toPoints([iso(0, 0, 0), iso(W, 0, 0), iso(W, D, 0), iso(0, D, 0)])}
            fill="url(#wh-floor)"
            stroke="#cdd9d4"
            strokeWidth={1}
          />

          {/* Floor grid */}
          {Array.from({ length: W - 1 }, (_, index) => index + 1).map((x) => (
            <line
              key={`gx-${x}`}
              x1={iso(x, 0)[0]}
              y1={iso(x, 0)[1]}
              x2={iso(x, D)[0]}
              y2={iso(x, D)[1]}
              stroke="#c6d3cd"
              strokeWidth={0.75}
            />
          ))}
          {Array.from({ length: D - 1 }, (_, index) => index + 1).map((y) => (
            <line
              key={`gy-${y}`}
              x1={iso(0, y)[0]}
              y1={iso(0, y)[1]}
              x2={iso(W, y)[0]}
              y2={iso(W, y)[1]}
              stroke="#c6d3cd"
              strokeWidth={0.75}
            />
          ))}

          {/* Back walls */}
          <polygon
            points={toPoints([iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, H), iso(0, 0, H)])}
            fill="url(#wh-wall-right)"
          />
          <polygon
            points={toPoints([iso(0, 0, 0), iso(0, D, 0), iso(0, D, H), iso(0, 0, H)])}
            fill="url(#wh-wall-left)"
          />

          {/* Wall corrugation + bracing */}
          {Array.from({ length: W - 1 }, (_, index) => index + 1).map((x) => (
            <line
              key={`wr-${x}`}
              x1={iso(x, 0, 0)[0]}
              y1={iso(x, 0, 0)[1]}
              x2={iso(x, 0, H)[0]}
              y2={iso(x, 0, H)[1]}
              stroke="#3a6087"
              strokeWidth={0.8}
              opacity={0.6}
            />
          ))}
          {Array.from({ length: D - 1 }, (_, index) => index + 1).map((y) => (
            <line
              key={`wl-${y}`}
              x1={iso(0, y, 0)[0]}
              y1={iso(0, y, 0)[1]}
              x2={iso(0, y, H)[0]}
              y2={iso(0, y, H)[1]}
              stroke="#2c5075"
              strokeWidth={0.8}
              opacity={0.6}
            />
          ))}
          <line
            x1={iso(0, 0, 0)[0]}
            y1={iso(0, 0, 0)[1]}
            x2={iso(W, 0, H)[0]}
            y2={iso(W, 0, H)[1]}
            stroke="#4a749c"
            strokeWidth={1}
            opacity={0.5}
          />
          <line
            x1={iso(0, 0, 0)[0]}
            y1={iso(0, 0, 0)[1]}
            x2={iso(0, D, H)[0]}
            y2={iso(0, D, H)[1]}
            stroke="#3d6489"
            strokeWidth={1}
            opacity={0.5}
          />

          {/* Back corner column (behind fill) */}
          <line
            x1={iso(0, 0, 0)[0]}
            y1={iso(0, 0, 0)[1]}
            x2={iso(0, 0, H)[0]}
            y2={iso(0, 0, H)[1]}
            stroke="#9fb4c6"
            strokeWidth={3.4}
            strokeLinecap="round"
          />

          {/* PKS stockpile fill */}
          <g
            className="warehouse-fill"
            onMouseMove={handleMove}
            onMouseEnter={handleMove}
            tabIndex={0}
            onFocus={() => {
              const rect = containerRef.current?.getBoundingClientRect()
              if (rect) setTooltip({ x: rect.width / 2, y: 60 })
            }}
            onBlur={() => setTooltip(null)}
          >
            <polygon
              points={toPoints([
                iso(W, 0, 0),
                iso(W, D, 0),
                iso(W, D, fillHeight),
                iso(W, 0, fillHeight),
              ])}
              fill="url(#wh-fill-right)"
            />
            <polygon
              points={toPoints([
                iso(0, D, 0),
                iso(W, D, 0),
                iso(W, D, fillHeight),
                iso(0, D, fillHeight),
              ])}
              fill="url(#wh-fill-left)"
            />
            <polygon
              points={toPoints([
                iso(0, 0, fillHeight),
                iso(W, 0, fillHeight),
                iso(W, D, fillHeight),
                iso(0, D, fillHeight),
              ])}
              fill="url(#wh-fill-top)"
              stroke="#8a6238"
              strokeWidth={0.75}
            />
            {SHELLS.map((shell, index) => {
              const center = iso(shell.x, shell.y, fillHeight)
              const rx = shell.rx * S * 2.4
              const ry = shell.ry * S * 2.4
              return (
                <ellipse
                  key={`shell-${index}`}
                  cx={center[0]}
                  cy={center[1]}
                  rx={rx}
                  ry={ry}
                  fill={shell.shade > 0.5 ? '#2f1c0d' : '#3f2814'}
                  opacity={0.55}
                  transform={`rotate(${shell.rot} ${center[0]} ${center[1]})`}
                />
              )
            })}
          </g>

          {/* Front columns + roof frame (in front of fill) */}
          {columnPoints.map(([x, y], index) => (
            <line
              key={`col-${index}`}
              x1={iso(x, y, 0)[0]}
              y1={iso(x, y, 0)[1]}
              x2={iso(x, y, H)[0]}
              y2={iso(x, y, H)[1]}
              stroke="#b7c8d6"
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          ))}

          <g stroke="#c3d2df" strokeWidth={2} fill="none" strokeLinejoin="round">
            <polygon
              points={toPoints([
                iso(0, 0, H),
                iso(W, 0, H),
                iso(W, D, H),
                iso(0, D, H),
              ])}
            />
            <line
              x1={iso(0, 0, H)[0]}
              y1={iso(0, 0, H)[1]}
              x2={iso(W, D, H)[0]}
              y2={iso(W, D, H)[1]}
              opacity={0.55}
            />
            <line
              x1={iso(W, 0, H)[0]}
              y1={iso(W, 0, H)[1]}
              x2={iso(0, D, H)[0]}
              y2={iso(0, D, H)[1]}
              opacity={0.55}
            />
          </g>

          {/* Volume gauge */}
          <g>
            {/* Current percentage above the meter */}
            <text
              x={GAUGE.x + GAUGE.width / 2}
              y={GAUGE.top - 30}
              textAnchor="middle"
              className="warehouse-gauge-value"
            >
              {formatPct(targetAchievementPct)}
            </text>
            <text
              x={GAUGE.x + GAUGE.width / 2}
              y={GAUGE.top - 14}
              textAnchor="middle"
              className="warehouse-gauge-caption"
            >
              FILL
            </text>

            {/* Track */}
            <rect
              x={GAUGE.x}
              y={GAUGE.top}
              width={GAUGE.width}
              height={GAUGE.bottom - GAUGE.top}
              rx={GAUGE.width / 2}
              fill="#eef3f1"
              stroke="#dbe6e1"
              strokeWidth={1}
            />
            {/* Emerald fill */}
            <rect
              x={GAUGE.x}
              y={gaugeFillTop}
              width={GAUGE.width}
              height={GAUGE.bottom - gaugeFillTop}
              rx={GAUGE.width / 2}
              fill="url(#wh-gauge)"
            />

            {/* Evenly spaced tick marks (left of meter) */}
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = GAUGE.bottom - tick * (GAUGE.bottom - GAUGE.top)
              return (
                <line
                  key={`tick-${tick}`}
                  x1={GAUGE.x - 5}
                  y1={y}
                  x2={GAUGE.x - 1}
                  y2={y}
                  stroke="#c3d1cb"
                  strokeWidth={1}
                  strokeLinecap="round"
                />
              )
            })}

            {/* 100% target marker at the top of the meter */}
            <line
              x1={GAUGE.x - 3}
              y1={GAUGE.top}
              x2={GAUGE.x + GAUGE.width + 3}
              y2={GAUGE.top}
              stroke="#178461"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              opacity={0.7}
            />

            {/* Scale labels beside the meter */}
            <text
              x={GAUGE.x + GAUGE.width + 11}
              y={GAUGE.top + 3.5}
              className="warehouse-gauge-label"
            >
              100%
            </text>
            <text
              x={GAUGE.x + GAUGE.width + 11}
              y={GAUGE.bottom + 3.5}
              className="warehouse-gauge-label"
            >
              0%
            </text>
          </g>
        </svg>

        {tooltip ? (
          <div
            className="warehouse-tooltip"
            style={{ left: tooltip.x, top: tooltip.y }}
            role="status"
          >
            <span className="warehouse-tooltip-title">
              <Layers size={13} />
              PKS stockpile
            </span>
            <div>
              <span>Delivered</span>
              <b>{formatKgNumber(totalQuantityMt)} KG</b>
            </div>
            <div>
              <span>Monthly target</span>
              <b>{formatKgNumber(monthlyTargetMt)} KG</b>
            </div>
            <div>
              <span>Achievement</span>
              <b>{formatPct(targetAchievementPct)}</b>
            </div>
            <div>
              <span>{overflow ? 'Above target' : 'Remaining'}</span>
              <b>
                {overflow
                  ? `${formatKgNumber(totalQuantityMt - monthlyTargetMt)} KG`
                  : `${formatKgNumber(targetRemainingMt)} KG`}
              </b>
            </div>
          </div>
        ) : null}

        <div className="warehouse-meta">
          <div className="warehouse-meta-item">
            <span className="warehouse-dot warehouse-dot-fill" />
            <div>
              <span>Delivered stockpile</span>
              <b>{formatQuantity(totalQuantityMt)}</b>
            </div>
          </div>
          <div className="warehouse-meta-item">
            <span className="warehouse-dot warehouse-dot-target" />
            <div>
              <span>Monthly target</span>
              <b>{formatQuantity(monthlyTargetMt)}</b>
            </div>
          </div>
          <div className="warehouse-meta-progress">
            <div className="warehouse-progress-head">
              <span>Target attainment</span>
              <b>{formatPct(targetAchievementPct)}</b>
            </div>
            <ProgressBar
              value={targetAchievementPct}
              tone={targetAchievementPct >= 100 ? 'green' : 'amber'}
            />
          </div>
        </div>
      </div>
    </Card>
  )
}