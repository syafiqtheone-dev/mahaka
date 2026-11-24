import { ChevronLeft, ChevronRight } from 'lucide-react'
import { currentMonth, monthLabel, shiftMonth } from '../lib/format'

interface MonthSelectorProps {
  /** Selected reporting month, YYYY-MM. */
  value: string
  onChange: (month: string) => void
  /** Months that have data, used to populate the dropdown. */
  availableMonths: string[]
}

export function MonthSelector({ value, onChange, availableMonths }: MonthSelectorProps) {
  const thisMonth = currentMonth()
  const options = Array.from(new Set([value, thisMonth, ...availableMonths])).sort((a, b) =>
    b.localeCompare(a),
  )

  return (
    <div className="month-selector" role="group" aria-label="Reporting month">
      <button
        type="button"
        className="month-nav"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(value || thisMonth, -1))}
      >
        <ChevronLeft size={15} />
      </button>
      <select
        className="month-select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Select reporting month"
      >
        {options.map((month) => (
          <option key={month} value={month}>
            {monthLabel(month)}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="month-nav"
        aria-label="Next month"
        onClick={() => onChange(shiftMonth(value || thisMonth, 1))}
      >
        <ChevronRight size={15} />
      </button>
      {value !== thisMonth ? (
        <button type="button" className="month-today" onClick={() => onChange(thisMonth)}>
          This month
        </button>
      ) : null}
    </div>
  )
}