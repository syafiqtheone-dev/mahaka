import { CalendarDays, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { DashboardFilters } from '../types'
import { monthLabel } from '../lib/format'
import { Badge, Button } from './ui'

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder: string
}) {
  return (
    <label className="filter-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option value={option.value} key={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function FilterBar({
  filters,
  onChange,
  onReset,
  options,
  defaultFrom,
  defaultTo,
  resultCount,
  totalCount,
}: {
  filters: DashboardFilters
  onChange: (patch: Partial<DashboardFilters>) => void
  onReset: () => void
  options: {
    years: string[]
    months: string[]
    weeks: string[]
    factories: string[]
    buyers: string[]
    suppliers: string[]
  }
  defaultFrom: string
  defaultTo: string
  resultCount: number
  totalCount: number
}) {
  const activeCount =
    [
      filters.year,
      filters.month,
      filters.week,
      filters.factory,
      filters.buyer,
      filters.supplier,
    ].filter(Boolean).length +
    (filters.from !== defaultFrom || filters.to !== defaultTo ? 1 : 0)

  return (
    <section className="filter-card" aria-label="Global dashboard filters">
      <div className="filter-head">
        <div className="filter-title">
          <span className="filter-icon">
            <SlidersHorizontal size={15} />
          </span>
          <div>
            <strong>Dashboard filters</strong>
            <span>
              {resultCount} of {totalCount} transactions in scope
            </span>
          </div>
        </div>
        <div className="filter-head-right">
          {activeCount ? <Badge tone="green">{activeCount} active</Badge> : null}
          <Button size="sm" variant="ghost" onClick={onReset} title="Reset all filters">
            <RotateCcw size={14} />
            Reset
          </Button>
        </div>
      </div>
      <div className="filter-grid">
        <label className="filter-field filter-date">
          <span>From</span>
          <div className="date-input">
            <CalendarDays size={14} />
            <input
              type="date"
              value={filters.from}
              onChange={(event) => onChange({ from: event.target.value })}
              aria-label="From date"
            />
          </div>
        </label>
        <label className="filter-field filter-date">
          <span>To</span>
          <div className="date-input">
            <CalendarDays size={14} />
            <input
              type="date"
              value={filters.to}
              onChange={(event) => onChange({ to: event.target.value })}
              aria-label="To date"
            />
          </div>
        </label>
        <SelectField
          label="Year"
          value={filters.year}
          onChange={(year) => onChange({ year })}
          options={options.years.map((year) => ({ value: year, label: year }))}
          placeholder="All years"
        />
        <SelectField
          label="Month"
          value={filters.month}
          onChange={(month) => onChange({ month })}
          options={options.months.map((month) => ({ value: month, label: monthLabel(month) }))}
          placeholder="All months"
        />
        <SelectField
          label="Week"
          value={filters.week}
          onChange={(week) => onChange({ week })}
          options={options.weeks.map((week) => ({ value: week, label: `Week ${week}` }))}
          placeholder="All weeks"
        />
        <SelectField
          label="Factory"
          value={filters.factory}
          onChange={(factory) => onChange({ factory })}
          options={options.factories.map((factory) => ({ value: factory, label: factory }))}
          placeholder="All factories"
        />
        <SelectField
          label="Buyer"
          value={filters.buyer}
          onChange={(buyer) => onChange({ buyer })}
          options={options.buyers.map((buyer) => ({ value: buyer, label: buyer }))}
          placeholder="All buyers"
        />
        <SelectField
          label="Supplier"
          value={filters.supplier}
          onChange={(supplier) => onChange({ supplier })}
          options={options.suppliers.map((supplier) => ({ value: supplier, label: supplier }))}
          placeholder="All suppliers"
        />
      </div>
    </section>
  )
}