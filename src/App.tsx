import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Container as ContainerIcon,
  Database,
  Download,
  Factory,
  FileSpreadsheet,
  Grid3X3,
  LayoutDashboard,
  Loader2,
  Menu,
  Printer,
  Receipt,
  Route,
  Settings,
  ShieldCheck,
  Truck,
  UsersRound,
  Wallet,
  X,
  Landmark,
} from 'lucide-react'
import clsx from 'clsx'
import type {
  Buyer as BuyerRecord,
  BuyerInput,
  Container as ContainerRecord,
  ContainerInput,
  ContainerStatusHistory,
  DashboardFilters,
  Delivery,
  DeliveryAuditEntry,
  DeliveryEditInput,
  DepositAuditEntry,
  DepositInput,
  Expedition as ExpeditionRecord,
  ExpeditionInput,
  Factory as FactoryRecord,
  FactoryInput,
  FactoryTransaction,
  MasterDataResult,
  OriginInput,
  OverloadingSettlementInput,
  PudInput,
  PudPayment,
  PudTransaction,
} from './types'
import { useDataset } from './hooks/useDataset'
import {
  buildBuyerSummaries,
  buildDataQualitySummary,
  buildFactorySummaries,
  buildFinancialSummary,
  buildLogisticsSummary,
  filterDeliveries,
  formatFilterSummary,
  getDefaultFilters,
  getFilterOptions,
  summarizeDeliveries,
} from './lib/dataEngine'
import {
  exportDeliveriesCsv,
  exportDataQualityCsv,
  exportWorkbook,
  printReport,
} from './lib/exportData'
import { generatePdfReport } from './lib/pdfReport'
import type { PdfReportConfig, ReportType } from './lib/pdfReport'
import { fetchCloudDataset, isSupabaseConfigured, saveCloudDataset, supabase } from './lib/supabaseClient'
import { useAuth } from './hooks/useAuth'
import { AuthGate } from './components/AuthGate'
import { formatDate, formatTodayLong, formatInteger, formatQuantity, isoWeek, weekOfMonth } from './lib/format'
import { getDeliveryCode, synchronizeDeliveryCodes } from './lib/referenceCode'
import {
  CUSTOM_PREFIX,
  conditionLabel,
  isContainerComplete,
  quarantineStatusLabel,
  sanitizePrefix,
  travelStatusLabel,
  validateContainerParts,
} from './lib/containerEngine'
import { derivePudPaymentStatus, pudTotalValue } from './lib/pudEngine'
import { Badge, Button } from './components/ui'
import { PdfExportModal } from './components/PdfExportModal'
import { MonthSelector } from './components/MonthSelector'
import { FilterBar } from './components/FilterBar'
import { DeliveryDrawer } from './components/DeliveryDrawer'
import { ExecutiveOverview } from './pages/ExecutiveOverview'
import { DeliveryRecap } from './pages/DeliveryRecap'
import { FactoryAnalysis } from './pages/FactoryAnalysis'
import { BuyerAnalysis } from './pages/BuyerAnalysis'
import { DistributionMatrix } from './pages/DistributionMatrix'
import { LogisticsAnalysis } from './pages/LogisticsAnalysis'
import { FinancialAnalysis } from './pages/FinancialAnalysis'
import { DataQuality } from './pages/DataQuality'
import { MasterData } from './pages/MasterData'
import { FactoryDeposits } from './pages/FactoryDeposits'
import { ContainerManagement } from './pages/ContainerManagement'
import { PudProcurement } from './pages/PudProcurement'
import { SettingsPage } from './pages/SettingsPage'
import type { DashboardPageProps } from './pages/pageProps'

type Page =
  | 'executive'
  | 'delivery'
  | 'factory'
  | 'deposits'
  | 'containers'
  | 'pud'
  | 'buyer'
  | 'matrix'
  | 'logistics'
  | 'financial'
  | 'quality'
  | 'master'
  | 'settings'

const PAGE_META: Record<Page, { label: string; crumb: string }> = {
  executive: { label: 'Executive Overview', crumb: 'Executive Overview' },
  delivery: { label: 'Delivery Recap', crumb: 'Delivery Recapitulation' },
  factory: { label: 'Factory Analysis', crumb: 'Factory Analysis' },
  deposits: { label: 'Factory Deposits', crumb: 'Factory Deposit & Overloading' },
  containers: { label: 'Container Management', crumb: 'Container Management' },
  pud: { label: 'PUD Procurement', crumb: 'PUD Procurement' },
  buyer: { label: 'Buyer Analysis', crumb: 'Buyer Analysis' },
  matrix: { label: 'Distribution Matrix', crumb: 'Factory vs Buyer Matrix' },
  logistics: { label: 'Logistics', crumb: 'Logistics Analysis' },
  financial: { label: 'Financial', crumb: 'Financial Analysis' },
  quality: { label: 'Data Quality', crumb: 'Data Quality & Import' },
  master: { label: 'Master Data', crumb: 'Master Data' },
  settings: { label: 'Settings', crumb: 'Settings' },
}

const CURRENT_OPERATOR = 'Local Operator'

const NAV_GROUPS: Array<{
  label: string
  items: Array<{ page: Page; label: string; icon: typeof LayoutDashboard }>
}> = [
  {
    label: 'Workspace',
    items: [
      { page: 'executive', label: 'Executive Overview', icon: LayoutDashboard },
      { page: 'delivery', label: 'Delivery Recap', icon: Truck },
      { page: 'matrix', label: 'Distribution Matrix', icon: Grid3X3 },
    ],
  },
  {
    label: 'Analysis',
    items: [
      { page: 'factory', label: 'Factory Analysis', icon: Factory },
      { page: 'deposits', label: 'Factory Deposits', icon: Landmark },
      { page: 'buyer', label: 'Buyer Analysis', icon: UsersRound },
      { page: 'logistics', label: 'Logistics', icon: Route },
      { page: 'containers', label: 'Container Management', icon: ContainerIcon },
      { page: 'pud', label: 'PUD Procurement', icon: Receipt },
      { page: 'financial', label: 'Financial', icon: Wallet },
    ],
  },
  {
    label: 'Data',
    items: [
      { page: 'quality', label: 'Data Quality', icon: ShieldCheck },
      { page: 'master', label: 'Master Data', icon: Building2 },
      { page: 'settings', label: 'Settings', icon: Settings },
    ],
  },
]

interface ToastState {
  message: string
  tone: 'success' | 'error'
}

function newId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function depositReference(date: string) {
  const compact = /^\d{4}-\d{2}-\d{2}/.test(date) ? date.replace(/-/g, '').slice(0, 8) : '00000000'
  const suffix = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .toUpperCase()
    .padStart(6, '0')
  return `DEP-${compact}-${suffix}`
}

function pudReference(date: string) {
  const compact = /^\d{4}-\d{2}-\d{2}/.test(date) ? date.replace(/-/g, '').slice(0, 8) : '00000000'
  const suffix = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0')
  return `PUD-${compact}-${suffix}`
}

export default function App() {
  const {
    dataset,
    setDataset,
    importFile,
    resetToSnapshot,
    cleanDeliveryStart,
    updateSettings,
    isImporting,
    storageError,
    initialDataset,
  } = useDataset()
  const { session, loading: authLoading } = useAuth()
  const [cloudState, setCloudState] = useState<'idle' | 'loading' | 'saved' | 'error'>('idle')
  const [cloudError, setCloudError] = useState<string | null>(null)
  const [cloudReady, setCloudReady] = useState(false)
  const cloudTimer = useRef<number | null>(null)
  const [page, setPage] = useState<Page>('executive')
  const [filters, setFilters] = useState<DashboardFilters>(() => getDefaultFilters(dataset))
  const [mobileOpen, setMobileOpen] = useState(false)
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [pdfModalOpen, setPdfModalOpen] = useState(false)
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const [pdfDefaultType, setPdfDefaultType] = useState<ReportType>('full')
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimer = useRef<number | null>(null)

  const options = useMemo(() => getFilterOptions(dataset), [dataset])
  const defaultFilters = useMemo(() => getDefaultFilters(dataset), [dataset])
  const filteredDeliveries = useMemo(
    () => filterDeliveries(dataset, filters),
    [dataset, filters],
  )
  const summary = useMemo(
    () => summarizeDeliveries(dataset, filteredDeliveries),
    [dataset, filteredDeliveries],
  )
  const quality = useMemo(
    () => buildDataQualitySummary(filteredDeliveries),
    [filteredDeliveries],
  )
  const factorySummaries = useMemo(
    () => buildFactorySummaries(filteredDeliveries),
    [filteredDeliveries],
  )
  const buyerSummaries = useMemo(
    () => buildBuyerSummaries(filteredDeliveries),
    [filteredDeliveries],
  )
  const logistics = useMemo(
    () => buildLogisticsSummary(filteredDeliveries),
    [filteredDeliveries],
  )
  const financial = useMemo(
    () => buildFinancialSummary(dataset, filteredDeliveries, filters),
    [dataset, filteredDeliveries, filters],
  )

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }

  useEffect(() => {
    document.title = 'Mahaka Gama Borneo | Cangkang Sawit Operations'
  }, [])

  useEffect(() => {
    document.body.classList.toggle('mobile-nav-open', mobileOpen)
    return () => document.body.classList.remove('mobile-nav-open')
  }, [mobileOpen])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  // Cloud-first: when authenticated, load the dataset document from Supabase.
  useEffect(() => {
    if (!isSupabaseConfigured || !session) return
    let active = true
    setCloudState('loading')
    fetchCloudDataset()
      .then((cloud) => {
        if (!active) return
        if (cloud) setDataset(synchronizeDeliveryCodes(cloud).dataset)
        setCloudReady(true)
        setCloudState('saved')
        setCloudError(null)
      })
      .catch((err) => {
        if (!active) return
        setCloudReady(true)
        setCloudState('error')
        setCloudError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [session, setDataset])

  // Autosave: persist dataset changes to Supabase (debounced) once cloud is ready.
  useEffect(() => {
    if (!isSupabaseConfigured || !session || !cloudReady || !supabase) return
    if (cloudTimer.current) window.clearTimeout(cloudTimer.current)
      cloudTimer.current = window.setTimeout(() => {
        saveCloudDataset(dataset)
          .then(() => {
            setCloudState('saved')
            setCloudError(null)
          })
          .catch((err) => {
            setCloudState('error')
            setCloudError(err instanceof Error ? err.message : String(err))
          })
      }, 1200)
    return () => {
      if (cloudTimer.current) window.clearTimeout(cloudTimer.current)
    }
  }, [dataset, session, cloudReady])

  const onSignOut = async () => {
    await supabase?.auth.signOut()
    setCloudReady(false)
    setCloudState('idle')
  }

  const onSaveCloudNow = async () => {
    if (!supabase) return
    setCloudState('loading')
    try {
      await saveCloudDataset(dataset)
      setCloudState('saved')
      showToast('Dataset saved to Supabase')
    } catch {
      setCloudState('error')
      showToast('Cloud save failed. Please try again.', 'error')
    }
  }

  const navigate = (next: Page) => {
    setPage(next)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onFilterChange = (patch: Partial<DashboardFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
  }

  const onResetFilters = () => {
    setFilters(getDefaultFilters(dataset))
  }

  const onFocusFactory = (factory: string) => {
    setFilters((current) => ({ ...current, factory }))
    showToast(`Focused on factory ${factory}`)
  }

  const onFocusBuyer = (buyer: string) => {
    setFilters((current) => ({ ...current, buyer }))
    showToast(`Focused on buyer ${buyer}`)
  }

  const onFocusRoute = (factory: string, buyer: string) => {
    setFilters((current) => ({ ...current, factory, buyer }))
    showToast(`Focused on ${factory} → ${buyer}`)
  }

  const onExportCsv = () => {
    exportDeliveriesCsv(filteredDeliveries)
    showToast('CSV export downloaded')
  }

  const onExportExcel = async () => {
    setIsExporting(true)
    try {
      await exportWorkbook(dataset, filteredDeliveries, filters)
      showToast('Excel workbook downloaded')
    } catch {
      showToast('Excel export failed. Please try again.', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const onPrint = () => {
    printReport()
  }

  const onOpenPdfExport = (type: ReportType = 'full') => {
    setPdfDefaultType(type)
    setPdfModalOpen(true)
  }

  const onGeneratePdf = async (config: PdfReportConfig) => {
    setIsGeneratingPdf(true)
    try {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
      const result = await generatePdfReport(dataset, filteredDeliveries, filters, config)
      setPdfModalOpen(false)
      showToast(`PDF downloaded · ${result.pages} page${result.pages === 1 ? '' : 's'}`)
    } catch {
      showToast('PDF generation failed. Please try again.', 'error')
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  const onExportQualityCsv = () => {
    exportDataQualityCsv(quality)
    showToast('Data quality report downloaded')
  }

  const onImportClick = () => {
    navigate('quality')
  }

  const onImportFile = async (file: File, mode: 'append' | 'replace') => {
    const result = await importFile(file, mode)
    setFilters(getDefaultFilters(result.dataset))
    showToast(
      `${formatInteger(result.imported)} record${result.imported === 1 ? '' : 's'} imported${
        result.skipped ? `, ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} skipped` : ''
      }`,
    )
    return result
  }

  const onResetSnapshot = () => {
    const confirmed = window.confirm(
      'Reset the workspace to the reference snapshot? Imported records and local edits will be removed.',
    )
    if (!confirmed) return
    resetToSnapshot()
    setFilters(getDefaultFilters(initialDataset))
    showToast('Workspace reset to reference snapshot')
  }

  const onCleanDeliveryStart = () => {
    const confirmed = window.confirm(
      'Clean delivery start? This deletes all delivery transactions, delivery deductions and overloading records, and restarts the reference sequence at 0001. Master data, deposits, PUD, containers and other modules are preserved.',
    )
    if (!confirmed) return
    cleanDeliveryStart()
    setFilters(getDefaultFilters(dataset))
    showToast('Clean delivery start — sequence reset to 0001')
  }

  const onDeleteDelivery = (id: string) => {
    setDataset((current) => {
      const merged = current.deliveries.filter((d) => d.id !== id)
      return {
        ...current,
        deliveries: merged,
        meta: {
          ...current.meta,
          recordCount: merged.length,
          firstDate: merged[0]?.date ?? null,
          lastDate: merged.at(-1)?.date ?? null,
        },
      }
    })
    showToast('Delivery deleted')
  }

  const onCreateDeliveries = (deliveries: Delivery[]) => {
    if (!deliveries.length) return
    setDataset((current) => {
      const merged = [...current.deliveries, ...deliveries].sort((a, b) =>
        a.date.localeCompare(b.date),
      )
      return {
        ...current,
        deliveries: merged,
        meta: {
          ...current.meta,
          recordCount: merged.length,
          firstDate: merged[0]?.date ?? null,
          lastDate: merged.at(-1)?.date ?? null,
        },
      }
    })
    const first = deliveries[0]
    const last = deliveries[deliveries.length - 1]
    setFilters((current) => ({
      ...current,
      from:
        current.from && current.from <= first.date ? current.from : first.date,
      to: current.to && current.to >= last.date ? current.to : last.date,
    }))
    showToast(
      deliveries.length === 1
        ? `Delivery ${getDeliveryCode(deliveries[0])} saved`
        : `${deliveries.length} deliveries saved`,
    )
  }

  const onUpdateDelivery = (
    id: string,
    input: DeliveryEditInput,
    reason: string,
  ): MasterDataResult => {
    const existing = dataset.deliveries.find((delivery) => delivery.id === id)
    if (!existing) return { ok: false, message: 'Delivery not found.' }

    const factory = dataset.factories.find((item) => item.id === input.factoryId)
    const buyer = dataset.buyers.find((item) => item.id === input.buyerId)
    const origin = dataset.originRegions.find((item) => item.id === input.originId)
    if (!factory) return { ok: false, message: 'Select a valid factory.' }
    if (!buyer) return { ok: false, message: 'Select a valid buyer.' }
    if (!origin) return { ok: false, message: 'Select a valid origin.' }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) {
      return { ok: false, message: 'Enter a valid delivery date.' }
    }
    if (!input.truckPlate.trim()) return { ok: false, message: 'Plate number is required.' }
    if (!input.vehicleCode.trim()) return { ok: false, message: 'Vehicle code is required.' }
    const quantity = Number(input.quantityKg)
    if (!input.quantityKg.trim() || !Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, message: 'Delivered quantity must be a positive number in KG.' }
    }

    const quantityMt = Number((quantity / 1000).toFixed(6))
    const now = new Date().toISOString()
    const updated: Delivery = {
      ...existing,
      commodityCode: input.commodityCode || existing.commodityCode,
      date: input.date,
      year: Number(input.date.slice(0, 4)),
      month: input.date.slice(0, 7),
      week: isoWeek(input.date),
      weekOfMonth: weekOfMonth(input.date),
      factoryId: factory.id,
      factory: factory.name,
      buyerId: buyer.id,
      buyer: buyer.name,
      supplier: input.supplier.trim() || existing.supplier,
      originId: origin.id,
      originCode: origin.code,
      origin: origin.name,
      destination: input.destination.trim() || existing.destination,
      truckPlate: input.truckPlate.trim(),
      vehicleCode: input.vehicleCode.trim(),
      quantityMt,
      quantityKg: quantity,
      orderedQtyMt: quantityMt,
      dispatchedQtyMt: quantityMt,
      receivedQtyMt: quantityMt,
      acceptedQtyMt: quantityMt,
      notes: input.notes.trim() || null,
      updatedAt: now,
    }

    const entries: DeliveryAuditEntry[] = []
    const push = (field: string, previous: string | null, next: string | null) => {
      const prev = previous ?? ''
      const value = next ?? ''
      if (prev === value) return
      entries.push({
        id: newId('audit'),
        deliveryId: existing.id,
        referenceCode: getDeliveryCode(existing),
        field,
        previousValue: prev || '—',
        newValue: value || '—',
        editedBy: CURRENT_OPERATOR,
        editedAt: now,
        reason: reason.trim() || null,
      })
    }
    push('Commodity', existing.commodityCode, updated.commodityCode)
    push('Factory', existing.factory, updated.factory)
    push('Buyer', existing.buyer, updated.buyer)
    push('Supplier', existing.supplier, updated.supplier)
    push('Origin', existing.originCode, updated.originCode)
    push('Destination', existing.destination, updated.destination)
    push('Plate number', existing.truckPlate, updated.truckPlate)
    push('Vehicle code', existing.vehicleCode, updated.vehicleCode)
    push('Delivery date', existing.date, updated.date)
    push(
      'Quantity',
      `${formatInteger(existing.quantityKg)} KG`,
      `${formatInteger(updated.quantityKg)} KG`,
    )
    push('Notes', existing.notes, updated.notes)

    if (!entries.length) {
      return { ok: true, message: 'No changes to save.' }
    }

    setDataset((current) => {
      const deliveries = current.deliveries.map((delivery) =>
        delivery.id === id ? updated : delivery,
      )
      return {
        ...current,
        deliveries,
        editHistory: [...(current.editHistory ?? []), ...entries],
        meta: {
          ...current.meta,
          firstDate: deliveries.reduce(
            (min, delivery) => (delivery.date < min ? delivery.date : min),
            deliveries[0]?.date ?? current.meta.firstDate ?? '',
          ),
          lastDate: deliveries.reduce(
            (max, delivery) => (delivery.date > max ? delivery.date : max),
            deliveries[0]?.date ?? current.meta.lastDate ?? '',
          ),
        },
      }
    })
    setFilters((current) => ({
      ...current,
      from:
        current.from && current.from <= updated.date ? current.from : updated.date,
      to: current.to && current.to >= updated.date ? current.to : updated.date,
    }))
    showToast(
      entries.length === 1
        ? `Updated ${entries[0].field.toLowerCase()}`
        : `Updated ${entries.length} fields`,
    )
    return { ok: true, message: 'Changes saved.' }
  }

  const onAddFactory = (input: FactoryInput): MasterDataResult => {
    const name = input.name.trim()
    const code = (input.code.trim() || name.slice(0, 8)).toUpperCase()
    if (!name) return { ok: false, message: 'Factory name is required.' }
    if (
      dataset.factories.some(
        (item) =>
          item.name.toLowerCase() === name.toLowerCase() ||
          item.code.toLowerCase() === code.toLowerCase(),
      )
    ) {
      return { ok: false, message: `Factory ${name} or code ${code} already exists.` }
    }
    const factory: FactoryRecord = {
      id: newId('factory'),
      name,
      code,
      status: input.status,
      province: input.province.trim(),
    }
    setDataset((current) => ({
      ...current,
      factories: [...current.factories, factory].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    return { ok: true, message: `Factory ${name} added.` }
  }

  const onAddBuyer = (input: BuyerInput): MasterDataResult => {
    const name = input.name.trim()
    const code = (input.code.trim() || name.slice(0, 8)).toUpperCase()
    const companyName = input.companyName.trim() || name
    if (!name) return { ok: false, message: 'Buyer name is required.' }
    if (
      dataset.buyers.some(
        (item) =>
          item.name.toLowerCase() === name.toLowerCase() ||
          item.code.toLowerCase() === code.toLowerCase(),
      )
    ) {
      return { ok: false, message: `Buyer ${name} or code ${code} already exists.` }
    }
    const buyer: BuyerRecord = {
      id: newId('buyer'),
      name,
      code,
      companyName,
      location: input.location.trim(),
      status: input.status,
    }
    setDataset((current) => ({
      ...current,
      buyers: [...current.buyers, buyer].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    return { ok: true, message: `Buyer ${name} added.` }
  }

  const onAddOrigin = (input: OriginInput): MasterDataResult => {
    const name = input.name.trim().toUpperCase()
    const code = (input.code.trim() || name.slice(0, 3)).toUpperCase()
    const province = input.province.trim()
    if (!name) return { ok: false, message: 'Origin name is required.' }
    if (
      dataset.originRegions.some(
        (item) =>
          item.name.toLowerCase() === name.toLowerCase() ||
          item.code.toLowerCase() === code.toLowerCase(),
      )
    ) {
      return { ok: false, message: `Origin ${name} or code ${code} already exists.` }
    }
    const origin = { id: newId('origin'), name, code, province }
    setDataset((current) => ({
      ...current,
      originRegions: [...current.originRegions, origin].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }))
    return { ok: true, message: `Origin ${name} added.` }
  }

  const onToggleOriginStatus = (id: string): MasterDataResult => {
    const origin = dataset.originRegions.find((item) => item.id === id)
    if (!origin) return { ok: false, message: 'Origin not found.' }
    const current = origin.status ?? 'active'
    const next = current === 'active' ? 'inactive' : 'active'
    setDataset((currentDataset) => ({
      ...currentDataset,
      originRegions: currentDataset.originRegions.map((item) =>
        item.id === id ? { ...item, status: next } : item,
      ),
    }))
    return { ok: true, message: `Origin ${origin.name} marked ${next}.` }
  }

  const onDeleteOrigin = (id: string): MasterDataResult => {
    const origin = dataset.originRegions.find((item) => item.id === id)
    if (!origin) return { ok: false, message: 'Origin not found.' }
    const deliveryCount = dataset.deliveries.filter(
      (delivery) =>
        delivery.originId === id ||
        delivery.origin.toLowerCase() === origin.name.toLowerCase(),
    ).length
    const containerCount = (dataset.containers ?? []).filter(
      (container) => container.originId === id,
    ).length
    if (deliveryCount > 0 || containerCount > 0) {
      return {
        ok: false,
        message: `Cannot remove ${origin.name}: referenced by ${deliveryCount} deliveries and ${containerCount} containers. Mark it inactive instead.`,
      }
    }
    setDataset((current) => ({
      ...current,
      originRegions: current.originRegions.filter((item) => item.id !== id),
    }))
    return { ok: true, message: `Origin ${origin.name} removed.` }
  }

  const onDeleteFactory = (id: string): MasterDataResult => {
    const factory = dataset.factories.find((item) => item.id === id)
    if (!factory) return { ok: false, message: 'Factory not found.' }
    const deliveryCount = dataset.deliveries.filter(
      (delivery) =>
        delivery.factoryId === id ||
        delivery.factory.toLowerCase() === factory.name.toLowerCase(),
    ).length
    const transactionCount = dataset.factoryTransactions.filter(
      (transaction) =>
        transaction.factoryId === id ||
        transaction.factory.toLowerCase() === factory.name.toLowerCase(),
    ).length
    if (deliveryCount > 0 || transactionCount > 0) {
      return {
        ok: false,
        message: `Cannot remove ${factory.name}: referenced by ${deliveryCount} deliveries and ${transactionCount} transactions. Set it inactive instead.`,
      }
    }
    setDataset((current) => ({
      ...current,
      factories: current.factories.filter((item) => item.id !== id),
    }))
    if (filters.factory.toLowerCase() === factory.name.toLowerCase()) {
      setFilters((current) => ({ ...current, factory: '' }))
    }
    return { ok: true, message: `Factory ${factory.name} removed.` }
  }

  const onDeleteBuyer = (id: string): MasterDataResult => {
    const buyer = dataset.buyers.find((item) => item.id === id)
    if (!buyer) return { ok: false, message: 'Buyer not found.' }
    const deliveryCount = dataset.deliveries.filter(
      (delivery) =>
        delivery.buyerId === id || delivery.buyer.toLowerCase() === buyer.name.toLowerCase(),
    ).length
    if (deliveryCount > 0) {
      return {
        ok: false,
        message: `Cannot remove ${buyer.name}: referenced by ${deliveryCount} deliveries. Set it inactive instead.`,
      }
    }
    setDataset((current) => ({
      ...current,
      buyers: current.buyers.filter((item) => item.id !== id),
    }))
    if (filters.buyer.toLowerCase() === buyer.name.toLowerCase()) {
      setFilters((current) => ({ ...current, buyer: '' }))
    }
    return { ok: true, message: `Buyer ${buyer.name} removed.` }
  }

  const onToggleFactoryStatus = (id: string): MasterDataResult => {
    const factory = dataset.factories.find((item) => item.id === id)
    if (!factory) return { ok: false, message: 'Factory not found.' }
    const nextStatus = factory.status === 'active' ? 'inactive' : 'active'
    setDataset((current) => ({
      ...current,
      factories: current.factories.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item,
      ),
    }))
    if (nextStatus === 'inactive' && filters.factory.toLowerCase() === factory.name.toLowerCase()) {
      setFilters((current) => ({ ...current, factory: '' }))
    }
    return { ok: true, message: `${factory.name} marked ${nextStatus}.` }
  }

  const onToggleBuyerStatus = (id: string): MasterDataResult => {
    const buyer = dataset.buyers.find((item) => item.id === id)
    if (!buyer) return { ok: false, message: 'Buyer not found.' }
    const nextStatus = buyer.status === 'active' ? 'inactive' : 'active'
    setDataset((current) => ({
      ...current,
      buyers: current.buyers.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item,
      ),
    }))
    if (nextStatus === 'inactive' && filters.buyer.toLowerCase() === buyer.name.toLowerCase()) {
      setFilters((current) => ({ ...current, buyer: '' }))
    }
    return { ok: true, message: `${buyer.name} marked ${nextStatus}.` }
  }

  const onCreateDeposit = (input: DepositInput): MasterDataResult => {
    const factory = dataset.factories.find((item) => item.id === input.factoryId)
    if (!factory) return { ok: false, message: 'Select a valid factory.' }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) {
      return { ok: false, message: 'Enter a valid deposit date.' }
    }
    const quantityKg = Number(input.quantityKg)
    if (!input.quantityKg.trim() || !Number.isFinite(quantityKg) || quantityKg <= 0) {
      return { ok: false, message: 'Deposit quantity must be a positive number in KG.' }
    }
    const unitPrice =
      input.unitPriceIdrPerKg.trim() && Number.isFinite(Number(input.unitPriceIdrPerKg))
        ? Number(input.unitPriceIdrPerKg)
        : null
    const quantityMt = Number((quantityKg / 1000).toFixed(6))
    const ppnRate = 11
    const subtotalIdr = unitPrice != null ? Math.round(unitPrice * quantityKg) : null
    const ppnAmountIdr = subtotalIdr != null ? Math.round(subtotalIdr * (ppnRate / 100)) : null
    const totalAmountIdr =
      subtotalIdr != null && ppnAmountIdr != null ? subtotalIdr + ppnAmountIdr : null
    const now = new Date().toISOString()
    const record: FactoryTransaction = {
      id: newId('deposit'),
      referenceNo: depositReference(input.date),
      date: input.date,
      factoryId: factory.id,
      factory: factory.name,
      type: 'deposit',
      quantityMt,
      unitPriceIdrPerKg: unitPrice,
      ppnRate,
      subtotalIdr,
      ppnAmountIdr,
      totalAmountIdr,
      deliveryId: null,
      grossQuantityMt: quantityMt,
      overloadingDeductionMt: 0,
      netAvailableMt: quantityMt,
      notes: input.notes.trim() || null,
      createdBy: CURRENT_OPERATOR,
      createdAt: now,
      updatedAt: null,
    }
    const audit: DepositAuditEntry = {
      id: newId('dep-audit'),
      depositId: record.id,
      referenceNo: record.referenceNo,
      action: 'created',
      field: 'Deposit',
      previousValue: '—',
      newValue: formatInteger(quantityKg) + ' KG',
      editedBy: CURRENT_OPERATOR,
      editedAt: now,
      reason: null,
    }
    setDataset((current) => ({
      ...current,
      factoryTransactions: [...current.factoryTransactions, record],
      depositHistory: [...(current.depositHistory ?? []), audit],
    }))
    setFilters((current) => ({
      ...current,
      from: current.from && current.from <= record.date ? current.from : record.date,
      to: current.to && current.to >= record.date ? current.to : record.date,
    }))
    showToast(`Deposit ${record.referenceNo} saved`)
    return { ok: true, message: `Deposit ${record.referenceNo} recorded for ${factory.name}.` }
  }

  const onDeleteDeposit = (id: string): MasterDataResult => {
    const record = dataset.factoryTransactions.find(
      (item) => item.id === id && item.type === 'deposit',
    )
    if (!record) return { ok: false, message: 'Deposit not found.' }
    const now = new Date().toISOString()
    const audit: DepositAuditEntry = {
      id: newId('dep-audit'),
      depositId: record.id,
      referenceNo: record.referenceNo,
      action: 'deleted',
      field: 'Deposit',
      previousValue: formatQuantity(record.quantityMt),
      newValue: '—',
      editedBy: CURRENT_OPERATOR,
      editedAt: now,
      reason: 'Removed from ledger',
    }
    setDataset((current) => ({
      ...current,
      factoryTransactions: current.factoryTransactions.filter((item) => item.id !== id),
      depositHistory: [...(current.depositHistory ?? []), audit],
    }))
    showToast(`Deposit ${record.referenceNo} removed`)
    return { ok: true, message: `Deposit ${record.referenceNo} removed; balances recalculated.` }
  }

  const onSettleOverloading = (input: OverloadingSettlementInput): MasterDataResult => {
    if (!input.overloadingEntryId) {
      return { ok: false, message: 'Select an overloading to settle.' }
    }
    setDataset((current) => {
      const others = (current.overloadingSettlements ?? []).filter(
        (item) => item.overloadingEntryId !== input.overloadingEntryId,
      )
      return {
        ...current,
        overloadingSettlements: [...others, input],
      }
    })
    showToast(input.type === 'paid' ? 'Overloading marked paid' : 'Overloading set to deduct next deposit')
    return { ok: true, message: 'Overloading settlement updated.' }
  }

  const onCreateContainer = (input: ContainerInput): MasterDataResult => {
    const expeditions = dataset.expeditions ?? []
    const containers = dataset.containers ?? []
    let expedition: ExpeditionRecord | undefined
    let prefix: string
    if (input.expeditionId === CUSTOM_PREFIX) {
      prefix = sanitizePrefix(input.customPrefix)
      expedition = undefined
    } else {
      expedition = expeditions.find((item) => item.id === input.expeditionId)
      if (!expedition) return { ok: false, message: 'Select a valid expedition.' }
      prefix = expedition.prefix
    }
    const parts = validateContainerParts(prefix, input.containerNumber)
    if (parts.error) return { ok: false, message: parts.error }
    if (
      containers.some(
        (container) =>
          container.fullContainerNumber.toUpperCase() === parts.fullContainerNumber,
      )
    ) {
      return { ok: false, message: `Container ${parts.fullContainerNumber} already exists.` }
    }
    const origin = (dataset.originRegions ?? []).find((item) => item.id === input.originId)
    if (!origin) return { ok: false, message: 'Select a valid origin.' }
    if (!input.destination.trim()) return { ok: false, message: 'Destination is required.' }
    if (!/^\d{4}-\d{2}$/.test(input.operationalMonth)) {
      return { ok: false, message: 'Select a valid operational month.' }
    }
    const finalQuantityKg =
      input.finalQuantityKg.trim() && Number.isFinite(Number(input.finalQuantityKg))
        ? Math.max(0, Math.round(Number(input.finalQuantityKg)))
        : null
    const now = new Date().toISOString()
    const complete = isContainerComplete({
      travelStatus: input.travelStatus,
      condition: input.condition,
    })
    const record: ContainerRecord = {
      id: newId('container'),
      expeditionId: expedition?.id ?? CUSTOM_PREFIX,
      expedition: expedition?.name ?? 'Custom',
      prefix: parts.prefix,
      containerNumber: parts.containerNumber,
      fullContainerNumber: parts.fullContainerNumber,
      originId: origin.id,
      origin: origin.name,
      destination: input.destination.trim(),
      travelStatus: input.travelStatus,
      quarantineStatus: input.quarantineStatus,
      condition: input.condition,
      blNumber: input.blNumber.trim(),
      shipName: input.shipName.trim(),
      finalQuantityKg,
      operationalMonth: input.operationalMonth,
      completionDate: complete ? now : null,
      createdAt: now,
      updatedAt: now,
      createdBy: CURRENT_OPERATOR,
      updatedAtBy: CURRENT_OPERATOR,
    }
    const history: ContainerStatusHistory[] = [
      {
        id: newId('container-hist'),
        containerId: record.id,
        field: 'Travel status',
        previousValue: '—',
        newValue: travelStatusLabel(record.travelStatus),
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: 'Registered',
      },
      {
        id: newId('container-hist'),
        containerId: record.id,
        field: 'Quarantine status',
        previousValue: '—',
        newValue: quarantineStatusLabel(record.quarantineStatus),
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: null,
      },
      {
        id: newId('container-hist'),
        containerId: record.id,
        field: 'Condition',
        previousValue: '—',
        newValue: conditionLabel(record.condition),
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: null,
      },
    ]
    if (complete) {
      history.push({
        id: newId('container-hist'),
        containerId: record.id,
        field: 'Completion',
        previousValue: '—',
        newValue: 'Completed',
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: 'Met Arrived + Completed on registration',
      })
    }
    setDataset((current) => ({
      ...current,
      containers: [...(current.containers ?? []), record],
      containerHistory: [...(current.containerHistory ?? []), ...history],
    }))
    showToast(`Container ${record.fullContainerNumber} added`)
    return { ok: true, message: `Container ${record.fullContainerNumber} registered.` }
  }

  const onUpdateContainer = (
    id: string,
    input: ContainerInput,
    reason: string,
  ): MasterDataResult => {
    const containers = dataset.containers ?? []
    const existing = containers.find((container) => container.id === id)
    if (!existing) return { ok: false, message: 'Container not found.' }

    let prefix: string
    let expedition: ExpeditionRecord | undefined
    if (input.expeditionId === CUSTOM_PREFIX) {
      prefix = sanitizePrefix(input.customPrefix)
    } else {
      expedition = (dataset.expeditions ?? []).find((item) => item.id === input.expeditionId)
      if (!expedition) return { ok: false, message: 'Select a valid expedition.' }
      prefix = expedition.prefix
    }
    const parts = validateContainerParts(prefix, input.containerNumber)
    if (parts.error) return { ok: false, message: parts.error }
    if (
      containers.some(
        (container) =>
          container.id !== id &&
          container.fullContainerNumber.toUpperCase() === parts.fullContainerNumber,
      )
    ) {
      return { ok: false, message: `Container ${parts.fullContainerNumber} already exists.` }
    }

    const now = new Date().toISOString()
    const complete = isContainerComplete({
      travelStatus: input.travelStatus,
      condition: input.condition,
    })
    const finalQuantityKg =
      input.finalQuantityKg.trim() && Number.isFinite(Number(input.finalQuantityKg))
        ? Math.max(0, Math.round(Number(input.finalQuantityKg)))
        : null
    const origin = (dataset.originRegions ?? []).find((item) => item.id === input.originId)
    if (!origin) return { ok: false, message: 'Select a valid origin.' }

    let completionDate = existing.completionDate
    if (complete && !completionDate) completionDate = now
    if (!complete && completionDate) completionDate = null

    const updated: ContainerRecord = {
      ...existing,
      expeditionId: expedition?.id ?? CUSTOM_PREFIX,
      expedition: expedition?.name ?? 'Custom',
      prefix: parts.prefix,
      containerNumber: parts.containerNumber,
      fullContainerNumber: parts.fullContainerNumber,
      originId: origin.id,
      origin: origin.name,
      destination: input.destination.trim(),
      travelStatus: input.travelStatus,
      quarantineStatus: input.quarantineStatus,
      condition: input.condition,
      blNumber: input.blNumber.trim(),
      shipName: input.shipName.trim(),
      finalQuantityKg,
      operationalMonth: input.operationalMonth,
      completionDate,
      updatedAt: now,
      updatedAtBy: CURRENT_OPERATOR,
    }

    const entries: ContainerStatusHistory[] = []
    const push = (field: string, previous: string, next: string) => {
      if (previous === next) return
      entries.push({
        id: newId('container-hist'),
        containerId: existing.id,
        field,
        previousValue: previous || '—',
        newValue: next || '—',
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: reason.trim() || null,
      })
    }
    push('Expedition', existing.expedition, updated.expedition)
    push('Container number', existing.fullContainerNumber, updated.fullContainerNumber)
    push('Origin', existing.origin, updated.origin)
    push('Destination', existing.destination, updated.destination)
    push('Travel status', travelStatusLabel(existing.travelStatus), travelStatusLabel(updated.travelStatus))
    push(
      'Quarantine status',
      quarantineStatusLabel(existing.quarantineStatus),
      quarantineStatusLabel(updated.quarantineStatus),
    )
    push('Condition', conditionLabel(existing.condition), conditionLabel(updated.condition))
    push('BL number', existing.blNumber, updated.blNumber)
    push('Ship name', existing.shipName, updated.shipName)
    push(
      'Final quantity',
      existing.finalQuantityKg != null ? `${formatInteger(existing.finalQuantityKg)} KG` : '—',
      updated.finalQuantityKg != null ? `${formatInteger(updated.finalQuantityKg)} KG` : '—',
    )
    if (existing.completionDate !== completionDate) {
      entries.push({
        id: newId('container-hist'),
        containerId: existing.id,
        field: 'Completion',
        previousValue: existing.completionDate ? 'Completed' : 'Active',
        newValue: completionDate ? 'Completed' : 'Reopened (active)',
        changedBy: CURRENT_OPERATOR,
        changedAt: now,
        note: reason.trim() || null,
      })
    }

    setDataset((current) => ({
      ...current,
      containers: (current.containers ?? []).map((container) =>
        container.id === id ? updated : container,
      ),
      containerHistory: [...(current.containerHistory ?? []), ...entries],
    }))
    showToast(`Container ${updated.fullContainerNumber} updated`)
    return {
      ok: true,
      message: entries.length
        ? `Saved ${entries.length} change${entries.length === 1 ? '' : 's'}.`
        : 'No changes to save.',
    }
  }

  const onAddExpedition = (input: ExpeditionInput): MasterDataResult => {
    const expeditions = dataset.expeditions ?? []
    const name = input.name.trim()
    const prefix = sanitizePrefix(input.prefix)
    if (!name) return { ok: false, message: 'Expedition name is required.' }
    if (!/^[A-Z]{2,4}$/.test(prefix)) {
      return { ok: false, message: 'Default prefix must be 2–4 letters (e.g. SPNU).' }
    }
    if (
      expeditions.some(
        (item) =>
          item.name.toLowerCase() === name.toLowerCase() ||
          item.prefix.toUpperCase() === prefix,
      )
    ) {
      return { ok: false, message: `Expedition ${name} or prefix ${prefix} already exists.` }
    }
    const expedition: ExpeditionRecord = { id: newId('expedition'), name, prefix }
    setDataset((current) => ({
      ...current,
      expeditions: [...(current.expeditions ?? []), expedition].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }))
    return { ok: true, message: `Expedition ${name} added.` }
  }

  const onDeleteExpedition = (id: string): MasterDataResult => {
    const expedition = (dataset.expeditions ?? []).find((item) => item.id === id)
    if (!expedition) return { ok: false, message: 'Expedition not found.' }
    const used = (dataset.containers ?? []).filter(
      (container) => container.expeditionId === id,
    ).length
    if (used > 0) {
      return {
        ok: false,
        message: `Cannot remove ${expedition.name}: used by ${used} containers.`,
      }
    }
    setDataset((current) => ({
      ...current,
      expeditions: (current.expeditions ?? []).filter((item) => item.id !== id),
    }))
    return { ok: true, message: `Expedition ${expedition.name} removed.` }
  }

  const onCreatePud = (input: PudInput): MasterDataResult => {
    const factory = dataset.factories.find((item) => item.id === input.factoryId)
    if (!factory) return { ok: false, message: 'Select a physical factory.' }
    const supplier = input.supplier.trim()
    if (!supplier) return { ok: false, message: 'Supplier / purchasing company is required.' }
    const price = Number(input.priceIdrPerKg)
    const quantityKg = Number(input.quantityKg)
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, message: 'Purchase price must be greater than zero.' }
    }
    if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
      return { ok: false, message: 'Delivery quantity must be greater than zero.' }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) {
      return { ok: false, message: 'Enter a valid delivery date.' }
    }
    const totalValueIdr = pudTotalValue(quantityKg, price)
    const amountPaid = input.amountPaidIdr.trim() && Number.isFinite(Number(input.amountPaidIdr))
      ? Math.max(0, Math.round(Number(input.amountPaidIdr)))
      : input.paymentStatus === 'paid'
        ? totalValueIdr
        : 0
    const now = new Date().toISOString()
    const record: PudTransaction = {
      id: newId('pud'),
      referenceNo: pudReference(input.date),
      date: input.date,
      factoryId: factory.id,
      factory: factory.name,
      supplier,
      priceIdrPerKg: price,
      quantityKg: Math.round(quantityKg),
      totalValueIdr,
      paymentStatus: derivePudPaymentStatus(totalValueIdr, amountPaid),
      notes: input.notes.trim() || null,
      createdAt: now,
      updatedAt: now,
      createdBy: CURRENT_OPERATOR,
      updatedAtBy: CURRENT_OPERATOR,
    }
    const payments: PudPayment[] =
      amountPaid > 0
        ? [
            {
              id: newId('pud-pay'),
              transactionId: record.id,
              date: input.date,
              amountIdr: amountPaid,
              notes: null,
              createdBy: CURRENT_OPERATOR,
              createdAt: now,
            },
          ]
        : []
    setDataset((current) => ({
      ...current,
      pudTransactions: [...(current.pudTransactions ?? []), record],
      pudPayments: [...(current.pudPayments ?? []), ...payments],
    }))
    showToast(`PUD ${record.referenceNo} recorded`)
    return { ok: true, message: `PUD ${record.referenceNo} recorded. Factory deposits unchanged.` }
  }

  const onUpdatePud = (id: string, input: PudInput): MasterDataResult => {
    const transactions = dataset.pudTransactions ?? []
    const existing = transactions.find((transaction) => transaction.id === id)
    if (!existing) return { ok: false, message: 'PUD transaction not found.' }
    const factory = dataset.factories.find((item) => item.id === input.factoryId)
    if (!factory) return { ok: false, message: 'Select a physical factory.' }
    const supplier = input.supplier.trim()
    if (!supplier) return { ok: false, message: 'Supplier / purchasing company is required.' }
    const price = Number(input.priceIdrPerKg)
    const quantityKg = Number(input.quantityKg)
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(quantityKg) || quantityKg <= 0) {
      return { ok: false, message: 'Price and quantity must be greater than zero.' }
    }
    const payments = dataset.pudPayments ?? []
    const totalValueIdr = pudTotalValue(quantityKg, price)
    const paid = payments
      .filter((payment) => payment.transactionId === id)
      .reduce((sum, payment) => sum + payment.amountIdr, 0)
    const now = new Date().toISOString()
    const updated: PudTransaction = {
      ...existing,
      factoryId: factory.id,
      factory: factory.name,
      supplier,
      priceIdrPerKg: price,
      quantityKg: Math.round(quantityKg),
      totalValueIdr,
      paymentStatus: derivePudPaymentStatus(totalValueIdr, paid),
      notes: input.notes.trim() || null,
      updatedAt: now,
      updatedAtBy: CURRENT_OPERATOR,
    }
    setDataset((current) => ({
      ...current,
      pudTransactions: (current.pudTransactions ?? []).map((transaction) =>
        transaction.id === id ? updated : transaction,
      ),
    }))
    showToast(`PUD ${updated.referenceNo} updated`)
    return { ok: true, message: 'PUD transaction updated.' }
  }

  const onRecordPudPayment = (
    transactionId: string,
    amountIdr: number,
    date: string,
    notes: string,
  ): MasterDataResult => {
    const transaction = (dataset.pudTransactions ?? []).find((item) => item.id === transactionId)
    if (!transaction) return { ok: false, message: 'PUD transaction not found.' }
    if (!Number.isFinite(amountIdr) || amountIdr <= 0) {
      return { ok: false, message: 'Payment amount must be greater than zero.' }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
      return { ok: false, message: 'Enter a valid payment date.' }
    }
    const now = new Date().toISOString()
    const payments = dataset.pudPayments ?? []
    const paidBefore = payments
      .filter((payment) => payment.transactionId === transactionId)
      .reduce((sum, payment) => sum + payment.amountIdr, 0)
    const payment: PudPayment = {
      id: newId('pud-pay'),
      transactionId,
      date,
      amountIdr: Math.round(amountIdr),
      notes: notes.trim() || null,
      createdBy: CURRENT_OPERATOR,
      createdAt: now,
    }
    const newPaid = paidBefore + payment.amountIdr
    setDataset((current) => ({
      ...current,
      pudPayments: [...(current.pudPayments ?? []), payment],
      pudTransactions: (current.pudTransactions ?? []).map((item) =>
        item.id === transactionId
          ? {
              ...item,
              paymentStatus: derivePudPaymentStatus(item.totalValueIdr, newPaid),
              updatedAt: now,
              updatedAtBy: CURRENT_OPERATOR,
            }
          : item,
      ),
    }))
    showToast(`Payment recorded for ${transaction.referenceNo}`)
    return { ok: true, message: 'Payment recorded.' }
  }

  const onDeletePud = (id: string): MasterDataResult => {
    const transaction = (dataset.pudTransactions ?? []).find((item) => item.id === id)
    if (!transaction) return { ok: false, message: 'PUD transaction not found.' }
    setDataset((current) => ({
      ...current,
      pudTransactions: (current.pudTransactions ?? []).filter((item) => item.id !== id),
      pudPayments: (current.pudPayments ?? []).filter((payment) => payment.transactionId !== id),
    }))
    showToast(`PUD ${transaction.referenceNo} deleted`)
    return { ok: true, message: 'PUD transaction deleted.' }
  }

  const pageProps: DashboardPageProps = {
    dataset,
    deliveries: filteredDeliveries,
    filters,
    summary,
    quality,
    factorySummaries,
    buyerSummaries,
    logistics,
    financial,
    onOpenDelivery: setSelectedDelivery,
    onFocusFactory,
    onFocusBuyer,
    onFocusRoute,
    onFilterChange,
    onExportCsv,
    onExportExcel,
    onPrint,
    onImportClick,
    isExporting,
    onImportFile,
    isImporting,
    onResetSnapshot,
    cleanDeliveryStart: onCleanDeliveryStart,
    storageError,
    onExportQualityCsv,
    onUpdateSettings: updateSettings,
    onCreateDeliveries,
    onUpdateDelivery,
    onDeleteDelivery,
    onAddFactory,
    onAddBuyer,
    onAddOrigin,
    onDeleteFactory,
    onDeleteBuyer,
    onDeleteOrigin,
    onToggleOriginStatus,
    onToggleFactoryStatus,
    onToggleBuyerStatus,
    onCreateContainer,
    onUpdateContainer,
    onAddExpedition,
    onDeleteExpedition,
    onCreatePud,
    onUpdatePud,
    onRecordPudPayment,
    onDeletePud,
    onCreateDeposit,
    onDeleteDeposit,
    onSettleOverloading,
  }

  const renderPage = () => {
    switch (page) {
      case 'delivery':
        return <DeliveryRecap {...pageProps} />
      case 'factory':
        return <FactoryAnalysis {...pageProps} />
      case 'deposits':
        return <FactoryDeposits {...pageProps} />
      case 'containers':
        return <ContainerManagement {...pageProps} />
      case 'pud':
        return <PudProcurement {...pageProps} />
      case 'buyer':
        return <BuyerAnalysis {...pageProps} />
      case 'matrix':
        return <DistributionMatrix {...pageProps} />
      case 'logistics':
        return <LogisticsAnalysis {...pageProps} />
      case 'financial':
        return <FinancialAnalysis {...pageProps} />
      case 'quality':
        return <DataQuality {...pageProps} />
      case 'master':
        return <MasterData {...pageProps} />
      case 'settings':
        return <SettingsPage {...pageProps} />
      case 'executive':
      default:
        return <ExecutiveOverview {...pageProps} />
    }
  }

  if (isSupabaseConfigured && authLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-card auth-loading">
          <span className="auth-logo">MGB</span>
          <Loader2 size={22} className="spin" />
          <p>Connecting…</p>
        </div>
      </div>
    )
  }

  if (isSupabaseConfigured && !session) {
    return <AuthGate />
  }

  return (
    <div className="app-shell">
      <aside className={clsx('sidebar', mobileOpen && 'open')}>
        <div className="brand">
          <img src="/mgb-logo.jpeg" alt="Mahaka Gama Borneo" className="brand-logo" />
          <div className="brand-copy">
            <strong>MGB</strong>
            <span>PKS Business Intelligence</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.page}
                    type="button"
                    className={clsx('nav-item', page === item.page && 'active')}
                    onClick={() => navigate(item.page)}
                    aria-current={page === item.page ? 'page' : undefined}
                  >
                    <span className="nav-icon">
                      <Icon size={17} strokeWidth={2} />
                    </span>
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="workspace-avatar">MGB</div>
          <div>
            <strong>Management workspace</strong>
            <span>{formatInteger(dataset.deliveries.length)} delivery records</span>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <div className="crumb">
              <span>Mahaka Gama Borneo</span>
              <span className="crumb-sep">/</span>
              <strong>{PAGE_META[page].crumb}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <MonthSelector
              value={filters.month}
              onChange={(month) => onFilterChange({ month })}
              availableMonths={options.months}
            />
            {isSupabaseConfigured ? (
              <>
                <span
                  className={clsx(
                    'cloud-status',
                    cloudState === 'error' && 'cloud-status-error',
                    cloudState === 'loading' && 'cloud-status-loading',
                  )}
                  title={
                    cloudState === 'error'
                      ? `Cloud sync failed: ${cloudError ?? 'unknown'}`
                      : cloudState === 'loading'
                        ? 'Syncing with Supabase…'
                        : 'All changes saved to Supabase'
                  }
                >
                  <span className="cloud-dot" />
                  {cloudState === 'error'
                    ? `Sync error: ${cloudError ?? 'unknown'}`
                    : cloudState === 'loading'
                      ? 'Syncing…'
                      : 'Cloud synced'}
                </span>
                <Button size="sm" variant="ghost" onClick={onSaveCloudNow} disabled={cloudState === 'loading'}>
                  {cloudState === 'loading' ? <Loader2 size={14} className="spin" /> : <Database size={14} />}
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={onSignOut}>
                  Sign out
                </Button>
              </>
            ) : null}
            <Badge tone="green" dot>
              Snapshot · {formatDate(dataset.meta.lastDate)}
            </Badge>
            <span className="topbar-date">
              <CalendarDays size={14} />
              {formatTodayLong()} · WITA
            </span>
            <Button size="sm" variant="primary" onClick={() => onOpenPdfExport('full')}>
              <Download size={14} />
              Download PDF
            </Button>
            <Button size="sm" variant="secondary" onClick={onExportExcel} disabled={isExporting}>
              <FileSpreadsheet size={14} />
              Export
            </Button>
            <Button size="sm" variant="ghost" onClick={onPrint} aria-label="Print report">
              <Printer size={15} />
            </Button>
            <div className="topbar-avatar">MGB</div>
          </div>
        </header>

        <FilterBar
          filters={filters}
          onChange={onFilterChange}
          onReset={onResetFilters}
          options={options}
          defaultFrom={defaultFilters.from}
          defaultTo={defaultFilters.to}
          resultCount={filteredDeliveries.length}
          totalCount={dataset.deliveries.length}
        />

        <main className="content" id="main-content">
          {renderPage()}
        </main>

        <footer className="app-footer">
          <span>Mahaka Gama Borneo | Cangkang Sawit Operations</span>
          <span>
            <Database size={12} /> {formatInteger(dataset.deliveries.length)} records ·{' '}
            {dataset.meta.quantityUnit} · local-first workspace
          </span>
          <span>{PAGE_META[page].label}</span>
        </footer>
      </div>

      <DeliveryDrawer delivery={selectedDelivery} onClose={() => setSelectedDelivery(null)} />

      <PdfExportModal
        open={pdfModalOpen}
        defaultType={pdfDefaultType}
        periodHint={formatFilterSummary(filters) || 'All records'}
        generating={isGeneratingPdf}
        onClose={() => setPdfModalOpen(false)}
        onGenerate={onGeneratePdf}
      />

      {toast ? (
        <div className={clsx('toast', toast.tone === 'error' && 'toast-error')} role="status">
          {toast.tone === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  )
}