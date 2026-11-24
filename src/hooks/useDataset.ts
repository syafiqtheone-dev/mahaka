import { useCallback, useEffect, useState } from 'react'
import type { Dataset, Expedition } from '../types'
import snapshot from '../data/reference-snapshot.json'
import { importDeliveriesFromFile } from '../lib/importData'

const STORAGE_KEY = 'bbm-pks-bi-dataset-v1'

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
    if (!saved) return initialDataset
    const parsed = JSON.parse(saved) as Dataset
    if (!parsed.deliveries || !parsed.factories || !parsed.buyers) return initialDataset
    return withContainerDefaults(parsed)
  } catch {
    return initialDataset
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
    setDataset(initialDataset)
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
    updateSettings,
    isImporting,
    storageError,
    initialDataset,
  }
}

export type DatasetController = ReturnType<typeof useDataset>