import type {
  Container,
  ContainerCondition,
  ContainerQuickFilter,
  QuarantineStatus,
  TravelStatus,
} from '../types'

/**
 * ============================================================================
 * CONTAINER MANAGEMENT ENGINE (pure, node-testable)
 * ----------------------------------------------------------------------------
 * Business rules implemented here:
 *   • A container is COMPLETE only when Travel = Arrived AND Condition =
 *     Completed. Only then does it stop carrying forward.
 *   • Monthly active view is derived dynamically from `operationalMonth` and
 *     `completionDate` — containers are never duplicated into a new month.
 *   • `operationalMonth` is the original registration month and never changes.
 * ========================================================================== */

/** Sentinel value for the "Other / custom prefix" option in the UI. */
export const CUSTOM_PREFIX = '__custom__'

export const TRAVEL_STATUS_OPTIONS: Array<{ value: TravelStatus; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'on_board', label: 'On Board' },
  { value: 'arrived', label: 'Arrived' },
]

export const QUARANTINE_STATUS_OPTIONS: Array<{ value: QuarantineStatus; label: string }> = [
  { value: 'done', label: 'Done' },
  { value: 'not_yet', label: 'Not Yet' },
  { value: 'submitting', label: 'Submitting' },
  { value: 'by_agent', label: 'By Agent' },
]

export const CONDITION_OPTIONS: Array<{ value: ContainerCondition; label: string }> = [
  { value: 'stuffing', label: 'Stuffing' },
  { value: 'full', label: 'Full' },
  { value: 'completed', label: 'Completed' },
]

export function travelStatusLabel(status: TravelStatus) {
  return TRAVEL_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status
}

export function quarantineStatusLabel(status: QuarantineStatus) {
  return QUARANTINE_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status
}

export function conditionLabel(condition: ContainerCondition) {
  return CONDITION_OPTIONS.find((option) => option.value === condition)?.label ?? condition
}

/** Upper-cases a prefix and strips anything that is not a letter. */
export function sanitizePrefix(prefix: string | null | undefined): string {
  return (prefix ?? '').toUpperCase().replace(/[^A-Z]/g, '')
}

/** Keeps only digits, preserving leading zeros exactly as typed. */
export function normalizeContainerNumber(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\D/g, '')
}

/** Builds the full container number from prefix + numeric portion. */
export function buildFullContainerNumber(
  prefix: string | null | undefined,
  containerNumber: string | null | undefined,
): string {
  return `${sanitizePrefix(prefix)}${normalizeContainerNumber(containerNumber)}`
}

export interface ContainerValidation {
  prefix: string
  containerNumber: string
  fullContainerNumber: string
  error: string
}

/**
 * Validates the prefix + numeric portion and returns the normalized parts plus
 * a human-readable error (empty string when valid). Uniqueness is checked by the
 * caller against existing records.
 */
export function validateContainerParts(
  prefix: string | null | undefined,
  containerNumber: string | null | undefined,
): ContainerValidation {
  const cleanPrefix = sanitizePrefix(prefix)
  // Validate the raw numeric portion (do not silently strip letters) so user
  // typos surface, while still preserving leading zeros.
  const cleanNumber = (containerNumber ?? '').trim()
  const fullContainerNumber = `${cleanPrefix}${cleanNumber}`

  if (!cleanPrefix) {
    return { prefix: cleanPrefix, containerNumber: cleanNumber, fullContainerNumber, error: 'Container prefix is required.' }
  }
  if (!/^[A-Z]{2,4}$/.test(cleanPrefix)) {
    return {
      prefix: cleanPrefix,
      containerNumber: cleanNumber,
      fullContainerNumber,
      error: 'Container prefix must be 2–4 letters (e.g. SPNU).',
    }
  }
  if (!/^\d{6,10}$/.test(cleanNumber)) {
    return {
      prefix: cleanPrefix,
      containerNumber: cleanNumber,
      fullContainerNumber,
      error: 'Container number must be 6–10 digits (numbers only, e.g. 2870621).',
    }
  }
  return { prefix: cleanPrefix, containerNumber: cleanNumber, fullContainerNumber, error: '' }
}

/** A container is complete only when it has Arrived AND its condition is Completed. */
export function isContainerComplete(
  container: Pick<Container, 'travelStatus' | 'condition'>,
): boolean {
  return container.travelStatus === 'arrived' && container.condition === 'completed'
}

/**
 * Whether a container belongs in the active view for `month` (YYYY-MM).
 *
 *  • Not active before its operational month.
 *  • Once completed, active only through the month it completed in; it drops
 *    out of later months' active views but stays in history.
 */
export function isActiveInMonth(container: Container, month: string): boolean {
  if (!month) return true
  if (container.operationalMonth > month) return false
  if (container.completionDate) {
    const completedMonth = container.completionDate.slice(0, 7)
    if (completedMonth < month) return false
  }
  return true
}

export type ContainerMonthTag = 'new' | 'carried'

/** Distinguishes containers first registered in `month` from those carried forward. */
export function containerMonthTag(container: Container, month: string): ContainerMonthTag {
  return container.operationalMonth === month ? 'new' : 'carried'
}

export interface ContainerMonthFilters {
  month: string
  quick?: ContainerQuickFilter
  expeditionId?: string
  travelStatus?: TravelStatus | ''
  quarantineStatus?: QuarantineStatus | ''
  condition?: ContainerCondition | ''
  search?: string
}

/** Applies every month-view filter and returns the containers to display. */
export function selectMonthView(
  containers: Container[],
  filters: ContainerMonthFilters,
): Container[] {
  const search = (filters.search ?? '').trim().toLowerCase()
  return containers.filter((container) => {
    if (!isActiveInMonth(container, filters.month)) return false
    if (filters.expeditionId && container.expeditionId !== filters.expeditionId) return false
    if (filters.travelStatus && container.travelStatus !== filters.travelStatus) return false
    if (filters.quarantineStatus && container.quarantineStatus !== filters.quarantineStatus)
      return false
    if (filters.condition && container.condition !== filters.condition) return false

    const complete = isContainerComplete(container)
    const tag = containerMonthTag(container, filters.month)
    switch (filters.quick ?? 'all') {
      case 'new':
        if (tag !== 'new') return false
        break
      case 'carried':
        if (tag !== 'carried') return false
        break
      case 'completed':
        if (!complete) return false
        break
      case 'pending':
        if (complete) return false
        break
      default:
        break
    }

    if (search) {
      const haystack = [
        container.fullContainerNumber,
        container.prefix,
        container.containerNumber,
        container.expedition,
        container.blNumber,
        container.shipName,
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(search)) return false
    }
    return true
  })
}

export interface ContainerSummary {
  total: number
  planned: number
  onBoard: number
  arrived: number
  pendingQuarantine: number
  completed: number
  totalFinalQuantityKg: number
}

/**
 * KPI summary for a set of (already month/filter-scoped) containers. Containers
 * are unique records, so carried-forward containers are never double-counted.
 */
export function summarizeContainers(containers: Container[]): ContainerSummary {
  const summary: ContainerSummary = {
    total: containers.length,
    planned: 0,
    onBoard: 0,
    arrived: 0,
    pendingQuarantine: 0,
    completed: 0,
    totalFinalQuantityKg: 0,
  }
  for (const container of containers) {
    if (container.travelStatus === 'planned') summary.planned += 1
    else if (container.travelStatus === 'on_board') summary.onBoard += 1
    else if (container.travelStatus === 'arrived') summary.arrived += 1

    if (container.quarantineStatus !== 'done') summary.pendingQuarantine += 1
    if (isContainerComplete(container)) summary.completed += 1
    if (container.finalQuantityKg != null && Number.isFinite(container.finalQuantityKg)) {
      summary.totalFinalQuantityKg += container.finalQuantityKg
    }
  }
  return summary
}

/** Current month as YYYY-MM in the host timezone. */
export function currentMonthKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

/** Human label for a YYYY-MM month key, e.g. "November 2026". */
export function monthKeyLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const [, year, month] = match
  const date = new Date(Number(year), Number(month) - 1, 1)
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
}

/** Shifts a YYYY-MM key by `delta` months. */
export function shiftMonth(monthKey: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const [, year, month] = match
  const date = new Date(Number(year), Number(month) - 1 + delta, 1)
  return currentMonthKey(date)
}