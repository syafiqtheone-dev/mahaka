import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import {
  CalendarRange,
  Check,
  Copy,
  FileDown,
  History,
  PackageCheck,
  Pencil,
  Plus,
  Scale,
  Truck,
  Trash2,
  Upload,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InfoNote,
  PageHeader,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  StatStrip,
  StatusBadge,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import { DataTable } from '../components/DataTable'
import { AddDeliveryModal } from '../components/AddDeliveryModal'
import { EditDeliveryModal } from '../components/EditDeliveryModal'
import { EditHistoryModal } from '../components/EditHistoryModal'
import { RowActionsMenu } from '../components/RowActionsMenu'
import type { Delivery } from '../types'
import {
  buildDailySummary,
  buildWeeklySummary,
  buildMonthlySummary,
  getDeliveryQuantity,
} from '../lib/dataEngine'
import {
  formatDate,
  formatInteger,
  formatQuantity,
  formatPct,
  monthLabel,
} from '../lib/format'
import { getDeliveryCode } from '../lib/referenceCode'
import {
  buildBuyerIdentityLookup,
  lookupBuyerIdentity,
} from '../lib/buyerIdentity'

type RecapView = 'transactions' | 'daily' | 'weekly' | 'monthly' | 'factory' | 'buyer'

export function DeliveryRecap({
  dataset,
  deliveries,
  summary,
  factorySummaries,
  buyerSummaries,
  onOpenDelivery,
  onFocusFactory,
  onFocusBuyer,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
  onCreateDeliveries,
  onUpdateDelivery,
  onDeleteDelivery,
}: DashboardPageProps) {
  const [view, setView] = useState<RecapView>('transactions')
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Delivery | null>(null)
  const [historyFor, setHistoryFor] = useState<Delivery | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const buyerIdentity = useMemo(
    () => buildBuyerIdentityLookup(dataset.buyers),
    [dataset.buyers],
  )
  const daily = useMemo(() => buildDailySummary(deliveries), [deliveries])
  const weekly = useMemo(
    () => buildWeeklySummary(deliveries, dataset.settings.monthlyTargetMt),
    [deliveries, dataset.settings.monthlyTargetMt],
  )
  const monthly = useMemo(
    () => buildMonthlySummary(deliveries, dataset.settings.monthlyTargetMt),
    [deliveries, dataset.settings.monthlyTargetMt],
  )
  const searched = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return deliveries
    return deliveries.filter((delivery) => {
      const identity = lookupBuyerIdentity(
        delivery.buyer,
        buyerIdentity,
        dataset.buyers,
      )
      return [
        delivery.referenceNo,
        delivery.deliveryCode,
        getDeliveryCode(delivery),
        delivery.date,
        delivery.factory,
        delivery.buyer,
        identity.shortLabel,
        identity.fullName,
        delivery.supplier,
        delivery.origin,
        delivery.truckPlate,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [deliveries, search, buyerIdentity, dataset.buyers])

  const copyCode = (code: string) => {
    const done = () => {
      setCopiedCode(code)
      window.setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), 1500)
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(done).catch(done)
    } else {
      done()
    }
  }

  const transactionTable = (
    <DataTable<Delivery>
      columns={[
        {
          key: 'date',
          header: 'Date',
          sortValue: (row) => row.date,
          render: (row) => <span className="table-date">{formatDate(row.date)}</span>,
        },
        {
          key: 'week',
          header: 'Week',
          sortValue: (row) => row.week,
          render: (row) => <Badge tone="neutral">W{row.week}</Badge>,
        },
        {
          key: 'factory',
          header: 'Factory',
          sortValue: (row) => row.factory,
          render: (row) => <span className="table-strong">{row.factory}</span>,
        },
        {
          key: 'buyer',
          header: 'Buyer',
          sortValue: (row) => row.buyer,
          render: (row) => {
            const identity = lookupBuyerIdentity(
              row.buyer,
              buyerIdentity,
              dataset.buyers,
            )
            return (
              <span className="table-strong" title={identity.fullName}>
                <span
                  className="table-buyer-dot"
                  style={{ background: identity.color }}
                  aria-hidden="true"
                />
                {identity.shortLabel}
              </span>
            )
          },
        },
        {
          key: 'supplier',
          header: 'Supplier',
          sortValue: (row) => row.supplier,
          render: (row) => row.supplier,
        },
        {
          key: 'origin',
          header: 'Origin',
          sortValue: (row) => row.originCode,
          render: (row) => <Badge tone="blue">{row.originCode}</Badge>,
        },
        {
          key: 'truckPlate',
          header: 'Plate number',
          sortValue: (row) => row.truckPlate,
          render: (row) => <span className="table-mono">{row.truckPlate}</span>,
        },
        {
          key: 'quantityMt',
          header: 'Quantity',
          align: 'right',
          sortValue: (row) => getDeliveryQuantity(row),
          render: (row) => <b>{formatQuantity(getDeliveryQuantity(row))}</b>,
        },
        {
          key: 'status',
          header: 'Status',
          sortValue: (row) => row.status,
          render: (row) => <StatusBadge status={row.status} />,
        },
        {
          key: 'referenceNo',
          header: 'Reference',
          sortValue: (row) => getDeliveryCode(row),
          render: (row) => {
            const code = getDeliveryCode(row)
            return (
              <span className="table-ref ref-with-copy">
                <span>{code}</span>
                <button
                  type="button"
                  className="ref-copy"
                  onClick={(event) => {
                    event.stopPropagation()
                    copyCode(code)
                  }}
                  aria-label={`Copy reference code ${code}`}
                  title="Copy reference code"
                >
                  {copiedCode === code ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </span>
            )
          },
        },
        {
          key: 'commodityCode',
          header: 'Commodity',
          sortValue: (row) => row.commodityCode ?? '',
          render: (row) => row.commodityCode ?? '—',
        },
        {
          key: 'actions',
          header: '',
          align: 'right',
          sortable: false,
          render: (row) => (
            <RowActionsMenu
              actions={[
                {
                  label: 'Edit delivery',
                  icon: <Pencil size={14} />,
                  onClick: () => setEditing(row),
                },
                {
                  label: 'Delete delivery',
                  icon: <Trash2 size={14} />,
                  onClick: () => onDeleteDelivery(row.id),
                },
                {
                  label: 'View edit history',
                  icon: <History size={14} />,
                  onClick: () => setHistoryFor(row),
                },
                {
                  label: 'Copy reference code',
                  icon: <Copy size={14} />,
                  onClick: () => copyCode(getDeliveryCode(row)),
                },
              ]}
            />
          ),
        },
      ]}
      rows={searched}
      rowKey={(row) => row.id}
      pageSize={10}
      onRowClick={onOpenDelivery}
      emptyTitle="No delivery records"
      emptyDescription="Adjust the global filters or import a delivery file."
    />
  )

  const dailyTable = (
    <DataTable
      columns={[
        {
          key: 'date',
          header: 'Date',
          sortValue: (row) => row.date,
          render: (row) => <span className="table-date">{formatDate(row.date, 'long')}</span>,
        },
        {
          key: 'trips',
          header: 'Transactions',
          align: 'right',
          sortValue: (row) => row.trips,
          render: (row) => formatInteger(row.trips),
        },
        {
          key: 'quantityMt',
          header: 'Delivered',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
        },
        {
          key: 'cumulativeMt',
          header: 'Cumulative',
          align: 'right',
          sortValue: (row) => row.cumulativeMt,
          render: (row) => formatQuantity(row.cumulativeMt),
        },
        {
          key: 'share',
          header: 'Share',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => formatPct(summary.totalQuantityMt ? (row.quantityMt / summary.totalQuantityMt) * 100 : 0),
        },
      ]}
      rows={daily}
      rowKey={(row) => row.date}
      pageSize={10}
      emptyTitle="No daily records"
    />
  )

  const weeklyTable = (
    <DataTable
      columns={[
        {
          key: 'week',
          header: 'Week',
          sortValue: (row) => row.week,
          render: (row) => <span className="table-strong">{row.label}</span>,
        },
        {
          key: 'trips',
          header: 'Transactions',
          align: 'right',
          sortValue: (row) => row.trips,
          render: (row) => formatInteger(row.trips),
        },
        {
          key: 'quantityMt',
          header: 'Delivered',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
        },
        {
          key: 'targetMt',
          header: 'Pro-rata target',
          align: 'right',
          sortValue: (row) => row.targetMt,
          render: (row) => formatQuantity(row.targetMt),
        },
        {
          key: 'achievementPct',
          header: 'Achievement',
          align: 'right',
          sortValue: (row) => row.achievementPct,
          render: (row) => (
            <Badge tone={row.achievementPct >= 100 ? 'green' : row.achievementPct >= 70 ? 'amber' : 'red'}>
              {formatPct(row.achievementPct)}
            </Badge>
          ),
        },
        {
          key: 'variance',
          header: 'Variance',
          align: 'right',
          sortValue: (row) => row.quantityMt - row.targetMt,
          render: (row) => (
            <span className={row.quantityMt >= row.targetMt ? 'text-green' : 'text-amber'}>
              {row.quantityMt >= row.targetMt ? '+' : ''}
              {formatQuantity(row.quantityMt - row.targetMt)}
            </span>
          ),
        },
      ]}
      rows={weekly}
      rowKey={(row) => String(row.week)}
      pageSize={10}
      emptyTitle="No weekly records"
    />
  )

  const monthlyTable = (
    <DataTable
      columns={[
        {
          key: 'month',
          header: 'Month',
          sortValue: (row) => row.month,
          render: (row) => <span className="table-strong">{monthLabel(row.month)}</span>,
        },
        {
          key: 'trips',
          header: 'Transactions',
          align: 'right',
          sortValue: (row) => row.trips,
          render: (row) => formatInteger(row.trips),
        },
        {
          key: 'quantityMt',
          header: 'Delivered',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
        },
        {
          key: 'targetMt',
          header: 'Target',
          align: 'right',
          sortValue: (row) => row.targetMt,
          render: (row) => formatQuantity(row.targetMt),
        },
        {
          key: 'achievementPct',
          header: 'Achievement',
          align: 'right',
          sortValue: (row) => row.achievementPct,
          render: (row) => (
            <Badge tone={row.achievementPct >= 100 ? 'green' : row.achievementPct >= 70 ? 'amber' : 'red'}>
              {formatPct(row.achievementPct)}
            </Badge>
          ),
        },
        {
          key: 'variance',
          header: 'Variance',
          align: 'right',
          sortValue: (row) => row.quantityMt - row.targetMt,
          render: (row) => (
            <span className={row.quantityMt >= row.targetMt ? 'text-green' : 'text-amber'}>
              {row.quantityMt >= row.targetMt ? '+' : ''}
              {formatQuantity(row.quantityMt - row.targetMt)}
            </span>
          ),
        },
      ]}
      rows={monthly}
      rowKey={(row) => row.month}
      pageSize={10}
      emptyTitle="No monthly records"
    />
  )

  const factoryTable = (
    <DataTable
      columns={[
        {
          key: 'factory',
          header: 'Factory',
          sortValue: (row) => row.quantityMt,
          render: (row) => <span className="table-strong">{row.factory}</span>,
        },
        {
          key: 'quantityMt',
          header: 'Delivered',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
        },
        {
          key: 'trips',
          header: 'Transactions',
          align: 'right',
          sortValue: (row) => row.trips,
          render: (row) => formatInteger(row.trips),
        },
        {
          key: 'buyers',
          header: 'Buyers',
          align: 'right',
          sortValue: (row) => row.buyers,
          render: (row) => formatInteger(row.buyers),
        },
        {
          key: 'contributionPct',
          header: 'Contribution',
          align: 'right',
          sortValue: (row) => row.contributionPct,
          render: (row) => formatPct(row.contributionPct),
        },
        {
          key: 'averageDailyMt',
          header: 'Avg daily',
          align: 'right',
          sortValue: (row) => row.averageDailyMt,
          render: (row) => formatQuantity(row.averageDailyMt),
        },
        {
          key: 'lastDelivery',
          header: 'Last delivery',
          sortValue: (row) => row.lastDelivery,
          render: (row) => formatDate(row.lastDelivery),
        },
        {
          key: 'focus',
          header: '',
          align: 'right',
          sortable: false,
          render: (row) => (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onFocusFactory(row.factory)}
            >
              Focus
            </Button>
          ),
        },
      ]}
      rows={factorySummaries}
      rowKey={(row) => row.factory}
      pageSize={10}
      emptyTitle="No factory records"
      onRowClick={(row) => onFocusFactory(row.factory)}
    />
  )

  const buyerTable = (
    <DataTable
      columns={[
        {
          key: 'buyer',
          header: 'Buyer',
          sortValue: (row) => row.quantityMt,
          render: (row) => {
            const identity = lookupBuyerIdentity(
              row.buyer,
              buyerIdentity,
              dataset.buyers,
            )
            return (
              <span className="table-strong" title={identity.fullName}>
                <span
                  className="table-buyer-dot"
                  style={{ background: identity.color }}
                  aria-hidden="true"
                />
                {identity.shortLabel}
              </span>
            )
          },
        },
        {
          key: 'quantityMt',
          header: 'Received',
          align: 'right',
          sortValue: (row) => row.quantityMt,
          render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
        },
        {
          key: 'trips',
          header: 'Transactions',
          align: 'right',
          sortValue: (row) => row.trips,
          render: (row) => formatInteger(row.trips),
        },
        {
          key: 'factories',
          header: 'Factories',
          align: 'right',
          sortValue: (row) => row.factories,
          render: (row) => formatInteger(row.factories),
        },
        {
          key: 'contributionPct',
          header: 'Contribution',
          align: 'right',
          sortValue: (row) => row.contributionPct,
          render: (row) => formatPct(row.contributionPct),
        },
        {
          key: 'averagePerTripMt',
          header: 'Avg / trip',
          align: 'right',
          sortValue: (row) => row.averagePerTripMt,
          render: (row) => formatQuantity(row.averagePerTripMt),
        },
        {
          key: 'lastDelivery',
          header: 'Last delivery',
          sortValue: (row) => row.lastDelivery,
          render: (row) => formatDate(row.lastDelivery),
        },
        {
          key: 'focus',
          header: '',
          align: 'right',
          sortable: false,
          render: (row) => (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onFocusBuyer(row.buyer)}
            >
              Focus
            </Button>
          ),
        },
      ]}
      rows={buyerSummaries}
      rowKey={(row) => row.buyer}
      pageSize={10}
      emptyTitle="No buyer records"
      onRowClick={(row) => onFocusBuyer(row.buyer)}
    />
  )

  const tables: Record<RecapView, ReactElement> = {
    transactions: transactionTable,
    daily: dailyTable,
    weekly: weeklyTable,
    monthly: monthlyTable,
    factory: factoryTable,
    buyer: buyerTable,
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="DELIVERY RECAPITULATION"
        title="Delivery Recapitulation"
        description="Transaction-level delivery history and daily, weekly, monthly, factory, and buyer summaries. All quantities are normalised to metric tonnes."
        actions={
          <div className="header-actions">
            <ExportActions
              onExportCsv={onExportCsv}
              onExportExcel={onExportExcel}
              onPrint={onPrint}
              isExporting={isExporting}
            />
            <Button size="sm" variant="secondary" onClick={onImportClick}>
              <Upload size={14} />
              Import
            </Button>
            <Button size="sm" variant="primary" onClick={() => setShowAdd(true)}>
              <Plus size={14} />
              Add delivery
            </Button>
          </div>
        }
      />

      <StatStrip
        items={[
          { label: 'Delivered volume', value: formatQuantity(summary.totalQuantityMt), tone: 'green' },
          { label: 'Transactions', value: formatInteger(summary.totalTrips) },
          { label: 'Average / trip', value: formatQuantity(summary.averagePerTripMt) },
          { label: 'Active days', value: formatInteger(summary.uniqueDates), tone: 'blue' },
          { label: 'Factories / buyers', value: `${summary.uniqueFactories} / ${summary.uniqueBuyers}` },
        ]}
      />

      <InfoNote>
        <b>Quantity basis.</b> Analytics use accepted quantity first, then received, dispatched, and
        ordered. Cancelled transactions remain visible but are excluded from delivered volume.{' '}
        <span className="note-inline">
          <Scale size={13} /> No transaction is double-counted.
        </span>
      </InfoNote>

      <Card className="recap-card">
        <div className="recap-toolbar">
          <div>
            <SectionHeader
              title="Delivery records"
              subtitle="Search, sort, paginate, and drill into any transaction."
            />
          </div>
          <div className="recap-toolbar-actions">
            {view === 'transactions' ? (
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search reference, factory, buyer, truck…"
              />
            ) : null}
            <Button size="sm" variant="secondary" onClick={onExportCsv}>
              <FileDown size={14} />
              CSV
            </Button>
          </div>
        </div>
        <div className="recap-tabs">
          <SegmentedControl<RecapView>
            value={view}
            onChange={setView}
            ariaLabel="Recapitulation view"
            options={[
              { value: 'transactions', label: 'Transactions' },
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'factory', label: 'Factory' },
              { value: 'buyer', label: 'Buyer' },
            ]}
          />
          <div className="recap-legend">
            <Badge tone="green" dot>
              {formatInteger(deliveries.length)} records
            </Badge>
            <Badge tone="neutral">
              <CalendarRange size={12} /> {daily.length} days
            </Badge>
            <Badge tone="neutral">
              <PackageCheck size={12} /> {formatQuantity(summary.totalQuantityMt)}
            </Badge>
          </div>
        </div>
        {view === 'transactions' && !searched.length ? (
          <EmptyState
            title="No transactions match the current search"
            description="Clear the search or adjust the global filters."
            icon={Truck}
            action={
              <Button size="sm" variant="secondary" onClick={() => setSearch('')}>
                Clear search
              </Button>
            }
          />
        ) : (
          tables[view]
        )}
      </Card>

      <div className="recap-note-grid">
        <Card>
          <SectionHeader title="Weekly view" subtitle="Week numbers use the ISO calendar." />
          <div className="recap-note">
            <span className="recap-note-icon">
              <CalendarRange size={18} />
            </span>
            <p>
              Weekly targets are shown as a pro-rata allocation of the monthly target
              ({formatQuantity(dataset.settings.monthlyTargetMt / 4)} per week). They are a planning aid, not
              a separate approved target.
            </p>
          </div>
        </Card>
        <Card>
          <SectionHeader title="Drill-down" subtitle="Every transaction keeps its original record." />
          <div className="recap-note">
            <span className="recap-note-icon">
              <PackageCheck size={18} />
            </span>
            <p>
              Click a transaction row to inspect factory, buyer, supplier, origin, destination, truck,
              quantity reconciliation, and any financial fields that have been supplied.
            </p>
          </div>
        </Card>
      </div>

      <AddDeliveryModal
        dataset={dataset}
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onCreateDeliveries={onCreateDeliveries}
      />

      <EditDeliveryModal
        dataset={dataset}
        delivery={editing}
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        onSave={onUpdateDelivery}
      />

      <EditHistoryModal
        dataset={dataset}
        delivery={historyFor}
        open={Boolean(historyFor)}
        onClose={() => setHistoryFor(null)}
      />
    </div>
  )
}