import type { Dataset, Delivery } from '../types'

export const COMPANY_CODE = 'BBM'

export const PRIMARY_COMMODITY = 'PKS'

export const COMMODITY_CODES: Record<string, string> = {
  PKS: 'Palm Kernel Shell',
  PKE: 'Palm Kernel Expeller',
  COL: 'Coal',
  CHR: 'Charcoal',
}

const SEQUENCE_STORAGE_KEY = 'bbm-pks-bi-sequence-v1'
const SEQUENCE_LOCK_NAME = 'bbm-pks-bi-sequence-lock'

type SequenceStore = Record<string, number>

function readSequenceStore(): SequenceStore {
  try {
    const raw = localStorage.getItem(SEQUENCE_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    return parsed as SequenceStore
  } catch {
    return {}
  }
}

function writeSequenceStore(store: SequenceStore) {
  localStorage.setItem(SEQUENCE_STORAGE_KEY, JSON.stringify(store))
}

function sanitizeSegment(value: string | null | undefined) {
  return (value ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function formatSequence(sequence: number) {
  return String(sequence).padStart(4, '0')
}

/**
 * Formats an ISO date (YYYY-MM-DD) into the DDMMYY segment used by the code.
 * The date string is parsed component-wise so the result is stable regardless
 * of the runtime timezone.
 */
export function formatDeliveryDateCode(date: string | null | undefined) {
  if (!date) return '000000'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date.trim())
  if (!match) return '000000'
  const [, year, month, day] = match
  return `${day}${month}${year.slice(-2)}`
}

export interface DeliveryCodeParts {
  sequence: number
  factoryCode: string
  vehicleCode: string
  originCode: string
  date: string
}

export function buildDeliveryCode(parts: DeliveryCodeParts) {
  return [
    COMPANY_CODE,
    PRIMARY_COMMODITY,
    formatSequence(parts.sequence),
    sanitizeSegment(parts.factoryCode) || 'FAC',
    sanitizeSegment(parts.vehicleCode) || 'VEH',
    sanitizeSegment(parts.originCode) || 'ORG',
    formatDeliveryDateCode(parts.date),
  ].join('-')
}

/** Effective reference code for a record: the standardized code, else the legacy reference. */
export function getDeliveryCode(delivery: Delivery) {
  return delivery.deliveryCode ?? delivery.referenceNo
}

function maxExistingSequence(dataset: Dataset, commodityCode: string) {
  let max = 0
  for (const delivery of dataset.deliveries) {
    const commodity = delivery.commodityCode
    if (commodity && commodity !== commodityCode) continue
    if (typeof delivery.sequenceNumber === 'number' && delivery.sequenceNumber > max) {
      max = delivery.sequenceNumber
    }
  }
  return max
}

/** The sequence a new delivery would receive. Does not mutate any state. */
export function peekNextSequence(dataset: Dataset, commodityCode = PRIMARY_COMMODITY) {
  const stored = readSequenceStore()[commodityCode] ?? 0
  return Math.max(stored, maxExistingSequence(dataset, commodityCode)) + 1
}

/** Provisional code shown in the form preview. Confirmed on save. */
export function peekDeliveryCode(
  dataset: Dataset,
  parts: Omit<DeliveryCodeParts, 'sequence'>,
) {
  return buildDeliveryCode({
    ...parts,
    sequence: peekNextSequence(dataset, PRIMARY_COMMODITY),
  })
}

export interface AllocateResult {
  sequence: number
  code: string
}

async function withSequenceLock<T>(fn: () => T): Promise<T> {
  const hasLocks =
    typeof navigator !== 'undefined' &&
    typeof navigator.locks?.request === 'function'
  if (hasLocks) {
    const holder: { value?: T } = {}
    await navigator.locks.request(SEQUENCE_LOCK_NAME, { mode: 'exclusive' }, () => {
      holder.value = fn()
    })
    return holder.value as T
  }
  return fn()
}

/**
 * Atomically allocates a contiguous block of `count` global sequence numbers
 * and builds one delivery reference code per truck. The whole block is
 * reserved under a single exclusive lock and persisted with one write, so a
 * multi-truck submission can never hand out duplicate codes even when several
 * users submit concurrently. The counter is monotonic and independent of the
 * current rows, so deleted deliveries never free a number.
 */
export async function allocateDeliveryReferences(
  dataset: Dataset,
  parts: Omit<DeliveryCodeParts, 'sequence'>,
  count: number,
): Promise<AllocateResult[]> {
  const total = Math.max(1, Math.floor(count))
  const compute = (): AllocateResult[] => {
    const store = readSequenceStore()
    const stored = store[PRIMARY_COMMODITY] ?? 0
    const existing = maxExistingSequence(dataset, PRIMARY_COMMODITY)
    const base = Math.max(stored, existing)
    const results: AllocateResult[] = []
    for (let offset = 1; offset <= total; offset += 1) {
      const sequence = base + offset
      results.push({ sequence, code: buildDeliveryCode({ ...parts, sequence }) })
    }
    store[PRIMARY_COMMODITY] = base + total
    writeSequenceStore(store)
    return results
  }
  return withSequenceLock(compute)
}

export async function allocateDeliveryReference(
  dataset: Dataset,
  parts: Omit<DeliveryCodeParts, 'sequence'>,
): Promise<AllocateResult> {
  const [result] = await allocateDeliveryReferences(dataset, parts, 1)
  return result
}

/* ------------------------------------------------------------------ *
 * Delivery Recap Synchronization
 * ------------------------------------------------------------------ */
/** Result of synchronizing delivery reference codes across the dataset. */
export interface SyncResult {
  dataset: Dataset
  synced: number
  /** New max sequence after backfill (used to advance the sequence counter). */
  newMaxSequence: number
}

/**
 * Ensures every delivery has a consistent deliveryCode / referenceNo /
 * sequenceNumber triplet:
 * - deliveryCode null + referenceNo set   → backfill deliveryCode from referenceNo
 * - deliveryCode set + referenceNo mismatch → sync referenceNo to deliveryCode
 * - both missing                            → generate a new code from delivery parts
 * - sequenceNumber null                     → extract from deliveryCode or set to max+1
 *
 * The sequence counter is advanced to cover any newly allocated sequences so
 * future allocations never collide with backfilled records.
 */
export function synchronizeDeliveryCodes(dataset: Dataset): SyncResult {
  let synced = 0
  let maxSequence = 0

  // First pass: determine max sequence from existing records.
  for (const d of dataset.deliveries) {
    if (typeof d.sequenceNumber === 'number' && d.sequenceNumber > maxSequence) {
      maxSequence = d.sequenceNumber
    }
  }

  const deliveries = dataset.deliveries.map((delivery) => {
    let code = delivery.deliveryCode
    let reference = delivery.referenceNo
    let sequence = delivery.sequenceNumber
    let changed = false

    // Determine the canonical code: deliveryCode takes precedence, else referenceNo.
    if (code) {
      if (reference !== code) {
        reference = code
        changed = true
      }
    } else if (reference) {
      code = reference
      changed = true
    } else {
      // Both missing: generate a new code.
      maxSequence += 1
      sequence = maxSequence
      code = buildDeliveryCode({
        sequence,
        factoryCode: delivery.factory,
        vehicleCode: delivery.vehicleCode ?? '',
        originCode: delivery.originCode,
        date: delivery.date,
      })
      reference = code
      changed = true
    }

    // Extract sequence from code if missing.
    if (sequence == null) {
      const match = /^BBM-PKS-(\d+)-/.exec(code)
      if (match) {
        sequence = Number(match[1])
        changed = true
      }
    }
    if (typeof sequence === 'number' && sequence > maxSequence) {
      maxSequence = sequence
    }

    if (changed) {
      synced += 1
      return {
        ...delivery,
        deliveryCode: code,
        referenceNo: reference,
        sequenceNumber: sequence,
      }
    }
    return delivery
  })

  return {
    dataset: { ...dataset, deliveries },
    synced,
    newMaxSequence: maxSequence,
  }
}