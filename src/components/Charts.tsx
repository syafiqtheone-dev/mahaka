import type { ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatCompactIdr,
  formatInteger,
  formatKgNumber,
  formatNumberOnly,
  formatPct,
  formatQuantity,
} from '../lib/format'
import type { DailySummary, MonthlySummary, WeeklySummary } from '../types'
import { formatDate } from '../lib/format'
import { Card, ProgressBar, SectionHeader } from './ui'

export const CHART_COLORS = [
  '#178461',
  '#3983d5',
  '#f5a34a',
  '#83b93f',
  '#8b63c7',
  '#d45d75',
  '#268d78',
  '#b58b2a',
  '#4f46e5',
  '#0891b2',
]

const axisProps = {
  tick: { fill: '#7b8a98', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#e2e9e7' },
}

const tooltipProps = {
  contentStyle: {
    borderRadius: 10,
    border: '1px solid #d9e5e0',
    boxShadow: '0 10px 30px rgba(18,35,61,0.12)',
    fontSize: 12,
    color: '#172b3a',
  },
  labelStyle: { color: '#667a86', fontWeight: 600, marginBottom: 4 },
  itemStyle: { padding: 0 },
  cursor: { fill: 'rgba(23,132,97,0.06)' },
}

export function ChartCard({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <SectionHeader title={title} subtitle={subtitle} actions={actions} />
      <div className="chart-card-body">{children}</div>
    </Card>
  )
}

function DailyTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: DailySummary }>
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="recharts-default-tooltip daily-area-tooltip">
      <p className="recharts-tooltip-label">{formatDate(point.date, 'long')}</p>
      <div className="daily-area-tooltip-row">
        <span className="daily-area-tooltip-swatch" />
        <span>Delivered volume</span>
        <b>{formatQuantity(point.quantityMt)}</b>
      </div>
      <div className="daily-area-tooltip-row">
        <span className="daily-area-tooltip-swatch daily-area-tooltip-swatch-muted" />
        <span>Transactions</span>
        <b>{formatInteger(point.trips)}</b>
      </div>
    </div>
  )
}

export function DailyDeliveryChart({ data }: { data: DailySummary[] }) {
  if (!data.length) {
    return <div className="chart-empty">No daily delivery data for this selection.</div>
  }
  return (
    <div className="daily-delivery-chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={300}>
        <AreaChart data={data} margin={{ top: 18, right: 20, bottom: 8, left: 6 }}>
          <defs>
            <linearGradient id="dailyAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34c48a" stopOpacity={0.04} />
              <stop offset="55%" stopColor="#1aa474" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#178461" stopOpacity={0.5} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 5" stroke="#eaf0ed" vertical={false} />
          <XAxis
            dataKey="date"
            {...axisProps}
            tickFormatter={(value: string) =>
              new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(
                new Date(`${value}T00:00:00Z`),
              )
            }
            tickMargin={10}
            minTickGap={18}
          />
          <YAxis
            {...axisProps}
            width={76}
            tickMargin={8}
            tickFormatter={(value: number) => formatKgNumber(value)}
          />
          <Tooltip
            {...tooltipProps}
            cursor={{ stroke: '#178461', strokeWidth: 1, strokeDasharray: '4 4' }}
            content={<DailyTooltip />}
          />
          <Area
            type="monotone"
            dataKey="quantityMt"
            stroke="#178461"
            strokeWidth={2}
            fill="url(#dailyAreaFill)"
            activeDot={{
              r: 5,
              fill: '#178461',
              stroke: '#ffffff',
              strokeWidth: 2,
            }}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MonthlyDeliveryProgress({
  deliveredMt,
  targetMt,
  remainingMt,
  achievementPct,
}: {
  deliveredMt: number
  targetMt: number
  remainingMt: number
  achievementPct: number
}) {
  return (
    <div className="monthly-progress">
      <div className="monthly-progress-item">
        <span>Delivered</span>
        <b>{formatQuantity(deliveredMt)}</b>
      </div>
      <div className="monthly-progress-item">
        <span>Monthly target</span>
        <b>{formatQuantity(targetMt)}</b>
      </div>
      <div className="monthly-progress-item">
        <span>Remaining</span>
        <b>{formatQuantity(remainingMt)}</b>
      </div>
      <div className="monthly-progress-bar">
        <div className="monthly-progress-head">
          <span>Target achievement</span>
          <b>{formatPct(achievementPct)}</b>
        </div>
        <ProgressBar value={achievementPct} tone="green" />
      </div>
    </div>
  )
}

export function WeeklyDeliveryChart({
  data,
  targetMt,
}: {
  data: WeeklySummary[]
  targetMt: number
}) {
  if (!data.length) {
    return <div className="chart-empty">No weekly delivery data for this selection.</div>
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 4 }}>
        <CartesianGrid strokeDasharray="3 4" stroke="#e9efed" vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} width={72} tickFormatter={(value: number) => formatKgNumber(value)} />
        <Tooltip
          {...tooltipProps}
          formatter={(value, name) => [
            formatQuantity(Number(value)),
            name === 'targetMt' ? 'Pro-rata target' : 'Delivered',
          ]}
        />
        <ReferenceLine
          y={targetMt}
          stroke="#f5a34a"
          strokeDasharray="4 4"
          label={{ value: 'Target', position: 'right', fill: '#a56a1b', fontSize: 10 }}
        />
        <Bar dataKey="quantityMt" fill="#178461" radius={[6, 6, 0, 0]} maxBarSize={50} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export function MonthlyTrendChart({
  data,
  targetMt,
}: {
  data: MonthlySummary[]
  targetMt: number
}) {
  if (!data.length) {
    return <div className="chart-empty">No monthly delivery data for this selection.</div>
  }
  return (
    <ResponsiveContainer width="100%" height={250}>
      <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 4 }}>
        <CartesianGrid strokeDasharray="3 4" stroke="#e9efed" vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} width={72} tickFormatter={(value: number) => formatKgNumber(value)} />
        <Tooltip
          {...tooltipProps}
          formatter={(value, name) => [
            formatQuantity(Number(value)),
            name === 'targetMt' ? 'Target' : 'Delivered',
          ]}
        />
        <ReferenceLine y={targetMt} stroke="#f5a34a" strokeDasharray="4 4" />
        <Bar dataKey="quantityMt" fill="#3983d5" radius={[6, 6, 0, 0]} maxBarSize={54} />
        <Line type="monotone" dataKey="quantityMt" stroke="#172b3a" strokeWidth={2} dot={{ r: 3 }} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export function FactoryBarChart({
  data,
}: {
  data: Array<{ factory: string; quantityMt: number }>
}) {
  if (!data.length) {
    return <div className="chart-empty">No factory data for this selection.</div>
  }
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 34)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 4" stroke="#e9efed" horizontal={false} />
        <XAxis
          type="number"
          {...axisProps}
          tickFormatter={(value: number) => formatKgNumber(value)}
        />
        <YAxis
          type="category"
          dataKey="factory"
          {...axisProps}
          width={92}
          tick={{ fill: '#405563', fontSize: 11, fontWeight: 600 }}
        />
        <Tooltip
          {...tooltipProps}
          formatter={(value) => [formatQuantity(Number(value)), 'Delivered']}
        />
        <Bar dataKey="quantityMt" radius={[0, 6, 6, 0]} maxBarSize={22}>
          {data.map((entry, index) => (
            <Cell key={entry.factory} fill={CHART_COLORS[index % CHART_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function BuyerShareChart({
  data,
}: {
  data: Array<{
    buyer: string
    buyerLabel?: string
    fullName?: string
    color?: string
    quantityMt: number
  }>
}) {
  if (!data.length) {
    return <div className="chart-empty">No buyer data for this selection.</div>
  }
  const total = data.reduce((sum, item) => sum + item.quantityMt, 0)
  return (
    <div className="buyer-share-chart">
      <div className="buyer-share-donut">
        <ResponsiveContainer width="100%" height={170}>
          <PieChart>
            <Pie
              data={data}
              dataKey="quantityMt"
              nameKey="buyer"
              innerRadius="58%"
              outerRadius="82%"
              paddingAngle={2}
              stroke="none"
              cy="50%"
            >
              {data.map((entry, index) => (
                <Cell
                  key={entry.buyer}
                  fill={entry.color ?? CHART_COLORS[index % CHART_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip
              {...tooltipProps}
              formatter={(value, name) => [formatQuantity(Number(value)), String(name)]}
              labelFormatter={(label) => {
                const match = data.find((entry) => entry.buyer === label)
                return match?.fullName ?? match?.buyerLabel ?? String(label)
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="buyer-share-legend">
        {data.map((entry, index) => {
          const pct = total > 0 ? (entry.quantityMt / total) * 100 : 0
          const color = entry.color ?? CHART_COLORS[index % CHART_COLORS.length]
          return (
            <div className="buyer-share-legend-row" key={entry.buyer}>
              <span
                className="buyer-share-dot"
                style={{ background: color }}
                aria-hidden="true"
              />
              <span
                className="buyer-share-name"
                title={entry.fullName ?? entry.buyer}
                aria-label={entry.fullName ?? entry.buyer}
              >
                {entry.buyerLabel ?? entry.buyer}
              </span>
              <span className="buyer-share-value">{formatQuantity(entry.quantityMt)}</span>
              <span className="buyer-share-pct">{formatPct(pct)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function OriginBarChart({
  data,
}: {
  data: Array<{ origin: string; quantityMt: number; trips: number }>
}) {
  if (!data.length) {
    return <div className="chart-empty">No origin data for this selection.</div>
  }
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} margin={{ top: 10, right: 16, bottom: 4, left: 4 }}>
        <CartesianGrid strokeDasharray="3 4" stroke="#e9efed" vertical={false} />
        <XAxis dataKey="origin" {...axisProps} />
        <YAxis {...axisProps} width={72} tickFormatter={(value: number) => formatKgNumber(value)} />
        <Tooltip
          {...tooltipProps}
          formatter={(value, name) => [
            name === 'quantityMt' ? formatQuantity(Number(value)) : formatInteger(Number(value)),
            name === 'quantityMt' ? 'Delivered' : 'Trips',
          ]}
        />
        <Bar dataKey="quantityMt" fill="#178461" radius={[6, 6, 0, 0]} maxBarSize={54} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function BuyerPerformanceTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: BuyerPerformanceDatum }>
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="recharts-default-tooltip buyer-perf-tooltip">
      <p className="recharts-tooltip-label">{point.fullName ?? point.buyer}</p>
      <div className="buyer-perf-tooltip-row">
        <span className="buyer-perf-tooltip-swatch" style={{ background: point.color }} />
        <span>Delivered volume</span>
        <b>{formatQuantity(point.quantityMt)}</b>
      </div>
      <div className="buyer-perf-tooltip-row">
        <span className="buyer-perf-tooltip-swatch buyer-perf-tooltip-swatch-muted" />
        <span>Contribution</span>
        <b>{formatPct(point.sharePct)}</b>
      </div>
    </div>
  )
}

type BuyerPerformanceDatum = {
  buyer: string
  shortLabel: string
  fullName: string
  color: string
  quantityMt: number
  sharePct: number
}

/**
 * Horizontal buyer-comparison bar chart. Each bar uses the buyer's stable
 * identity colour; the category axis shows the abbreviation and the tooltip
 * shows the full legal name, volume, and contribution. Data must be pre-sorted
 * descending by the caller (largest at the top).
 */
export function BuyerPerformanceBarChart({ data }: { data: BuyerPerformanceDatum[] }) {
  if (!data.length) {
    return <div className="chart-empty">No buyer data for this selection.</div>
  }
  const chartData = [...data].sort((a, b) => a.quantityMt - b.quantityMt)
  return (
    <div className="buyer-perf-chart">
      <ResponsiveContainer width="100%" height={Math.max(220, chartData.length * 44)}>
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 28, bottom: 6, left: 8 }}
          barCategoryGap="22%"
        >
          <CartesianGrid strokeDasharray="3 5" stroke="#eaf0ed" horizontal={false} />
          <XAxis
            type="number"
            {...axisProps}
            tickFormatter={(value: number) => formatKgNumber(value)}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            {...axisProps}
            width={70}
            tick={{ fill: '#405563', fontSize: 11, fontWeight: 700 }}
          />
          <Tooltip
            {...tooltipProps}
            cursor={{ fill: 'rgba(23,132,97,0.06)' }}
            content={<BuyerPerformanceTooltip />}
          />
          <Bar dataKey="quantityMt" radius={[0, 7, 7, 0]} maxBarSize={26} isAnimationActive={false}>
            {chartData.map((entry) => (
              <Cell key={entry.buyer} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function TruckBarChart({
  data,
}: {
  data: Array<{ truck: string; quantityMt: number; trips: number }>
}) {
  const top = data.slice(0, 8)
  if (!top.length) {
    return <div className="chart-empty">No truck data for this selection.</div>
  }
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, top.length * 34)}>
      <BarChart data={top} layout="vertical" margin={{ top: 4, right: 18, left: 12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 4" stroke="#e9efed" horizontal={false} />
        <XAxis
          type="number"
          {...axisProps}
          tickFormatter={(value: number) => formatKgNumber(value)}
        />
        <YAxis
          type="category"
          dataKey="truck"
          {...axisProps}
          width={96}
          tick={{ fill: '#405563', fontSize: 11, fontWeight: 600 }}
        />
        <Tooltip
          {...tooltipProps}
          formatter={(value, name) => [
            name === 'quantityMt' ? formatQuantity(Number(value)) : formatInteger(Number(value)),
            name === 'quantityMt' ? 'Delivered' : 'Trips',
          ]}
        />
        <Bar dataKey="quantityMt" fill="#3983d5" radius={[0, 6, 6, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function FinancialCoverageChart({
  salesCoverage,
  truckingCoverage,
  operationalCoverage,
  completeCoverage,
}: {
  salesCoverage: number
  truckingCoverage: number
  operationalCoverage: number
  completeCoverage: number
}) {
  const data = [
    { label: 'Sales price', value: salesCoverage },
    { label: 'Trucking cost', value: truckingCoverage },
    { label: 'Operating cost', value: operationalCoverage },
    { label: 'Complete cost set', value: completeCoverage },
  ]
  return (
    <div className="coverage-list">
      {data.map((item) => (
        <div className="coverage-row" key={item.label}>
          <div className="coverage-label">
            <span>{item.label}</span>
            <b>{item.value.toFixed(1)}%</b>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill progress-green"
              style={{ width: `${Math.min(100, item.value)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function MiniBarList({
  data,
  valueFormatter = (value: number) => formatNumberOnly(value),
  maxValue,
}: {
  data: Array<{ label: string; value: number; sub?: string; title?: string }>
  valueFormatter?: (value: number) => string
  maxValue?: number
}) {
  const max = Math.max(maxValue ?? Math.max(...data.map((item) => item.value)), 1)
  return (
    <div className="mini-bar-list">
      {data.map((item) => (
        <div className="mini-bar-row" key={item.label}>
          <div className="mini-bar-head">
            <span title={item.title ?? item.label}>{item.label}</span>
            <b>{valueFormatter(item.value)}</b>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill progress-green"
              style={{ width: `${Math.min(100, (item.value / max) * 100)}%` }}
            />
          </div>
          {item.sub ? <small>{item.sub}</small> : null}
        </div>
      ))}
    </div>
  )
}

export function formatChartCurrency(value: number) {
  return formatCompactIdr(value)
}