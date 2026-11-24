import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import clsx from 'clsx'

export interface SearchableSelectOption {
  value: string
  label: string
  hint?: string
}

interface SearchableSelectProps {
  value: string
  onChange: (value: string) => void
  options: SearchableSelectOption[]
  placeholder?: string
  ariaLabel?: string
  className?: string
}

/**
 * Lightweight searchable dropdown (combobox) used where a native <select> is not
 * searchable enough — e.g. choosing an Origin from master data. Stores the
 * option value (a master-data id), not the typed text.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  className,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = options.find((option) => option.value === value) ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(q) ||
        (option.hint ?? '').toLowerCase().includes(q),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    inputRef.current?.focus()
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className={clsx('searchable-select', open && 'open', className)} ref={rootRef}>
      <button
        type="button"
        className={clsx('searchable-select-trigger', !selected && 'placeholder')}
        onClick={() => {
          setOpen((current) => !current)
          setQuery('')
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="searchable-select-value">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={15} className="searchable-select-chevron" />
      </button>

      {open ? (
        <div className="searchable-select-panel">
          <input
            ref={inputRef}
            type="text"
            className="searchable-select-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type to search…"
            aria-label={ariaLabel ? `${ariaLabel} search` : 'Search'}
          />
          <ul className="searchable-select-list" role="listbox" aria-label={ariaLabel}>
            {filtered.length ? (
              filtered.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
                    className={clsx(
                      'searchable-select-option',
                      option.value === value && 'selected',
                    )}
                    onClick={() => choose(option.value)}
                  >
                    <span className="searchable-select-option-label">
                      {option.label}
                      {option.hint ? (
                        <span className="searchable-select-option-hint">{option.hint}</span>
                      ) : null}
                    </span>
                    {option.value === value ? <Check size={14} /> : null}
                  </button>
                </li>
              ))
            ) : (
              <li className="searchable-select-empty">No matches</li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}