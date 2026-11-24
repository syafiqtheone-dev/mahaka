import { useEffect, useState } from 'react'
import { CalendarDays, CalendarRange, Download, LayoutDashboard, Loader2, X } from 'lucide-react'
import type { PdfReportConfig, ReportType } from '../lib/pdfReport'
import { Button, InfoNote } from './ui'
import { currentMonth, formatDate, monthLabel, todayISO } from '../lib/format'

interface PdfExportModalProps {
  open: boolean
  defaultType?: ReportType
  /** Human-readable summary of the active dashboard period/filters. */
  periodHint: string
  generating: boolean
  onClose: () => void
  onGenerate: (config: PdfReportConfig) => void
}

const TYPE_OPTIONS: Array<{
  value: ReportType
  label: string
  description: string
  icon: typeof CalendarDays
}> = [
  {
    value: 'daily',
    label: 'Daily Report',
    description: 'Operational activity for a single date.',
    icon: CalendarDays,
  },
  {
    value: 'monthly',
    label: 'Monthly Report',
    description: 'Monthly totals, trends and comparisons.',
    icon: CalendarRange,
  },
  {
    value: 'full',
    label: 'Full Dashboard',
    description: 'All visible sections, respecting active filters.',
    icon: LayoutDashboard,
  },
]

export function PdfExportModal({
  open,
  defaultType = 'full',
  periodHint,
  generating,
  onClose,
  onGenerate,
}: PdfExportModalProps) {
  const [type, setType] = useState<ReportType>(defaultType)
  const [date, setDate] = useState(todayISO())
  const [month, setMonth] = useState(currentMonth())
  const [title, setTitle] = useState('')

  useEffect(() => {
    if (!open) return
    setType(defaultType)
    setDate(todayISO())
    setMonth(currentMonth())
    setTitle('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultType])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !generating) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [open, onClose, generating])

  if (!open) return null

  const periodLabel =
    type === 'daily'
      ? date
        ? formatDate(date, 'long')
        : 'Select a date'
      : type === 'monthly'
        ? month
          ? monthLabel(month, 'long')
          : 'Select a month'
        : periodHint

  const canGenerate = type === 'full' || (type === 'daily' ? Boolean(date) : Boolean(month))

  const submit = () => {
    if (!canGenerate || generating) return
    const config: PdfReportConfig = { type, title: title.trim() || undefined }
    if (type === 'daily') config.date = date
    if (type === 'monthly') config.month = month
    onGenerate(config)
  }

  return (
    <div className="modal-layer" role="presentation" onMouseDown={() => !generating && onClose()}>
      <div
        className="modal pdf-export-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Export PDF report"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">REPORTING</div>
            <h2>Export PDF report</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={generating} aria-label="Close">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          <div className="pdf-type-grid">
            {TYPE_OPTIONS.map((option) => {
              const Icon = option.icon
              const selected = type === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`pdf-type-option${selected ? ' is-selected' : ''}`}
                  onClick={() => setType(option.value)}
                  aria-pressed={selected}
                  disabled={generating}
                >
                  <span className="pdf-type-icon">
                    <Icon size={18} />
                  </span>
                  <span className="pdf-type-label">{option.label}</span>
                  <span className="pdf-type-desc">{option.description}</span>
                </button>
              )
            })}
          </div>

          {type === 'daily' ? (
            <label className="form-field pdf-field">
              <span>Report date</span>
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                disabled={generating}
              />
            </label>
          ) : null}

          {type === 'monthly' ? (
            <label className="form-field pdf-field">
              <span>Report month</span>
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                disabled={generating}
              />
            </label>
          ) : null}

          <label className="form-field pdf-field">
            <span>Report title (optional)</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Weekly Operations Review"
              disabled={generating}
            />
          </label>

          <InfoNote tone="info">
            <b>Reporting period:</b> {periodLabel}
            {type === 'full' ? ' · uses the active dashboard filters' : ''}
          </InfoNote>
        </div>

        <footer className="modal-foot">
          <Button variant="ghost" onClick={onClose} disabled={generating}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!canGenerate || generating}>
            {generating ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            {generating ? 'Generating…' : 'Download PDF'}
          </Button>
        </footer>
      </div>
    </div>
  )
}