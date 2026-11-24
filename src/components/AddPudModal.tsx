import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Building2, X } from 'lucide-react'
import type { Dataset, MasterDataResult, PudInput, PudPaymentStatus, PudTransaction } from '../types'
import { Button, InfoNote } from './ui'
import { formatIdr, todayISO } from '../lib/format'
import { pudTotalValue } from '../lib/pudEngine'

interface AddPudModalProps {
  dataset: Dataset
  open: boolean
  initial?: PudTransaction | null
  /** Prefill the physical factory (e.g. opened from a factory deposit row). */
  presetFactoryId?: string
  onClose: () => void
  onCreatePud: (input: PudInput) => MasterDataResult
  onUpdatePud: (id: string, input: PudInput) => MasterDataResult
}

interface FormState {
  factoryId: string
  supplier: string
  priceIdrPerKg: string
  quantityKg: string
  date: string
  paymentStatus: PudPaymentStatus
  amountPaidIdr: string
  notes: string
}

function emptyForm(dataset: Dataset, presetFactoryId?: string): FormState {
  const firstFactory = dataset.factories.find((factory) => factory.status === 'active')
  return {
    factoryId: presetFactoryId ?? firstFactory?.id ?? '',
    supplier: '',
    priceIdrPerKg: '',
    quantityKg: '',
    date: todayISO(),
    paymentStatus: 'pending',
    amountPaidIdr: '',
    notes: '',
  }
}

function formFromTransaction(tx: PudTransaction): FormState {
  return {
    factoryId: tx.factoryId,
    supplier: tx.supplier,
    priceIdrPerKg: String(tx.priceIdrPerKg),
    quantityKg: String(tx.quantityKg),
    date: tx.date,
    paymentStatus: tx.paymentStatus,
    amountPaidIdr: '',
    notes: tx.notes ?? '',
  }
}

export function AddPudModal({
  dataset,
  open,
  initial,
  presetFactoryId,
  onClose,
  onCreatePud,
  onUpdatePud,
}: AddPudModalProps) {
  const isEditing = Boolean(initial)
  const [form, setForm] = useState<FormState>(() =>
    initial ? formFromTransaction(initial) : emptyForm(dataset, presetFactoryId),
  )
  const [error, setError] = useState('')

  const factories = useMemo(
    () =>
      dataset.factories
        .filter((factory) => factory.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.factories],
  )

  // Purchasing-company suggestions from existing suppliers (no dedicated master).
  const supplierSuggestions = useMemo(
    () =>
      [
        ...new Set([
          ...dataset.deliveries.map((delivery) => delivery.supplier).filter(Boolean),
          ...(dataset.pudTransactions ?? []).map((transaction) => transaction.supplier),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [dataset.deliveries, dataset.pudTransactions],
  )

  useEffect(() => {
    if (!open) return
    setForm(initial ? formFromTransaction(initial) : emptyForm(dataset, presetFactoryId))
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, presetFactoryId])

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

  if (!open) return null

  const quantityKg = Number(form.quantityKg)
  const price = Number(form.priceIdrPerKg)
  const totalValue =
    form.quantityKg.trim() && form.priceIdrPerKg.trim() && Number.isFinite(quantityKg) && Number.isFinite(price)
      ? pudTotalValue(quantityKg, price)
      : null
  const amountPaid = Number(form.amountPaidIdr)

  const update = (patch: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...patch }))
    if (error) setError('')
  }

  const validate = (): string => {
    const factory = factories.find((item) => item.id === form.factoryId)
    if (!factory) return 'Select a physical factory.'
    if (!form.supplier.trim()) return 'Enter the supplier / purchasing company.'
    if (!form.priceIdrPerKg.trim() || !Number.isFinite(price) || price <= 0) {
      return 'Enter a purchase price greater than zero (IDR/KG).'
    }
    if (!form.quantityKg.trim() || !Number.isFinite(quantityKg) || quantityKg <= 0) {
      return 'Enter a delivery quantity greater than zero (KG).'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(Date.parse(form.date))) {
      return 'Enter a valid delivery date.'
    }
    if (form.paymentStatus === 'paid') {
      const pay = form.amountPaidIdr.trim() ? amountPaid : (totalValue ?? 0)
      if (!Number.isFinite(pay) || pay <= 0) return 'Enter a valid amount paid.'
    } else if (form.amountPaidIdr.trim() && (!Number.isFinite(amountPaid) || amountPaid < 0)) {
      return 'Amount paid must be zero or greater.'
    }
    return ''
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    const input: PudInput = {
      factoryId: form.factoryId,
      supplier: form.supplier.trim(),
      priceIdrPerKg: String(price),
      quantityKg: String(Math.round(quantityKg)),
      date: form.date,
      paymentStatus: form.paymentStatus,
      amountPaidIdr:
        form.paymentStatus === 'paid'
          ? String(Math.round(form.amountPaidIdr.trim() ? amountPaid : totalValue ?? 0))
          : form.amountPaidIdr.trim()
            ? String(Math.round(amountPaid))
            : '',
      notes: form.notes.trim(),
    }
    const outcome = isEditing && initial ? onUpdatePud(initial.id, input) : onCreatePud(input)
    if (!outcome.ok) {
      setError(outcome.message)
      return
    }
    onClose()
  }

  const outstandingPreview =
    totalValue != null
      ? Math.max(0, totalValue - (form.amountPaidIdr.trim() && Number.isFinite(amountPaid) ? amountPaid : 0))
      : null

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Record PUD transaction"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">{isEditing ? 'EDIT THIRD-PARTY PROCUREMENT' : 'THIRD-PARTY PROCUREMENT'}</div>
            <h2>{isEditing ? 'Edit PUD transaction' : 'Record PUD transaction'}</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close PUD form">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          <div className="pud-banner">
            <Building2 size={16} />
            <div>
              <strong>Paid Upon Delivery (PUD)</strong>
              <p>
                A third-party purchase. This ledger is independent of the factory deposit balance —
                it never increases, decreases, or reconciles factory deposits or overloading.
              </p>
            </div>
          </div>

          <section className="shared-section">
            <div className="shared-section-head">
              <h3>Transaction information</h3>
              <span>Physical factory and purchasing company are stored separately</span>
            </div>
            <form id="pud-form" className="delivery-form" onSubmit={submit} noValidate>
              <label className="form-field">
                <span>Physical factory</span>
                <select
                  value={form.factoryId}
                  onChange={(event) => update({ factoryId: event.target.value })}
                  required
                >
                  <option value="">Select factory…</option>
                  {factories.map((factory) => (
                    <option key={factory.id} value={factory.id}>
                      {factory.name} · {factory.code}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Supplier / purchasing company</span>
                <input
                  type="text"
                  list="pud-supplier-options"
                  value={form.supplier}
                  onChange={(event) => update({ supplier: event.target.value })}
                  placeholder="e.g. Company B"
                />
                <datalist id="pud-supplier-options">
                  {supplierSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>

              <label className="form-field">
                <span>Purchase price (IDR/KG)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.priceIdrPerKg}
                  onChange={(event) => update({ priceIdrPerKg: event.target.value })}
                  placeholder="e.g. 1650"
                  required
                />
              </label>

              <label className="form-field">
                <span>Delivery quantity (KG)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.quantityKg}
                  onChange={(event) => update({ quantityKg: event.target.value })}
                  placeholder="e.g. 10000"
                  required
                />
              </label>

              <label className="form-field">
                <span>Delivery date</span>
                <input
                  type="date"
                  value={form.date}
                  onChange={(event) => update({ date: event.target.value })}
                  required
                />
              </label>

              <label className="form-field">
                <span>Payment status</span>
                <select
                  value={form.paymentStatus}
                  onChange={(event) =>
                    update({ paymentStatus: event.target.value as PudPaymentStatus })
                  }
                >
                  <option value="pending">Pending payment</option>
                  <option value="paid">Paid</option>
                </select>
              </label>

              <label className="form-field">
                <span>Amount paid (IDR, optional)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.amountPaidIdr}
                  onChange={(event) => update({ amountPaidIdr: event.target.value })}
                  placeholder={
                    form.paymentStatus === 'paid' ? 'Defaults to total value' : 'Partial payment'
                  }
                />
              </label>

              <label className="form-field form-field-wide">
                <span>Notes (optional)</span>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(event) => update({ notes: event.target.value })}
                  placeholder="Reference or remark"
                />
              </label>
            </form>
          </section>

          <div className="pud-summary">
            <div>
              <span>Total purchase value</span>
              <strong>{totalValue != null ? formatIdr(totalValue) : '—'}</strong>
            </div>
            <div>
              <span>Amount paid</span>
              <strong>{formatIdr(form.amountPaidIdr.trim() && Number.isFinite(amountPaid) ? amountPaid : 0)}</strong>
            </div>
            <div>
              <span>Outstanding</span>
              <strong>{outstandingPreview != null ? formatIdr(outstandingPreview) : '—'}</strong>
            </div>
          </div>

          {error ? (
            <InfoNote tone="danger">
              <AlertTriangle size={14} /> {error}
            </InfoNote>
          ) : null}
        </div>

        <footer className="modal-foot">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="pud-form">
            {isEditing ? 'Save changes' : 'Record PUD'}
          </Button>
        </footer>
      </div>
    </div>
  )
}