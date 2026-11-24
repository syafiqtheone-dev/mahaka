import { useEffect, useMemo } from 'react'
import { History, X } from 'lucide-react'
import type { Dataset, Delivery, DeliveryAuditEntry } from '../types'
import { Badge, Button, EmptyState } from './ui'
import { DataTable } from './DataTable'
import { formatDateTimeShort } from '../lib/format'
import { getDeliveryCode } from '../lib/referenceCode'

interface EditHistoryModalProps {
  dataset: Dataset
  delivery: Delivery | null
  open: boolean
  onClose: () => void
}

export function EditHistoryModal({ dataset, delivery, open, onClose }: EditHistoryModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [open, onClose])

  const entries = useMemo<DeliveryAuditEntry[]>(() => {
    if (!delivery) return []
    const all = dataset.editHistory ?? []
    return all
      .filter((entry) => entry.deliveryId === delivery.id)
      .sort((a, b) => b.editedAt.localeCompare(a.editedAt))
  }, [dataset.editHistory, delivery])

  if (!open || !delivery) return null

  const code = getDeliveryCode(delivery)

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Edit history"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">AUDIT TRAIL</div>
            <h2>Edit history</h2>
            <div className="history-sub">
              <Badge tone="neutral">{code}</Badge>
              <span>{entries.length} change{entries.length === 1 ? '' : 's'}</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close edit history">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          {entries.length ? (
            <DataTable<DeliveryAuditEntry>
              columns={[
                {
                  key: 'field',
                  header: 'Field',
                  sortValue: (row) => row.field,
                  render: (row) => <span className="table-strong">{row.field}</span>,
                },
                {
                  key: 'previousValue',
                  header: 'Previous value',
                  render: (row) => (
                    <span className="history-value history-value-prev">{row.previousValue}</span>
                  ),
                },
                {
                  key: 'newValue',
                  header: 'New value',
                  render: (row) => (
                    <span className="history-value history-value-new">{row.newValue}</span>
                  ),
                },
                {
                  key: 'editedBy',
                  header: 'Edited by',
                  sortValue: (row) => row.editedBy,
                  render: (row) => row.editedBy,
                },
                {
                  key: 'editedAt',
                  header: 'When',
                  sortValue: (row) => row.editedAt,
                  render: (row) => formatDateTimeShort(row.editedAt),
                },
                {
                  key: 'reason',
                  header: 'Reason',
                  render: (row) => row.reason || '—',
                },
              ]}
              rows={entries}
              rowKey={(row) => row.id}
              pageSize={50}
              emptyTitle="No edit history"
            />
          ) : (
            <EmptyState
              title="No edits recorded yet"
              description="This delivery has not been edited since it was created."
              icon={History}
            />
          )}
        </div>

        <footer className="modal-foot">
          <span className="history-foot-note">
            Audit history is append-only and cannot be edited or deleted here.
          </span>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </footer>
      </div>
    </div>
  )
}