import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp, ChevronsUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'

export interface DataTableColumn<T> {
  key: string
  header: string
  render: (row: T, index: number) => ReactNode
  sortValue?: (row: T) => string | number
  align?: 'left' | 'right' | 'center'
  width?: string
  className?: string
  sortable?: boolean
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  pageSize = 10,
  emptyTitle = 'No records found',
  emptyDescription,
  onRowClick,
  rowClassName,
  dense = false,
  initialSort,
}: {
  columns: DataTableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  pageSize?: number
  emptyTitle?: string
  emptyDescription?: string
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string
  dense?: boolean
  initialSort?: { key: string; direction: 'asc' | 'desc' }
}) {
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(
    initialSort ?? null,
  )
  const [page, setPage] = useState(1)
  const [pageSizeState, setPageSizeState] = useState(pageSize)

  const sortedRows = useMemo(() => {
    if (!sort) return rows
    const column = columns.find((item) => item.key === sort.key)
    if (!column?.sortValue) return rows
    return [...rows].sort((a, b) => {
      const left = column.sortValue!(a)
      const right = column.sortValue!(b)
      if (typeof left === 'number' && typeof right === 'number') {
        return sort.direction === 'asc' ? left - right : right - left
      }
      return sort.direction === 'asc'
        ? String(left).localeCompare(String(right))
        : String(right).localeCompare(String(left))
    })
  }, [rows, sort, columns])

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSizeState))
  useEffect(() => {
    setPage(1)
  }, [rows.length, pageSizeState])
  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])

  const visibleRows = sortedRows.slice((page - 1) * pageSizeState, page * pageSizeState)
  const toggleSort = (key: string) => {
    setSort((current) => {
      if (current?.key === key) {
        return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: 'asc' }
    })
  }

  return (
    <div className={clsx('data-table-wrap', dense && 'table-dense')}>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key
                const sortable = column.sortable !== false && Boolean(column.sortValue)
                return (
                  <th
                    key={column.key}
                    className={clsx(
                      column.align === 'right' && 'align-right',
                      column.align === 'center' && 'align-center',
                      column.className,
                    )}
                    style={column.width ? { width: column.width } : undefined}
                    aria-sort={
                      active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className={clsx('th-sort', active && 'active')}
                        onClick={() => toggleSort(column.key)}
                      >
                        {column.header}
                        {active ? (
                          sort?.direction === 'asc' ? (
                            <ChevronUp size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )
                        ) : (
                          <ChevronsUpDown size={12} />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length ? (
              visibleRows.map((row, index) => (
                <tr
                  key={rowKey(row)}
                  className={clsx(
                    onRowClick && 'clickable',
                    rowClassName?.(row),
                  )}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            onRowClick(row)
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={clsx(
                        column.align === 'right' && 'align-right',
                        column.align === 'center' && 'align-center',
                        column.className,
                      )}
                    >
                      {column.render(row, (page - 1) * pageSizeState + index)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="table-empty">
                  <strong>{emptyTitle}</strong>
                  {emptyDescription ? <span>{emptyDescription}</span> : null}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <div className="table-count">
          {sortedRows.length ? (
            <>
              Showing <b>{(page - 1) * pageSizeState + 1}</b>–
              <b>{Math.min(page * pageSizeState, sortedRows.length)}</b> of <b>{sortedRows.length}</b>
            </>
          ) : (
            <>0 records</>
          )}
        </div>
        <div className="table-pager">
          <label className="page-size">
            Rows
            <select
              value={pageSizeState}
              onChange={(event) => setPageSizeState(Number(event.target.value))}
              aria-label="Rows per page"
            >
              {[10, 25, 50, 100].map((size) => (
                <option value={size} key={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="pager-btn"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page === 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="page-indicator">
            {page} / {pageCount}
          </span>
          <button
            type="button"
            className="pager-btn"
            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            disabled={page === pageCount}
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}