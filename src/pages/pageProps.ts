import type {
  BuyerInput,
  BuyerSummary,
  ContainerInput,
  DashboardFilters,
  DataQualitySummary,
  Dataset,
  Delivery,
  DeliveryEditInput,
  DepositInput,
  ExpeditionInput,
  FactoryInput,
  FactorySummary,
  FinancialSummary,
  LogisticsSummary,
  MasterDataResult,
  ImportResult,
  OriginInput,
  OverloadingSettlementInput,
  PudInput,
} from '../types'
import type { summarizeDeliveries } from '../lib/dataEngine'

type Summary = ReturnType<typeof summarizeDeliveries>

export interface DashboardPageProps {
  dataset: Dataset
  deliveries: Delivery[]
  filters: DashboardFilters
  summary: Summary
  quality: DataQualitySummary
  factorySummaries: FactorySummary[]
  buyerSummaries: BuyerSummary[]
  logistics: LogisticsSummary
  financial: FinancialSummary
  onOpenDelivery: (delivery: Delivery) => void
  onFocusFactory: (factory: string) => void
  onFocusBuyer: (buyer: string) => void
  onFocusRoute: (factory: string, buyer: string) => void
  onFilterChange: (patch: Partial<DashboardFilters>) => void
  onExportCsv: () => void
  onExportExcel: () => void
  onPrint: () => void
  onImportClick: () => void
  isExporting: boolean
  onImportFile: (file: File, mode: 'append' | 'replace') => Promise<ImportResult>
  isImporting: boolean
  onResetSnapshot: () => void
  cleanDeliveryStart: () => void
  storageError: string
  onExportQualityCsv: () => void
  onUpdateSettings: (patch: Partial<Dataset['settings']>) => void
  onCreateDeliveries: (deliveries: Delivery[]) => void
  onUpdateDelivery: (id: string, input: DeliveryEditInput, reason: string) => MasterDataResult
  onDeleteDelivery: (id: string) => void
  onAddFactory: (input: FactoryInput) => MasterDataResult
  onAddBuyer: (input: BuyerInput) => MasterDataResult
  onAddOrigin: (input: OriginInput) => MasterDataResult
  onDeleteOrigin: (id: string) => MasterDataResult
  onToggleOriginStatus: (id: string) => MasterDataResult
  onDeleteFactory: (id: string) => MasterDataResult
  onDeleteBuyer: (id: string) => MasterDataResult
  onToggleFactoryStatus: (id: string) => MasterDataResult
  onToggleBuyerStatus: (id: string) => MasterDataResult
  onCreateDeposit: (input: DepositInput) => MasterDataResult
  onDeleteDeposit: (id: string) => MasterDataResult
  onSettleOverloading: (input: OverloadingSettlementInput) => MasterDataResult
  onCreateContainer: (input: ContainerInput) => MasterDataResult
  onUpdateContainer: (id: string, input: ContainerInput, reason: string) => MasterDataResult
  onAddExpedition: (input: ExpeditionInput) => MasterDataResult
  onDeleteExpedition: (id: string) => MasterDataResult
  onCreatePud: (input: PudInput) => MasterDataResult
  onUpdatePud: (id: string, input: PudInput) => MasterDataResult
  onRecordPudPayment: (transactionId: string, amountIdr: number, date: string, notes: string) => MasterDataResult
  onDeletePud: (id: string) => MasterDataResult
}