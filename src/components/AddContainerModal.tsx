import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Container as ContainerIcon, Hash, X } from 'lucide-react'
import type {
  Container,
  ContainerCondition,
  ContainerInput,
  Dataset,
  MasterDataResult,
  QuarantineStatus,
  TravelStatus,
} from '../types'
import { Button, InfoNote } from './ui'
import { SearchableSelect } from './SearchableSelect'
import { formatInteger } from '../lib/format'
import {
  CONDITION_OPTIONS,
  CUSTOM_PREFIX,
  QUARANTINE_STATUS_OPTIONS,
  TRAVEL_STATUS_OPTIONS,
  buildFullContainerNumber,
  isContainerComplete,
  sanitizePrefix,
  validateContainerParts,
} from '../lib/containerEngine'

interface AddContainerModalProps {
  dataset: Dataset
  open: boolean
  initial?: Container | null
  onClose: () => void
  onCreateContainer: (input: ContainerInput) => MasterDataResult
  onUpdateContainer: (id: string, input: ContainerInput, reason: string) => MasterDataResult
}

function currentMonthValue() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

interface FormState {
  expeditionId: string
  customPrefix: string
  containerNumber: string
  originId: string
  destination: string
  travelStatus: TravelStatus
  quarantineStatus: QuarantineStatus
  condition: ContainerCondition
  blNumber: string
  shipName: string
  finalQuantityKg: string
  operationalMonth: string
}

function emptyForm(dataset: Dataset): FormState {
  const firstExpedition = dataset.expeditions?.[0]
  return {
    expeditionId: firstExpedition?.id ?? CUSTOM_PREFIX,
    customPrefix: '',
    containerNumber: '',
    originId: '',
    destination: '',
    travelStatus: 'planned',
    quarantineStatus: 'not_yet',
    condition: 'stuffing',
    blNumber: '',
    shipName: '',
    finalQuantityKg: '',
    operationalMonth: currentMonthValue(),
  }
}

function formFromContainer(container: Container, dataset: Dataset): FormState {
  const expedition = dataset.expeditions?.find((item) => item.id === container.expeditionId)
  const isDefault = expedition && expedition.prefix.toUpperCase() === container.prefix.toUpperCase()
  // Older records may lack originId; fall back to matching the stored name.
  const resolvedOriginId =
    container.originId ||
    dataset.originRegions.find((item) => item.name === container.origin)?.id ||
    ''
  return {
    expeditionId: isDefault ? expedition!.id : CUSTOM_PREFIX,
    customPrefix: isDefault ? '' : container.prefix,
    containerNumber: container.containerNumber,
    originId: resolvedOriginId,
    destination: container.destination,
    travelStatus: container.travelStatus,
    quarantineStatus: container.quarantineStatus,
    condition: container.condition,
    blNumber: container.blNumber,
    shipName: container.shipName,
    finalQuantityKg: container.finalQuantityKg != null ? String(container.finalQuantityKg) : '',
    operationalMonth: container.operationalMonth,
  }
}

export function AddContainerModal({
  dataset,
  open,
  initial,
  onClose,
  onCreateContainer,
  onUpdateContainer,
}: AddContainerModalProps) {
  const isEditing = Boolean(initial)
  const [form, setForm] = useState<FormState>(() =>
    initial ? formFromContainer(initial, dataset) : emptyForm(dataset),
  )
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const expeditions = useMemo(
    () => [...(dataset.expeditions ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.expeditions],
  )

  // Active origins from Origin Master Data. When editing a record whose origin
  // has since been deactivated, keep it selectable so history stays editable.
  const originOptions = useMemo(() => {
    const active = dataset.originRegions
      .filter((item) => item.status !== 'inactive')
      .map((item) => ({ value: item.id, label: item.name, hint: item.code }))
    const currentId = initial?.originId
    if (currentId && !active.some((option) => option.value === currentId)) {
      const current = dataset.originRegions.find((item) => item.id === currentId)
      if (current) active.unshift({ value: current.id, label: current.name, hint: current.code })
    }
    return active.sort((a, b) => a.label.localeCompare(b.label))
  }, [dataset.originRegions, initial?.originId])

  useEffect(() => {
    if (!open) return
    setForm(initial ? formFromContainer(initial, dataset) : emptyForm(dataset))
    setReason('')
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial])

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

  const selectedExpedition = expeditions.find((item) => item.id === form.expeditionId)
  const usingCustom = form.expeditionId === CUSTOM_PREFIX || !selectedExpedition
  const prefix = usingCustom ? sanitizePrefix(form.customPrefix) : selectedExpedition!.prefix
  const preview = buildFullContainerNumber(prefix, form.containerNumber)
  const parsedFinalQty = Number(form.finalQuantityKg)
  const completionPreview = isContainerComplete({
    travelStatus: form.travelStatus,
    condition: form.condition,
  })

  const update = (patch: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...patch }))
    if (error) setError('')
  }

  const validate = (): string => {
    if (usingCustom && !sanitizePrefix(form.customPrefix)) {
      return 'Enter a custom container prefix.'
    }
    const parts = validateContainerParts(prefix, form.containerNumber)
    if (parts.error) return parts.error
    const duplicate = (dataset.containers ?? []).some(
      (container) =>
        container.fullContainerNumber.toUpperCase() === parts.fullContainerNumber &&
        container.id !== initial?.id,
    )
    if (duplicate) return `Container ${parts.fullContainerNumber} already exists.`
    if (!form.originId) return 'Select an origin.'
    if (!form.destination.trim()) return 'Destination is required.'
    if (!/^\d{4}-\d{2}$/.test(form.operationalMonth)) return 'Select a valid operational month.'
    if (
      form.finalQuantityKg.trim() &&
      (!Number.isFinite(parsedFinalQty) || parsedFinalQty < 0)
    ) {
      return 'Final quantity must be a positive number in KG.'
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
    const parts = validateContainerParts(prefix, form.containerNumber)
    const input: ContainerInput = {
      expeditionId: usingCustom ? CUSTOM_PREFIX : selectedExpedition!.id,
      customPrefix: usingCustom ? prefix : '',
      containerNumber: parts.containerNumber,
      originId: form.originId,
      destination: form.destination.trim(),
      travelStatus: form.travelStatus,
      quarantineStatus: form.quarantineStatus,
      condition: form.condition,
      blNumber: form.blNumber.trim(),
      shipName: form.shipName.trim(),
      finalQuantityKg: form.finalQuantityKg.trim() ? String(Math.round(parsedFinalQty)) : '',
      operationalMonth: form.operationalMonth,
    }
    const outcome = isEditing && initial
      ? onUpdateContainer(initial.id, input, reason)
      : onCreateContainer(input)
    if (!outcome.ok) {
      setError(outcome.message)
      return
    }
    onClose()
  }

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Edit container' : 'Add container'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">{isEditing ? 'EDIT CONTAINER' : 'NEW CONTAINER'}</div>
            <h2>{isEditing ? 'Edit container' : 'Add container'}</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close container form">
            <X size={18} />
          </Button>
        </header>

        <div className="modal-body">
          <section className="shared-section">
            <div className="shared-section-head">
              <h3>Shipment information</h3>
              <span>Register the container and its journey</span>
            </div>
            <form id="container-form" className="delivery-form" onSubmit={submit} noValidate>
              <label className="form-field">
                <span>Expedition</span>
                <select
                  value={form.expeditionId}
                  onChange={(event) => update({ expeditionId: event.target.value })}
                >
                  {expeditions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.prefix}
                    </option>
                  ))}
                  <option value={CUSTOM_PREFIX}>Other code / custom prefix…</option>
                </select>
              </label>

              {usingCustom ? (
                <label className="form-field">
                  <span>Custom prefix</span>
                  <input
                    type="text"
                    value={form.customPrefix}
                    onChange={(event) =>
                      update({ customPrefix: event.target.value.toUpperCase() })
                    }
                    placeholder="e.g. SPNU"
                    maxLength={4}
                  />
                </label>
              ) : (
                <label className="form-field">
                  <span>Container prefix</span>
                  <input type="text" value={prefix} readOnly className="is-readonly" />
                </label>
              )}

              <label className="form-field">
                <span>Container number</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.containerNumber}
                  onChange={(event) => update({ containerNumber: event.target.value })}
                  placeholder="e.g. 2870621"
                />
              </label>

              <div className="form-field container-preview-field">
                <span>Live preview</span>
                <div className="container-preview">
                  <Hash size={14} />
                  <strong>{preview || '—'}</strong>
                  {completionPreview ? <span className="container-preview-done">Will complete</span> : null}
                </div>
              </div>

              <div className="form-field">
                <span>Origin</span>
                <SearchableSelect
                  value={form.originId}
                  onChange={(value) => update({ originId: value })}
                  options={originOptions}
                  placeholder="Select an origin…"
                  ariaLabel="Origin"
                />
              </div>

              <label className="form-field">
                <span>Destination</span>
                <input
                  type="text"
                  value={form.destination}
                  onChange={(event) => update({ destination: event.target.value })}
                  placeholder="e.g. SURABAYA"
                />
              </label>

              <label className="form-field">
                <span>Travel status</span>
                <select
                  value={form.travelStatus}
                  onChange={(event) =>
                    update({ travelStatus: event.target.value as TravelStatus })
                  }
                >
                  {TRAVEL_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Quarantine status</span>
                <select
                  value={form.quarantineStatus}
                  onChange={(event) =>
                    update({ quarantineStatus: event.target.value as QuarantineStatus })
                  }
                >
                  {QUARANTINE_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Container condition</span>
                <select
                  value={form.condition}
                  onChange={(event) =>
                    update({ condition: event.target.value as ContainerCondition })
                  }
                >
                  {CONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>BL number</span>
                <input
                  type="text"
                  value={form.blNumber}
                  onChange={(event) => update({ blNumber: event.target.value })}
                  placeholder="e.g. BL2026110001"
                />
              </label>

              <label className="form-field">
                <span>Ship name</span>
                <input
                  type="text"
                  value={form.shipName}
                  onChange={(event) => update({ shipName: event.target.value })}
                  placeholder="e.g. KM BBM 07"
                />
              </label>

              <label className="form-field">
                <span>Final quantity (KG)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.finalQuantityKg}
                  onChange={(event) => update({ finalQuantityKg: event.target.value })}
                  placeholder="e.g. 19800"
                />
              </label>

              <label className="form-field">
                <span>Operational month</span>
                <input
                  type="month"
                  value={form.operationalMonth}
                  onChange={(event) => update({ operationalMonth: event.target.value })}
                  required
                />
              </label>

              {isEditing ? (
                <label className="form-field form-field-wide">
                  <span>Reason for change (optional)</span>
                  <input
                    type="text"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Recorded in the status history"
                  />
                </label>
              ) : null}
            </form>
          </section>

          <div className="container-form-summary">
            <div>
              <span>Final quantity</span>
              <strong>
                {form.finalQuantityKg.trim() && Number.isFinite(parsedFinalQty)
                  ? `${formatInteger(parsedFinalQty)} KG`
                  : '—'}
              </strong>
            </div>
            <div>
              <span>Completion outlook</span>
              <strong>{completionPreview ? 'Completes on save' : 'Carries forward until complete'}</strong>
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
          <Button variant="primary" type="submit" form="container-form">
            <ContainerIcon size={15} />
            {isEditing ? 'Save changes' : 'Add container'}
          </Button>
        </footer>
      </div>
    </div>
  )
}