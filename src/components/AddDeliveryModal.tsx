import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Hash, PackageCheck, Plus, Trash2, X } from 'lucide-react'
import type { Dataset, Delivery } from '../types'
import { Button, InfoNote } from './ui'
import {
  formatInteger,
  formatNumber,
  isoWeek,
  todayISO,
  weekOfMonth,
} from '../lib/format'
import {
  COMMODITY_CODES,
  PRIMARY_COMMODITY,
  allocateDeliveryReferences,
  buildDeliveryCode,
  peekNextSequence,
} from '../lib/referenceCode'

interface AddDeliveryModalProps {
  dataset: Dataset
  open: boolean
  onClose: () => void
  onCreateDeliveries: (deliveries: Delivery[]) => void
}

function makeId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

interface TruckEntry {
  id: string
  plate: string
  quantity: string
}

interface SharedForm {
  commodityCode: string
  factoryId: string
  buyerId: string
  originId: string
  vehicleCode: string
  date: string
}

const emptyShared = (): SharedForm => ({
  commodityCode: PRIMARY_COMMODITY,
  factoryId: '',
  buyerId: '',
  originId: '',
  vehicleCode: '',
  date: todayISO(),
})

const newTruck = (): TruckEntry => ({ id: makeId('truck'), plate: '', quantity: '' })

export function AddDeliveryModal({
  dataset,
  open,
  onClose,
  onCreateDeliveries,
}: AddDeliveryModalProps) {
  const [form, setForm] = useState<SharedForm>(emptyShared)
  const [trucks, setTrucks] = useState<TruckEntry[]>(() => [newTruck()])
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const savingRef = useRef(false)

  const activeFactories = useMemo(
    () =>
      dataset.factories
        .filter((factory) => factory.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.factories],
  )
  const activeBuyers = useMemo(
    () =>
      dataset.buyers
        .filter((buyer) => buyer.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.buyers],
  )
  const origins = useMemo(
    () => [...dataset.originRegions].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.originRegions],
  )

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

  const factory = activeFactories.find((item) => item.id === form.factoryId)
  const buyer = activeBuyers.find((item) => item.id === form.buyerId)
  const origin = origins.find((item) => item.id === form.originId)

  const baseSequence = peekNextSequence(dataset, PRIMARY_COMMODITY)
  const previewCodeAt = (index: number) =>
    buildDeliveryCode({
      sequence: baseSequence + index,
      factoryCode: factory?.code ?? '',
      vehicleCode: form.vehicleCode,
      originCode: origin?.code ?? '',
      date: form.date,
    })

  const totalQuantity = trucks.reduce((sum, truck) => {
    const value = Number(truck.quantity)
    return Number.isFinite(value) && value > 0 ? sum + value : sum
  }, 0)
  const averageQuantity = trucks.length ? totalQuantity / trucks.length : 0

  const update = (patch: Partial<SharedForm>) => {
    setForm((current) => ({ ...current, ...patch }))
    if (error) setError('')
  }

  const updateTruck = (id: string, patch: Partial<TruckEntry>) => {
    setTrucks((current) =>
      current.map((truck) => (truck.id === id ? { ...truck, ...patch } : truck)),
    )
    if (error) setError('')
  }

  const addTruck = () => setTrucks((current) => [...current, newTruck()])
  const removeTruck = (id: string) =>
    setTrucks((current) =>
      current.length <= 1 ? current : current.filter((truck) => truck.id !== id),
    )

  const validate = () => {
    if (!form.commodityCode) return 'Commodity is required.'
    if (!factory) return 'Select a factory.'
    if (!buyer) return 'Select a buyer.'
    if (!origin) return 'Select an origin.'
    if (!form.vehicleCode.trim()) return 'Vehicle code is required.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(Date.parse(form.date))) {
      return 'Enter a valid delivery date.'
    }
    if (!trucks.length) return 'Add at least one truck entry.'
    for (let index = 0; index < trucks.length; index += 1) {
      const truck = trucks[index]
      if (!truck.plate.trim()) {
        return `Truck ${index + 1}: plate number is required.`
      }
      const quantity = Number(truck.quantity)
      if (!truck.quantity.trim() || !Number.isFinite(quantity) || quantity <= 0) {
        return `Truck ${index + 1}: delivered quantity must be a positive number in KG.`
      }
    }
    return ''
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (savingRef.current) return
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    if (!factory || !buyer || !origin) return

    savingRef.current = true
    setIsSaving(true)
    setError('')
    try {
      const parts = {
        factoryCode: factory.code,
        vehicleCode: form.vehicleCode.trim(),
        originCode: origin.code,
        date: form.date,
      }
      const allocated = await allocateDeliveryReferences(dataset, parts, trucks.length)

      const existingCodes = new Set(
        dataset.deliveries.map((delivery) => delivery.deliveryCode ?? delivery.referenceNo),
      )
      const batchCodes = new Set<string>()
      for (const result of allocated) {
        if (existingCodes.has(result.code) || batchCodes.has(result.code)) {
          setError(`Reference code ${result.code} already exists. No records were saved.`)
          return
        }
        batchCodes.add(result.code)
      }

      const now = new Date().toISOString()
      const deliveries: Delivery[] = trucks.map((truck, index) => {
        const result = allocated[index]
        const quantityMt = Number((Number(truck.quantity) / 1000).toFixed(6))
        const plate = truck.plate.trim()
        return {
          id: makeId('delivery'),
          referenceNo: result.code,
          deliveryCode: result.code,
          sequenceNumber: result.sequence,
          commodityCode: form.commodityCode,
          date: form.date,
          year: Number(form.date.slice(0, 4)),
          month: form.date.slice(0, 7),
          week: isoWeek(form.date),
          weekOfMonth: weekOfMonth(form.date),
          factoryId: factory.id,
          factory: factory.name,
          buyerId: buyer.id,
          buyer: buyer.name,
          supplierId: `supplier-${slug(factory.name)}`,
          supplier: factory.name,
          originId: origin.id,
          originCode: origin.code,
          origin: origin.name,
          destination: 'Harbor / Jetty (Container)',
          truckPlate: plate,
          vehicleCode: form.vehicleCode.trim(),
          quantityMt,
          quantityKg: Number(truck.quantity),
          orderedQtyMt: quantityMt,
          dispatchedQtyMt: quantityMt,
          receivedQtyMt: quantityMt,
          acceptedQtyMt: quantityMt,
          status: 'delivered',
          purchasePriceIdrPerMt: null,
          salesPriceIdrPerMt: null,
          truckingCostIdr: null,
          operationalCostIdr: null,
          notes: null,
          source: 'manual',
          createdAt: now,
          updatedAt: now,
        }
      })

      onCreateDeliveries(deliveries)
      setForm(emptyShared())
      setTrucks([newTruck()])
      onClose()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Unknown error'
      setError(`Could not save the deliveries. ${message}`)
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
  }

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Add delivery"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">NEW DELIVERY</div>
            <h2>Add delivery</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close add delivery">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          <section className="shared-section">
            <div className="shared-section-head">
              <h3>Delivery information</h3>
              <span>Applies to every truck below</span>
            </div>
            <form id="add-delivery-form" className="delivery-form" onSubmit={submit} noValidate>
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
            </form>
          </section>

          <section className="truck-section">
            <div className="truck-section-head">
              <h3>Truck delivery entries</h3>
              <span>{trucks.length} truck{trucks.length === 1 ? '' : 's'}</span>
            </div>

            <div className="truck-list">
              {trucks.map((truck, index) => (
                <div className="truck-entry" key={truck.id}>
                  <div className="truck-entry-head">
                    <span className="truck-seq">Truck {index + 1}</span>
                    <span className="truck-entry-code">
                      <Hash size={11} />
                      {previewCodeAt(index)}
                    </span>
                    <button
                      type="button"
                      className="truck-remove"
                      onClick={() => removeTruck(truck.id)}
                      disabled={trucks.length <= 1}
                      aria-label={`Remove truck ${index + 1}`}
                      title={trucks.length <= 1 ? 'At least one truck is required' : 'Remove truck'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="truck-entry-fields">
                    <label className="form-field">
                      <span>Plate number</span>
                      <input
                        type="text"
                        value={truck.plate}
                        onChange={(event) =>
                          updateTruck(truck.id, { plate: event.target.value })
                        }
                        placeholder="e.g. KH 8372 PA"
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
                        value={truck.quantity}
                        onChange={(event) =>
                          updateTruck(truck.id, { quantity: event.target.value })
                        }
                        placeholder="e.g. 7970"
                        required
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <Button variant="secondary" size="sm" onClick={addTruck} className="add-truck-btn">
              <Plus size={14} />
              Add another truck
            </Button>

            <div className="truck-summary">
              <div className="truck-summary-item">
                <span>Total trucks</span>
                <strong>{formatInteger(trucks.length)}</strong>
              </div>
              <div className="truck-summary-item">
                <span>Total quantity</span>
                <strong>{formatInteger(totalQuantity)} KG</strong>
              </div>
              <div className="truck-summary-item">
                <span>Average per truck</span>
                <strong>{formatNumber(averageQuantity, 2)} KG</strong>
              </div>
            </div>
          </section>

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
          <Button
            variant="primary"
            type="submit"
            form="add-delivery-form"
            disabled={isSaving}
          >
            <PackageCheck size={15} />
            {isSaving ? 'Saving…' : 'Save all deliveries'}
          </Button>
        </footer>
      </div>
    </div>
  )
}