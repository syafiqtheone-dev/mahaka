import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Search, X } from 'lucide-react'
import clsx from 'clsx'

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark'
  size?: 'sm' | 'md'
}) {
  return (
    <button
      type="button"
      className={clsx('btn', `btn-${variant}`, `btn-${size}`, className)}
      {...props}
    >
      {children}
    </button>
  )
}

export function Card({
  children,
  className,
  as: Component = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article'
}) {
  return <Component className={clsx('card', className)}>{children}</Component>
}

export function SectionHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('section-header', className)}>
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="section-actions">{actions}</div> : null}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
}: {
  children: ReactNode
  tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet'
  dot?: boolean
}) {
  return (
    <span className={clsx('badge', `badge-${tone}`)}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  )
}

export function KpiCard({
  label,
  value,
  unit,
  valueSub,
  sub,
  icon: Icon,
  accent = 'green',
  trend,
}: {
  label: string
  value: string
  unit?: string
  valueSub?: string
  sub?: string
  icon: LucideIcon
  accent?: 'green' | 'amber' | 'blue' | 'violet' | 'slate'
  trend?: {
    direction: 'up' | 'down' | 'flat'
    label: string
  }
}) {
  return (
    <article className={clsx('kpi-card', `kpi-${accent}`)}>
      <div className="kpi-top">
        <span className="kpi-icon">
          <Icon size={17} strokeWidth={2} />
        </span>
        <span className="kpi-label">{label}</span>
      </div>
      <div className="kpi-value-row">
        <strong>{value}</strong>
        {unit ? <span className="kpi-unit">{unit}</span> : null}
      </div>
      {valueSub ? <span className="kpi-value-sub">{valueSub}</span> : null}
      <div className="kpi-foot">
        {sub ? <span className="kpi-sub">{sub}</span> : null}
        {trend ? (
          <span
            className={clsx(
              'kpi-trend',
              trend.direction === 'up' && 'trend-up',
              trend.direction === 'down' && 'trend-down',
            )}
          >
            {trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '•'} {trend.label}
          </span>
        ) : null}
      </div>
    </article>
  )
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'green',
  label,
}: {
  value: number
  max?: number
  tone?: 'green' | 'amber' | 'blue'
  label?: string
}) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))
  return (
    <div className="progress-wrap">
      <div className="progress-track">
        <div className={clsx('progress-fill', `progress-${tone}`)} style={{ width: `${pct}%` }} />
      </div>
      {label ? <span className="progress-label">{label}</span> : null}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: {
  title: string
  description?: string
  icon?: LucideIcon
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      {Icon ? (
        <span className="empty-icon">
          <Icon size={22} />
        </span>
      ) : null}
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  )
}

export function InfoNote({
  children,
  tone = 'info',
}: {
  children: ReactNode
  tone?: 'info' | 'warning' | 'success' | 'danger'
}) {
  return <div className={clsx('info-note', `note-${tone}`)}>{children}</div>
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string }>
  ariaLabel?: string
}) {
  return (
    <div className="segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={clsx('segment', value === option.value && 'active')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={clsx('search-input', className)}>
      <Search size={15} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value ? (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <X size={13} />
        </button>
      ) : null}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function StatStrip({
  items,
}: {
  items: Array<{ label: string; value: string; sub?: string; tone?: 'green' | 'amber' | 'blue' }>
}) {
  return (
    <div className="stat-strip">
      {items.map((item) => (
        <div className={clsx('stat-item', item.tone && `stat-${item.tone}`)} key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
          {item.sub ? <small>{item.sub}</small> : null}
        </div>
      ))}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'delivered' || status === 'paid' || status === 'active'
      ? 'green'
      : status === 'pending' || status === 'unpaid'
        ? 'amber'
        : status === 'cancelled'
          ? 'red'
          : 'neutral'
  return (
    <Badge tone={tone} dot>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  )
}