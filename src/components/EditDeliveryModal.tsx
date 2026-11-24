import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Hash, Save, X } from 'lucide-react'
import type { Dataset, Delivery, DeliveryEditInput, MasterDataResult } from '../types'
import { Button, InfoNote } from './ui'
import { COMMODITY_CODES, PRIMARY_COMMODITY, getDeliveryCode } from '../lib/referenceCode'

interface EditDeliveryModalProps {
  dataset: Dataset
  delivery: Delivery | null
  open: boolean
  onClose: () => void
  onSave: (id: string, input: DeliveryEditInput, reason: string) => MasterDataResult
}

interface EditForm {
  commodityCode: string
  factoryId: string
  buyerId: string
  supplier: string
  originId: string
  destination: string
  truckPlate: string
  vehicleCode: string
  date: string
  quantity: string
  notes: string
  reason: string
}

function formFromDelivery(delivery: Delivery): EditForm {
  return {
    commodityCode: delivery.commodityCode ?? PRIMARY_COMMODITY,
    factoryId: delivery.factoryId,
    buyerId: delivery.buyerId,
    supplier: delivery.supplier,
    originId: delivery.originId,
    destination: delivery.destination,
    truckPlate: delivery.truckPlate,
    vehicleCode: delivery.vehicleCode ?? '',
    date: delivery.date,
    quantity: String(Math.round((delivery.quantityKg ?? delivery.quantityMt * 1000) || 0)),
    notes: delivery.notes ?? '',
    reason: '',
  }
}

export function EditDeliveryModal({
  dataset,
  delivery,
  open,
  onClose,
  onSave,
}: EditDeliveryModalProps) {
  const [form, setForm] = useState<EditForm | null>(null)
  const [baseline, setBaseline] = useState<string>('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const savingRef = useRef(false)

  const activeFactories = useMemo(
    () =>
      [...dataset.factories].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.factories],
  )
  const activeBuyers = useMemo(
    () => [...dataset.buyers].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.buyers],
  )
  const origins = useMemo(
    () => [...dataset.originRegions].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.originRegions],
  )

  useEffect(() => {
    if (!open || !delivery) return
    const initial = formFromDelivery(delivery)
    setForm(initial)
    setBaseline(JSON.stringify(initial))
    setError('')
    setIsSaving(false)
    savingRef.current = false
  }, [open, delivery])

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

  if (!open || !delivery || !form) return null

  const code = getDeliveryCode(delivery)
  const dirty = JSON.stringify(form) !== baseline

  const requestClose = () => {
    if (isSaving) return
    if (dirty) {
      const confirmed = window.confirm(
        'Discard unsaved changes to this delivery? Your edits will be lost.',
      )
      if (!confirmed) return
    }
    onClose()
  }

  const update = (patch: Partial<EditForm>) => {
    setForm((current) => (current ? { ...current, ...patch } : current))
    if (error) setError('')
  }

  const validate = () => {
    if (!form.commodityCode) return 'Commodity is required.'
    if (!form.factoryId) return 'Select a factory.'
    if (!form.buyerId) return 'Select a buyer.'
    if (!form.originId) return 'Select an origin.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(Date.parse(form.date))) {
      return 'Enter a valid delivery date.'
    }
    if (!form.truckPlate.trim()) return 'Plate number is required.'
    if (!form.vehicleCode.trim()) return 'Vehicle code is required.'
    const quantity = Number(form.quantity)
    if (!form.quantity.trim() || !Number.isFinite(quantity) || quantity <= 0) {
      return 'Delivered quantity must be a positive number in KG.'
    }
    return ''
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (savingRef.current) return
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    savingRef.current = true
    setIsSaving(true)
    setError('')
    try {
      const input: DeliveryEditInput = {
        commodityCode: form.commodityCode,
        factoryId: form.factoryId,
        buyerId: form.buyerId,
        supplier: form.supplier,
        originId: form.originId,
        destination: form.destination,
        truckPlate: form.truckPlate,
        vehicleCode: form.vehicleCode,
        date: form.date,
        quantityKg: form.quantity,
        notes: form.notes,
      }
      const result = onSave(delivery.id, input, form.reason)
      if (!result.ok) {
        setError(result.message)
        return
      }
      onClose()
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
  }

  return (
    <div className="modal-layer" role="presentation" onMouseDown={requestClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Edit delivery"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">EDIT DELIVERY</div>
            <h2>Edit delivery</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={requestClose} aria-label="Close edit delivery">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          <div className="ref-preview">
            <div className="ref-preview-label">
              <Hash size={13} />
              Reference code · permanent
            </div>
            <strong className="ref-preview-code">{code}</strong>
            <small>
              The reference code and sequence number never change when a delivery is edited.
            </small>
          </div>

          <form id="edit-delivery-form" className="delivery-form" onSubmit={submit} noValidate>
            <label className="form-field">
              <span>Commodity</span>
              <select
                value={form.commodityCode}
                onChange={(event) => update({ commodityCode: event.target.value })}
              >
                {Object.entries(COMMODITY_CODES).map(([code, name]) => (
                  <option key={code} value={code} disabled={code !== PRIMARY_COMMODITY}>
                    {code} — {name}
                    {code !== PRIMARY_COMMODITY ? ' (soon)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Factory</span>
              <select
                value={form.factoryId}
                onChange={(event) => update({ factoryId: event.target.value })}
                required
              >
                <option value="">Select factory…</option>
                {activeFactories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.code}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Buyer</span>
              <select
                value={form.buyerId}
                onChange={(event) => update({ buyerId: event.target.value })}
                required
              >
                <option value="">Select buyer…</option>
                {activeBuyers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.code}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Supplier</span>
              <input
                type="text"
                value={form.supplier}
                onChange={(event) => update({ supplier: event.target.value })}
                placeholder="Supplier name"
              />
            </label>

            <label className="form-field">
              <span>Origin</span>
              <select
                value={form.originId}
                onChange={(event) => update({ originId: event.target.value })}
                required
              >
                <option value="">Select origin…</option>
                {origins.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.code}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Destination</span>
              <input
                type="text"
                value={form.destination}
                onChange={(event) => update({ destination: event.target.value })}
                placeholder="Destination"
              />
            </label>

            <label className="form-field">
              <span>Plate number</span>
              <input
                type="text"
                value={form.truckPlate}
                onChange={(event) => update({ truckPlate: event.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>Vehicle code</span>
              <input
                type="text"
                value={form.vehicleCode}
                onChange={(event) => update({ vehicleCode: event.target.value })}
                placeholder="e.g. VEH-001"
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
              <span>Delivered quantity (KG)</span>
              <input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={form.quantity}
                onChange={(event) => update({ quantity: event.target.value })}
                required
              />
            </label>

            <label className="form-field form-field-full">
              <span>Notes</span>
              <textarea
                value={form.notes}
                onChange={(event) => update({ notes: event.target.value })}
                rows={2}
                placeholder="Optional note"
              />
            </label>

            <label className="form-field form-field-full">
              <span>Reason for editing (optional)</span>
              <input
                type="text"
                value={form.reason}
                onChange={(event) => update({ reason: event.target.value })}
                placeholder="e.g. correcting buyer entry"
              />
            </label>

            {error ? (
              <div className="form-field-full">
                <InfoNote tone="danger">
                  <AlertTriangle size={14} /> {error}
                </InfoNote>
              </div>
            ) : null}
          </form>
        </div>

        <footer className="modal-foot">
          <Button variant="ghost" onClick={requestClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="edit-delivery-form"
            disabled={isSaving}
          >
            <Save size={15} />
            {isSaving ? 'Saving…' : 'Save changes'}
          </Button>
        </footer>
      </div>
    </div>
  )
}