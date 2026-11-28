import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDownRight,
  BadgeCheck,
  CircleDollarSign,
  Landmark,
  PackageMinus,
  Scale,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react'
import type {
  DashboardPageProps,
} from './pageProps'
import type {
  DepositInput,
  FactoryDepositSummary,
  OverloadingLedgerEntry,
  OverloadingStatus,
} from '../types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InfoNote,
  KpiCard,
  PageHeader,
  SectionHeader,
  StatStrip,
} from '../components/ui'
import { DataTable } from '../components/DataTable'
import type { DataTableColumn } from '../components/DataTable'
import { AddPudModal } from '../components/AddPudModal'
import { formatDate, formatIdr, formatQuantity } from '../lib/format'
import { computeDepositLedger } from '../lib/depositLedger'

const STATUS_LABEL: Record<OverloadingStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  deduct_from_next_deposit: 'Deduct from next deposit',
}

const STATUS_TONE: Record<OverloadingStatus, 'amber' | 'green' | 'blue'> = {
  pending: 'amber',
  paid: 'green',
  deduct_from_next_deposit: 'blue',
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

const emptyDeposit: DepositInput = {
  factoryId: '',
  date: '',
  quantityKg: '',
  unitPriceIdrPerKg: '',
  notes: '',
}

export function FactoryDeposits({
  dataset,
  filters,
  onCreateDeposit,
  onDeleteDeposit,
  onSettleOverloading,
  onCreatePud,
  onUpdatePud,
}: DashboardPageProps) {
  const [depositForm, setDepositForm] = useState<DepositInput>(() => ({
    ...emptyDeposit,
    date: todayIso(),
    factoryId: dataset.factories.find((factory) => factory.status === 'active')?.id ?? '',
  }))
  const [formMessage, setFormMessage] = useState<{ ok: boolean; message: string } | null>(null)
  const [pudFactoryId, setPudFactoryId] = useState<string | null>(null)

  const settlements = useMemo(
    () => dataset.overloadingSettlements ?? [],
    [dataset.overloadingSettlements],
  )
  const result = useMemo(
    () => computeDepositLedger(dataset.factoryTransactions, dataset.deliveries, settlements),
    [dataset.factoryTransactions, dataset.deliveries, settlements],
  )

  const factoryFilter = filters.factory.trim()
  const scopedFactories = useMemo(
    () =>
      factoryFilter
        ? result.factories.filter((item) => item.factory === factoryFilter)
        : result.factories,
    [result.factories, factoryFilter],
  )

  const totals: FactoryDepositSummary = useMemo(() => {
    if (factoryFilter) {
      return scopedFactories[0] ?? result.factories[0] ?? result.totals
    }
    return result.totals
  }, [factoryFilter, scopedFactories, result.factories, result.totals])

  const factoryNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const factory of dataset.factories) map.set(factory.id, factory.name)
    return map
  }, [dataset.factories])

  const scopedFactoryNames = useMemo(
    () => new Set(scopedFactories.map((item) => item.factory)),
    [scopedFactories],
  )

  const inDateRange = (date: string) => {
    if (filters.from && date < filters.from) return false
    if (filters.to && date > filters.to) return false
    return true
  }

  const scopedLedger = useMemo(
    () =>
      result.ledger.filter(
        (row) => scopedFactoryNames.has(row.factory) && inDateRange(row.date),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result.ledger, scopedFactoryNames, filters.from, filters.to],
  )

  const scopedOverloading = useMemo(
    () =>
      result.overloading.filter(
        (entry) =>
          scopedFactoryNames.has(entry.factory) &&
          entry.remainingQuantityMt > 0 &&
          inDateRange(entry.date),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result.overloading, scopedFactoryNames, filters.from, filters.to],
  )

  const scopedSettlements = useMemo(
    () =>
      result.settlements.filter(
        (row) => scopedFactoryNames.has(row.factory) && inDateRange(row.date),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result.settlements, scopedFactoryNames, filters.from, filters.to],
  )

  const submitDeposit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const outcome = onCreateDeposit(depositForm)
    setFormMessage(outcome)
    if (outcome.ok) {
      setDepositForm((current) => ({
        ...emptyDeposit,
        date: current.date || todayIso(),
        factoryId: current.factoryId,
      }))
    }
  }

  const settle = (entry: OverloadingLedgerEntry, type: 'paid' | 'deduct_from_next_deposit') => {
    const outcome = onSettleOverloading({
      factoryId: entry.factoryId,
      overloadingEntryId: entry.id,
      type,
      settlementDate: todayIso(),
      referenceNo: null,
    })
    setFormMessage(outcome)
  }

  const balanceStyle = (value: number) => ({
    color: value < 0 ? '#d45d75' : '#178461',
    fontWeight: 700,
  })

  const previewKg = Number(depositForm.quantityKg)
  const previewUnit =
    depositForm.unitPriceIdrPerKg.trim() &&
    Number.isFinite(Number(depositForm.unitPriceIdrPerKg))
      ? Number(depositForm.unitPriceIdrPerKg)
      : null
  const previewSubtotal =
    previewUnit != null && Number.isFinite(previewKg) && previewKg > 0
      ? Math.round(previewUnit * previewKg)
      : null
  const previewPpn = previewSubtotal != null ? Math.round(previewSubtotal * 0.11) : null
  const previewTotal =
    previewSubtotal != null && previewPpn != null ? previewSubtotal + previewPpn : null

  const balanceColumns: DataTableColumn<FactoryDepositSummary>[] = [
    {
      key: 'factory',
      header: 'Factory',
      sortValue: (row) => row.factory,
      render: (row) => <span className="table-strong">{row.factory}</span>,
    },
    {
      key: 'gross',
      header: 'Gross deposits',
      align: 'right',
      sortValue: (row) => row.grossDepositsMt,
      render: (row) => formatQuantity(row.grossDepositsMt),
    },
    {
      key: 'deliveries',
      header: 'Deliveries',
      align: 'right',
      sortValue: (row) => row.deliveriesMt,
      render: (row) => formatQuantity(row.deliveriesMt),
    },
    {
      key: 'overloading',
      header: 'Overloading',
      align: 'right',
      sortValue: (row) => row.totalOverloadingMt,
      render: (row) => formatQuantity(row.totalOverloadingMt),
    },
    {
      key: 'paid',
      header: 'Paid',
      align: 'right',
      sortValue: (row) => row.overloadingPaidMt,
      render: (row) => formatQuantity(row.overloadingPaidMt),
    },
    {
      key: 'deducted',
      header: 'Deducted',
      align: 'right',
      sortValue: (row) => row.overloadingDeductedMt,
      render: (row) => formatQuantity(row.overloadingDeductedMt),
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      align: 'right',
      sortValue: (row) => row.outstandingOverloadingMt,
      render: (row) => formatQuantity(row.outstandingOverloadingMt),
    },
    {
      key: 'available',
      header: 'Available balance',
      align: 'right',
      sortValue: (row) => row.availableBalanceMt,
      render: (row) => (
        <span style={{...balanceStyle(row.availableBalanceMt), fontSize: '1.15rem', fontWeight: 700}}>{formatQuantity(row.availableBalanceMt)}</span>
      ),
    },
  ]

  const ledgerColumns: DataTableColumn<(typeof result.ledger)[number]>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (row) => row.date,
      render: (row) => formatDate(row.date),
    },
    {
      key: 'reference',
      header: 'Reference',
      sortValue: (row) => row.referenceNo,
      render: (row) => <span className="table-mono">{row.referenceNo}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      sortValue: (row) => row.type,
      render: (row) => (
        <Badge tone={row.type === 'deposit' ? 'green' : row.type === 'delivery' ? 'neutral' : 'blue'}>
          {row.type === 'deposit' ? 'Deposit' : row.type === 'delivery' ? 'Delivery' : 'Settlement'}
        </Badge>
      ),
    },
    {
      key: 'deposit',
      header: 'Deposit',
      align: 'right',
      sortValue: (row) => row.depositQtyMt,
      render: (row) => (row.depositQtyMt ? formatQuantity(row.depositQtyMt) : '—'),
    },
    {
      key: 'deliveryDeduction',
      header: 'Delivery deduction',
      align: 'right',
      sortValue: (row) => row.deliveryDeductionMt,
      render: (row) => (row.deliveryDeductionMt ? formatQuantity(row.deliveryDeductionMt) : '—'),
    },
    {
      key: 'overloadingDeduction',
      header: 'OL deduction',
      align: 'right',
      sortValue: (row) => row.overloadingDeductionMt,
      render: (row) => (row.overloadingDeductionMt ? formatQuantity(row.overloadingDeductionMt) : '—'),
    },
    {
      key: 'settlement',
      header: 'Settlement',
      align: 'right',
      sortValue: (row) => row.settlementMt,
      render: (row) => (row.settlementMt ? formatQuantity(row.settlementMt) : '—'),
    },
    {
      key: 'balance',
      header: 'Running balance',
      align: 'right',
      sortValue: (row) => row.balanceMt,
      render: (row) => (
        <span style={balanceStyle(row.balanceMt)}>{formatQuantity(row.balanceMt)}</span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      sortValue: (row) => row.notes ?? '',
      render: (row) => row.notes || '—',
    },
  ]

  const settlementColumns: DataTableColumn<(typeof result.settlements)[number]>[] = [
    {
      key: 'date',
      header: 'Settlement date',
      sortValue: (row) => row.date,
      render: (row) => formatDate(row.date),
    },
    {
      key: 'factory',
      header: 'Factory',
      sortValue: (row) => row.factory,
      render: (row) => <span className="table-strong">{row.factory}</span>,
    },
    {
      key: 'original',
      header: 'Original ref',
      sortValue: (row) => row.originalReferenceNo,
      render: (row) => <span className="table-mono">{row.originalReferenceNo}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      sortValue: (row) => row.type,
      render: (row) => (
        <Badge tone={row.type === 'separate_settlement' ? 'green' : 'blue'}>
          {row.type === 'separate_settlement' ? 'Separate settlement' : 'Deposit deduction'}
        </Badge>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty settled',
      align: 'right',
      sortValue: (row) => row.quantityMt,
      render: (row) => formatQuantity(row.quantityMt),
    },
    {
      key: 'remaining',
      header: 'Remaining',
      align: 'right',
      sortValue: (row) => row.remainingQuantityMt,
      render: (row) => formatQuantity(row.remainingQuantityMt),
    },
    {
      key: 'depositRef',
      header: 'Deposit ref',
      sortValue: (row) => row.depositReferenceNo ?? '',
      render: (row) => (row.depositReferenceNo ? <span className="table-mono">{row.depositReferenceNo}</span> : '—'),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (row) => row.status,
      render: (row) => <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>,
    },
  ]

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="FACTORY DEPOSITS"
        title="Factory Deposit & Overloading"
        description="Every kilogram is accounted for exactly once: deposits fund deliveries, over-delivery becomes overloading, and each overloading is paid, deducted from the next deposit, or left pending."
        actions={
          <Badge tone="green" dot>
            {scopedFactories.length} factor{scopedFactories.length === 1 ? 'y' : 'ies'}
          </Badge>
        }
      />

      <div className="deposit-kpi-grid">
        <KpiCard
          label="Total factory deposits"
          value={formatQuantity(totals.grossDepositsMt)}
          icon={Landmark}
          accent="green"
        />
        <KpiCard
          label="Total delivery volume"
          value={formatQuantity(totals.deliveriesMt)}
          icon={Truck}
          accent="blue"
        />
        <KpiCard
          label="Current available balance"
          value={formatQuantity(totals.availableBalanceMt)}
          icon={Wallet}
          accent={totals.availableBalanceMt < 0 ? 'amber' : 'green'}
        />
        <KpiCard
          label="Total overloading"
          value={formatQuantity(totals.totalOverloadingMt)}
          icon={Scale}
          accent="amber"
        />
        <KpiCard
          label="Overloading paid"
          value={formatQuantity(totals.overloadingPaidMt)}
          icon={CircleDollarSign}
          accent="green"
        />
        <KpiCard
          label="Overloading deducted"
          value={formatQuantity(totals.overloadingDeductedMt)}
          icon={ArrowDownRight}
          accent="blue"
        />
        <KpiCard
          label="Outstanding overloading"
          value={formatQuantity(totals.outstandingOverloadingMt)}
          icon={PackageMinus}
          accent="amber"
        />
        <KpiCard
          label="Pending overloading"
          value={formatQuantity(totals.pendingOverloadingMt)}
          icon={BadgeCheck}
          accent={totals.pendingOverloadingMt > 0 ? 'amber' : 'slate'}
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Reconciliation',
            value: formatQuantity(
              totals.grossDepositsMt - totals.overloadingDeductedMt,
            ),
            sub: 'Gross − deducted',
            tone: 'green',
          },
          {
            label: 'Deposit-funded deliveries',
            value: formatQuantity(totals.deliveriesMt - totals.totalOverloadingMt),
            sub: 'Deliveries − overloading',
          },
          {
            label: 'Overloading coverage',
            value: `${
              totals.totalOverloadingMt > 0
                ? Math.round(
                    ((totals.overloadingPaidMt + totals.overloadingDeductedMt) /
                      totals.totalOverloadingMt) *
                      100,
                  )
                : 100
            }%`,
            sub: 'Paid + deducted',
            tone: 'blue',
          },
        ]}
      />

      <div className="deposit-top-grid">
        <Card className="deposit-form-card">
          <SectionHeader
            title="Record a factory deposit"
            subtitle="Deposits increase the factory balance and fund future deliveries."
            actions={<Badge tone="green">Ledger entry</Badge>}
          />
          <form className="settings-form deposit-form" onSubmit={submitDeposit}>
            <label className="settings-field">
              <span>Factory</span>
              <select
                value={depositForm.factoryId}
                onChange={(event) =>
                  setDepositForm((current) => ({ ...current, factoryId: event.target.value }))
                }
                required
              >
                <option value="" disabled>
                  Select factory
                </option>
                {dataset.factories.map((factory) => (
                  <option value={factory.id} key={factory.id} disabled={factory.status !== 'active'}>
                    {factory.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="settings-field">
              <span>Date</span>
              <input
                type="date"
                value={depositForm.date}
                onChange={(event) =>
                  setDepositForm((current) => ({ ...current, date: event.target.value }))
                }
                required
              />
            </label>
            <label className="settings-field">
              <span>Quantity (KG)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={depositForm.quantityKg}
                onChange={(event) =>
                  setDepositForm((current) => ({ ...current, quantityKg: event.target.value }))
                }
                placeholder="e.g. 25000"
                required
              />
            </label>
            <label className="settings-field">
              <span>Unit price (IDR/KG, excl. 11% PPN)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={depositForm.unitPriceIdrPerKg}
                onChange={(event) =>
                  setDepositForm((current) => ({
                    ...current,
                    unitPriceIdrPerKg: event.target.value,
                  }))
                }
                placeholder="e.g. 800"
              />
            </label>
            <label className="settings-field settings-field-wide">
              <span>Notes (optional)</span>
              <input
                type="text"
                value={depositForm.notes}
                onChange={(event) =>
                  setDepositForm((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="Reference or remark"
              />
            </label>
            <div className="settings-field settings-field-wide">
              <div className="deposit-preview">
                <div className="deposit-preview-row">
                  <span>
                    Subtotal <small>({previewUnit != null ? `${formatIdr(previewUnit)}/kg` : 'no unit price'})</small>
                  </span>
                  <b>{previewSubtotal != null ? formatIdr(previewSubtotal) : '—'}</b>
                </div>
                <div className="deposit-preview-row">
                  <span>PPN 11%</span>
                  <b>{previewPpn != null ? formatIdr(previewPpn) : '—'}</b>
                </div>
                <div className="deposit-preview-row deposit-preview-total">
                  <span>Total (incl. 11% PPN)</span>
                  <b>{previewTotal != null ? formatIdr(previewTotal) : '—'}</b>
                </div>
              </div>
            </div>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                Record deposit
              </Button>
            </div>
          </form>
          {formMessage ? (
            <InfoNote tone={formMessage.ok ? 'success' : 'danger'}>
              <b>{formMessage.ok ? 'Saved.' : 'Not saved.'}</b> {formMessage.message}
            </InfoNote>
          ) : null}
        </Card>

        <Card className="deposit-action-card">
          <SectionHeader
            title="Overloading to settle"
            subtitle="Mark each over-delivery as paid (separate cash) or deduct it from the next deposit."
            actions={<Badge tone="amber">{scopedOverloading.length} open</Badge>}
          />
          {scopedOverloading.length ? (
            <div className="deposit-action-list">
              {scopedOverloading.map((entry) => (
                <div className="deposit-action-row" key={entry.id}>
                  <div className="deposit-action-main">
                    <div className="deposit-action-title">
                      <span className="table-strong">{entry.factory}</span>
                      <Badge tone={STATUS_TONE[entry.status]}>{STATUS_LABEL[entry.status]}</Badge>
                    </div>
                    <span className="deposit-action-meta">
                      <span className="table-mono">{entry.deliveryReference ?? entry.id}</span>
                      <span>{formatDate(entry.date)}</span>
                      <b>{formatQuantity(entry.remainingQuantityMt)} open</b>
                    </span>
                  </div>
                  <div className="deposit-action-buttons">
                    <select
                      className="deposit-settle-select"
                      value=""
                      aria-label={`Settle overloading for ${entry.factory}`}
                      onChange={(event) => {
                        const choice = event.target.value
                        if (choice === 'paid') settle(entry, 'paid')
                        else if (choice === 'deduct') settle(entry, 'deduct_from_next_deposit')
                        else if (choice === 'pud') setPudFactoryId(entry.factoryId)
                      }}
                    >
                      <option value="">Settle…</option>
                      <option value="paid">Mark paid (separate cash)</option>
                      <option value="deduct">Deduct from next deposit</option>
                      <option value="pud">PUD (Paid Upon Delivery)</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No open overloading"
              description="Every over-delivery in scope has been settled."
              icon={BadgeCheck}
            />
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Factory balance"
          subtitle="Deposits, deliveries, overloading and available balance per factory."
          actions={<Badge tone="green">Live ledger</Badge>}
        />
        <DataTable
          columns={balanceColumns}
          rows={scopedFactories}
          rowKey={(row) => row.factoryId}
          pageSize={20}
          emptyTitle="No factory balances"
          emptyDescription="Record a deposit or import deliveries to build the ledger."
          dense
        />
      </Card>

      <div className="deposit-bottom-grid">
        <Card>
          <SectionHeader
            title="Deposit transaction history"
            subtitle="Running balance per factory; overloading deductions and settlements included."
          />
          {scopedLedger.length ? (
            <DataTable
              columns={ledgerColumns}
              rows={scopedLedger}
              rowKey={(row) => row.id}
              pageSize={12}
              dense
              initialSort={{ key: 'date', direction: 'desc' }}
            />
          ) : (
            <EmptyState
              title="No transactions"
              description="No deposit ledger activity matches the current filters."
              icon={ArrowDownRight}
            />
          )}
        </Card>

        <Card>
          <SectionHeader
            title="Overloading settlement history"
            subtitle="Separate settlements and deposit deductions that cleared overloading."
          />
          {scopedSettlements.length ? (
            <DataTable
              columns={settlementColumns}
              rows={scopedSettlements}
              rowKey={(row) => row.id}
              pageSize={12}
              dense
              initialSort={{ key: 'date', direction: 'desc' }}
            />
          ) : (
            <EmptyState
              title="No settlements yet"
              description="Marked overloading will appear here once settled."
              icon={CircleDollarSign}
            />
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Deposit records"
          subtitle="Source deposit ledger entries. Removing a deposit recalculates every balance."
          actions={<Badge tone="blue">{dataset.factoryTransactions.filter((t) => t.type === 'deposit').length} deposits</Badge>}
        />
        <DataTable
          columns={[
            {
              key: 'date',
              header: 'Date',
              sortValue: (row) => row.date,
              render: (row) => formatDate(row.date),
            },
            {
              key: 'reference',
              header: 'Reference',
              sortValue: (row) => row.referenceNo,
              render: (row) => <span className="table-mono">{row.referenceNo}</span>,
            },
            {
              key: 'factory',
              header: 'Factory',
              sortValue: (row) =>
                factoryNameById.get(row.factoryId) ?? row.factory,
              render: (row) => (
                <span className="table-strong">
                  {factoryNameById.get(row.factoryId) ?? row.factory}
                </span>
              ),
            },
            {
              key: 'quantity',
              header: 'Deposit qty',
              align: 'right',
              sortValue: (row) => row.quantityMt,
              render: (row) => formatQuantity(row.quantityMt),
            },
            {
              key: 'price',
              header: 'Unit price',
              align: 'right',
              sortValue: (row) => row.unitPriceIdrPerKg ?? 0,
              render: (row) =>
                row.unitPriceIdrPerKg != null
                  ? `IDR ${row.unitPriceIdrPerKg.toLocaleString('en-US')}/kg`
                  : '—',
            },
            {
              key: 'notes',
              header: 'Notes',
              sortValue: (row) => row.notes ?? '',
              render: (row) => row.notes || '—',
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              sortable: false,
              render: (row) => (
                <div className="table-actions">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (window.confirm(`Remove deposit ${row.referenceNo}?`)) {
                        const outcome = onDeleteDeposit(row.id)
                        setFormMessage(outcome)
                      }
                    }}
                  >
                    <Trash2 size={13} />
                    Remove
                  </Button>
                </div>
              ),
            },
          ]}
          rows={dataset.factoryTransactions.filter(
            (record) =>
              record.type === 'deposit' &&
              (!factoryFilter || (factoryNameById.get(record.factoryId) ?? record.factory) === factoryFilter) &&
              inDateRange(record.date),
          )}
          rowKey={(row) => row.id}
          pageSize={12}
          emptyTitle="No deposits"
          emptyDescription="Recorded deposits will appear here."
          dense
          initialSort={{ key: 'date', direction: 'desc' }}
        />
      </Card>

      <AddPudModal
        dataset={dataset}
        open={pudFactoryId != null}
        initial={null}
        presetFactoryId={pudFactoryId ?? undefined}
        onClose={() => setPudFactoryId(null)}
        onCreatePud={onCreatePud}
        onUpdatePud={onUpdatePud}
      />
    </div>
  )
}