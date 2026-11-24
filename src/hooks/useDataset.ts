import { useCallback, useEffect, useState } from 'react'
import type { Dataset, Expedition } from '../types'
import snapshot from '../data/reference-snapshot.json'
import { importDeliveriesFromFile } from '../lib/importData'
import { synchronizeDeliveryCodes } from '../lib/referenceCode'

const STORAGE_KEY = 'bbm-pks-bi-dataset-v1'
const SEQUENCE_STORAGE_KEY = 'bbm-pks-bi-sequence-v1'

/** Delivery-dependent collections that are cleared by a clean delivery start,
 * while master data, deposits, PUD, containers and other modules are preserved. */
const DELIVERY_DEPENDENT_FACTORY_TX_TYPES = new Set(['delivery_deduction'])

const DEFAULT_EXPEDITIONS: Expedition[] = [
  { id: 'exp-salam-pacific', name: 'Salam Pacific', prefix: 'SPNU' },
]

/** Ensures container-management collections exist, seeding the default expedition. */
function withContainerDefaults(dataset: Dataset): Dataset {
  return {
    ...dataset,
    expeditions: dataset.expeditions ?? DEFAULT_EXPEDITIONS,
    containers: dataset.containers ?? [],
    containerHistory: dataset.containerHistory ?? [],
    pudTransactions: dataset.pudTransactions ?? [],
    pudPayments: dataset.pudPayments ?? [],
  }
}

const initialDataset = withContainerDefaults(snapshot as unknown as Dataset)

function loadDataset() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) {
      return withContainerDefaults(synchronizeDeliveryCodes(initialDataset).dataset)
    }
    const parsed = JSON.parse(saved) as Dataset
    if (!parsed.deliveries || !parsed.factories || !parsed.buyers) {
      return withContainerDefaults(synchronizeDeliveryCodes(initialDataset).dataset)
    }
    return withContainerDefaults(synchronizeDeliveryCodes(parsed).dataset)
  } catch {
    return withContainerDefaults(synchronizeDeliveryCodes(initialDataset).dataset)
  }
}

export function useDataset() {
  const [dataset, setDataset] = useState<Dataset>(loadDataset)
  const [isImporting, setIsImporting] = useState(false)
  const [storageError, setStorageError] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset))
      setStorageError('')
    } catch {
      setStorageError('Browser storage is full. Export your data before importing more records.')
    }
  }, [dataset])

  const importFile = useCallback(
    async (file: File, mode: 'append' | 'replace') => {
      setIsImporting(true)
      try {
        const result = await importDeliveriesFromFile(dataset, file, mode)
        setDataset(result.dataset)
        return { ...result.result, dataset: result.dataset }
      } finally {
        setIsImporting(false)
      }
    },
    [dataset],
  )

  const resetToSnapshot = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    // The delivery sequence counter is stored separately and must be reset
    // alongside the dataset, otherwise the next delivery keeps the old number.
    localStorage.removeItem(SEQUENCE_STORAGE_KEY)
    setDataset(initialDataset)
  }, [])

  /**
   * Clean Delivery Start: clear only delivery-dependent data and restart the
   * reference sequence at 0001. Master data, deposits, PUD, containers and
   * other modules are preserved.
   */
  const cleanDeliveryStart = useCallback(() => {
    localStorage.removeItem(SEQUENCE_STORAGE_KEY)
    setDataset((current) => ({
      ...current,
      deliveries: [],
      factoryTransactions: current.factoryTransactions.filter(
        (tx) => !DELIVERY_DEPENDENT_FACTORY_TX_TYPES.has(tx.type),
      ),
      overloadingRecords: [],
    }))
  }, [])

  const updateSettings = useCallback((patch: Partial<Dataset['settings']>) => {
    setDataset((current) => ({
      ...current,
      settings: { ...current.settings, ...patch },
    }))
  }, [])

  return {
    dataset,
    setDataset,
    importFile,
    resetToSnapshot,
    cleanDeliveryStart,
    updateSettings,
    isImporting,
    storageError,
    initialDataset,
  }
}

export type DatasetController = ReturnType<typeof useDataset>