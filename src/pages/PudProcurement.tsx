import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  CircleDollarSign,
  ClipboardList,
  Plus,
  Scale,
  Trash2,
  Truck,
  Wallet,
  Pencil,
  Receipt,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import type { PudTransaction } from '../types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InfoNote,
  KpiCard,
  PageHeader,
  SectionHeader,
  SearchInput,
} from '../components/ui'
import { DataTable } from '../components/DataTable'
import type { DataTableColumn } from '../components/DataTable'
import { AddPudModal } from '../components/AddPudModal'
import { formatDate, formatDateTimeShort, formatIdr, formatInteger } from '../lib/format'
import { getDeliveryQuantity } from '../lib/dataEngine'
import {
  buildCombinedProcurement,
  filterPudTransactions,
  pudOutstanding,
  pudPaidAmount,
  summarizePud,
} from '../lib/pudEngine'

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function PudProcurement({
  dataset,
  onCreatePud,
  onUpdatePud,
  onRecordPudPayment,
  onDeletePud,
}: DashboardPageProps) {
  const transactions = useMemo(() => dataset.pudTransactions ?? [], [dataset.pudTransactions])
  const payments = useMemo(() => dataset.pudPayments ?? [], [dataset.pudPayments])

  const [month, setMonth] = useState('')
  const [factoryFilter, setFactoryFilter] = useState('')
  const [supplierFilter, setSupplierFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'pending' | 'paid'>('')
  const [search, setSearch] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PudTransaction | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)

  const activeFactories = useMemo(
    () =>
      dataset.factories
        .filter((factory) => factory.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.factories],
  )

  const suppliers = useMemo(
    () =>
      [
        ...new Set([
          ...transactions.map((transaction) => transaction.supplier),
          ...dataset.deliveries.map((delivery) => delivery.supplier).filter(Boolean),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [transactions, dataset.deliveries],
  )

  const scoped = useMemo(
    () =>
      filterPudTransactions(transactions, {
        month: month || undefined,
        factoryId: factoryFilter || undefined,
        supplier: supplierFilter || undefined,
        paymentStatus: statusFilter || undefined,
        search,
      }),
    [transactions, month, factoryFilter, supplierFilter, statusFilter, search],
  )

  const kpi = useMemo(() => summarizePud(scoped, payments), [scoped, payments])

  const detail = detailId ? transactions.find((transaction) => transaction.id === detailId) ?? null : null
  const detailPayments = useMemo(
    () =>
      detail
        ? payments
            .filter((payment) => payment.transactionId === detail.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [detail, payments],
  )

  const combined = useMemo(() => {
    const directByFactory = new Map<string, { factoryId: string; factory: string; quantityKg: number }>()
    for (const delivery of dataset.deliveries) {
      const entry = directByFactory.get(delivery.factoryId) ?? {
        factoryId: delivery.factoryId,
        factory: delivery.factory,
        quantityKg: 0,
      }
      entry.quantityKg += getDeliveryQuantity(delivery) * 1000
      directByFactory.set(delivery.factoryId, entry)
    }
    return buildCombinedProcurement({
      directByFactory: [...directByFactory.values()].map((entry) => ({
        ...entry,
        valueIdr: 0,
      })),
      pudTransactions: transactions,
    })
  }, [dataset.deliveries, transactions])

  const openAdd = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (transaction: PudTransaction) => {
    setDetailId(null)
    setEditing(transaction)
    setModalOpen(true)
  }

  const columns: DataTableColumn<PudTransaction>[] = [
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
      sortValue: (row) => row.factory,
      render: (row) => <span className="table-strong">{row.factory}</span>,
    },
    {
      key: 'supplier',
      header: 'Supplier',
      sortValue: (row) => row.supplier,
      render: (row) => row.supplier,
    },
    {
      key: 'quantity',
      header: 'Quantity (KG)',
      align: 'right',
      sortValue: (row) => row.quantityKg,
      render: (row) => `${formatInteger(row.quantityKg)} KG`,
    },
    {
      key: 'price',
      header: 'Price (IDR/KG)',
      align: 'right',
      sortValue: (row) => row.priceIdrPerKg,
      render: (row) => formatIdr(row.priceIdrPerKg),
    },
    {
      key: 'total',
      header: 'Total value',
      align: 'right',
      sortValue: (row) => row.totalValueIdr,
      render: (row) => formatIdr(row.totalValueIdr),
    },
    {
      key: 'paid',
      header: 'Amount paid',
      align: 'right',
      sortValue: (row) => pudPaidAmount(row.id, payments),
      render: (row) => formatIdr(pudPaidAmount(row.id, payments)),
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      align: 'right',
      sortValue: (row) => pudOutstanding(row, payments),
      render: (row) => (
        <span style={{ color: pudOutstanding(row, payments) > 0 ? '#d45d75' : '#178461', fontWeight: 700 }}>
          {formatIdr(pudOutstanding(row, payments))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Payment status',
      sortValue: (row) => row.paymentStatus,
      render: (row) => (
        <Badge tone={row.paymentStatus === 'paid' ? 'green' : 'amber'}>
          {row.paymentStatus === 'paid' ? 'Paid' : 'Pending payment'}
        </Badge>
      ),
    },
  ]

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="PROCUREMENT"
        title="PUD Procurement"
        description="Paid Upon Delivery (PUD) third-party procurement — a separate ledger with its own supplier relationship and purchase price. It never touches factory deposit or overloading balances."
        actions={
          <Button variant="primary" onClick={openAdd}>
            <Plus size={15} />
            Record PUD
          </Button>
        }
      />

      <div className="deposit-kpi-grid">
        <KpiCard label="Total PUD quantity" value={`${formatInteger(kpi.totalQuantityKg)} KG`} icon={Truck} accent="blue" />
        <KpiCard label="Total purchase value" value={formatIdr(kpi.totalValueIdr)} icon={Receipt} accent="green" />
        <KpiCard
          label="Average purchase price"
          value={`${formatIdr(Math.round(kpi.averagePriceIdrPerKg))}/kg`}
          icon={Scale}
          accent="violet"
        />
        <KpiCard label="Total paid" value={formatIdr(kpi.totalPaidIdr)} icon={Wallet} accent="green" />
        <KpiCard
          label="Outstanding payment"
          value={formatIdr(kpi.outstandingIdr)}
          icon={CircleDollarSign}
          accent={kpi.outstandingIdr > 0 ? 'amber' : 'slate'}
        />
        <KpiCard label="Pending payment" value={formatInteger(kpi.pendingCount)} icon={ClipboardList} accent="amber" />
        <KpiCard label="Paid transactions" value={formatInteger(kpi.paidCount)} icon={Receipt} accent="green" />
        <KpiCard label="PUD transactions" value={formatInteger(kpi.count)} icon={Building2} accent="slate" />
      </div>

      <Card>
        <div className="container-toolbar">
          <div className="container-toolbar-filters">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search reference, factory, supplier…"
            />
            <input
              type="month"
              className="container-filter-select"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              aria-label="Filter by month"
            />
            <select
              className="container-filter-select"
              value={factoryFilter}
              onChange={(event) => setFactoryFilter(event.target.value)}
              aria-label="Filter by physical factory"
            >
              <option value="">All factories</option>
              {activeFactories.map((factory) => (
                <option key={factory.id} value={factory.id}>
                  {factory.name}
                </option>
              ))}
            </select>
            <select
              className="container-filter-select"
              value={supplierFilter}
              onChange={(event) => setSupplierFilter(event.target.value)}
              aria-label="Filter by supplier"
            >
              <option value="">All suppliers</option>
              {suppliers.map((supplier) => (
                <option key={supplier} value={supplier}>
                  {supplier}
                </option>
              ))}
            </select>
            <select
              className="container-filter-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as '' | 'pending' | 'paid')}
              aria-label="Filter by payment status"
            >
              <option value="">All payment statuses</option>
              <option value="pending">Pending payment</option>
              <option value="paid">Paid</option>
            </select>
            {month || factoryFilter || supplierFilter || statusFilter || search ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMonth('')
                  setFactoryFilter('')
                  setSupplierFilter('')
                  setStatusFilter('')
                  setSearch('')
                }}
              >
                Reset
              </Button>
            ) : null}
          </div>
        </div>

        {scoped.length ? (
          <DataTable
            columns={columns}
            rows={scoped}
            rowKey={(row) => row.id}
            pageSize={10}
            onRowClick={(row) => setDetailId(row.id)}
            initialSort={{ key: 'date', direction: 'desc' }}
          />
        ) : (
          <EmptyState
            title="No PUD transactions"
            description="Record a third-party procurement to populate the PUD ledger."
            icon={Building2}
            action={
              <Button variant="primary" size="sm" onClick={openAdd}>
                <Plus size={14} />
                Record PUD
              </Button>
            }
          />
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Combined procurement report"
          subtitle="Direct factory purchases (operational deliveries) alongside PUD third-party volume, grouped by physical factory. No delivery is counted twice."
          actions={<Badge tone="blue">Direct vs PUD</Badge>}
        />
        <DataTable
          columns={[
            {
              key: 'factory',
              header: 'Factory',
              sortValue: (row) => row.factory,
              render: (row) => <span className="table-strong">{row.factory}</span>,
            },
            {
              key: 'direct',
              header: 'Direct qty (KG)',
              align: 'right',
              sortValue: (row) => row.directQuantityKg,
              render: (row) => `${formatInteger(row.directQuantityKg)} KG`,
            },
            {
              key: 'pud',
              header: 'PUD qty (KG)',
              align: 'right',
              sortValue: (row) => row.pudQuantityKg,
              render: (row) => `${formatInteger(row.pudQuantityKg)} KG`,
            },
            {
              key: 'total',
              header: 'Total qty (KG)',
              align: 'right',
              sortValue: (row) => row.totalQuantityKg,
              render: (row) => <b>{`${formatInteger(row.totalQuantityKg)} KG`}</b>,
            },
            {
              key: 'pudValue',
              header: 'PUD value',
              align: 'right',
              sortValue: (row) => row.pudValueIdr,
              render: (row) => (row.pudValueIdr ? formatIdr(row.pudValueIdr) : '—'),
            },
          ]}
          rows={combined}
          rowKey={(row) => row.factoryId}
          pageSize={20}
          dense
          emptyTitle="No procurement data"
          emptyDescription="Add deliveries or PUD transactions to build the combined report."
        />
      </Card>

      <AddPudModal
        dataset={dataset}
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onCreatePud={onCreatePud}
        onUpdatePud={onUpdatePud}
      />

      {detail ? (
        <PudDetail
          transaction={detail}
          payments={detailPayments}
          outstanding={pudOutstanding(detail, payments)}
          onClose={() => setDetailId(null)}
          onEdit={() => openEdit(detail)}
          onDelete={() => {
            if (window.confirm(`Delete PUD ${detail.referenceNo}?`)) {
              onDeletePud(detail.id)
              setDetailId(null)
            }
          }}
          onRecordPayment={(amountIdr, date, notes) =>
            onRecordPudPayment(detail.id, amountIdr, date, notes)
          }
        />
      ) : null}
    </div>
  )
}

function PudDetail({
  transaction,
  payments,
  outstanding,
  onClose,
  onEdit,
  onDelete,
  onRecordPayment,
}: {
  transaction: PudTransaction
  payments: Array<{ id: string; date: string; amountIdr: number; notes: string | null }>
  outstanding: number
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onRecordPayment: (amountIdr: number, date: string, notes: string) => void
}) {
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  const paid = payments.reduce((sum, payment) => sum + payment.amountIdr, 0)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = Number(amount)
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError('Enter a payment amount greater than zero.')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
      setError('Enter a valid payment date.')
      return
    }
    setError('')
    onRecordPayment(value, date, notes)
    setAmount('')
    setNotes('')
  }

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <div
        className="modal container-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`PUD ${transaction.referenceNo}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <div className="eyebrow">PUD · THIRD-PARTY PROCUREMENT</div>
            <h2 className="container-detail-title">
              <Building2 size={18} /> {transaction.referenceNo}
              <Badge tone={transaction.paymentStatus === 'paid' ? 'green' : 'amber'}>
                {transaction.paymentStatus === 'paid' ? 'Paid' : 'Pending payment'}
              </Badge>
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </header>

        <div className="modal-body">
          <div className="container-detail-grid">
            {[
              ['Physical factory', transaction.factory],
              ['Supplier / company', transaction.supplier],
              ['Delivery date', formatDate(transaction.date)],
              ['Quantity', `${formatInteger(transaction.quantityKg)} KG`],
              ['Purchase price', `${formatIdr(transaction.priceIdrPerKg)}/kg`],
              ['Total value', formatIdr(transaction.totalValueIdr)],
              ['Amount paid', formatIdr(paid)],
              ['Outstanding', formatIdr(outstanding)],
              ['Created', formatDateTimeShort(transaction.createdAt)],
              ['Last updated', formatDateTimeShort(transaction.updatedAt)],
            ].map(([label, value]) => (
              <div className="container-detail-item" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          {transaction.notes ? (
            <InfoNote tone="info">{transaction.notes}</InfoNote>
          ) : null}

          <section className="container-history">
            <h3>Payments</h3>
            {payments.length ? (
              <div className="container-history-list">
                {payments.map((payment) => (
                  <div className="container-history-row" key={payment.id}>
                    <div>
                      <span className="container-history-field">{formatIdr(payment.amountIdr)}</span>
                      {payment.notes ? (
                        <span className="container-history-note">{payment.notes}</span>
                      ) : null}
                    </div>
                    <div className="container-history-meta">
                      <span>{formatDate(payment.date)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="container-history-empty">No payments recorded yet.</p>
            )}
          </section>

          <form className="pud-payment-form" onSubmit={submit}>
            <h3>Record a payment</h3>
            <div className="pud-payment-fields">
              <label className="form-field">
                <span>Amount (IDR)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="e.g. 6000000"
                />
              </label>
              <label className="form-field">
                <span>Payment date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
              <label className="form-field form-field-wide">
                <span>Notes (optional)</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="e.g. Bank transfer ref"
                />
              </label>
            </div>
            {error ? <InfoNote tone="danger">{error}</InfoNote> : null}
            <Button variant="primary" type="submit" size="sm">
              Record payment
            </Button>
          </form>
        </div>

        <footer className="modal-foot">
          <Button variant="danger" onClick={onDelete}>
            <Trash2 size={14} />
            Delete
          </Button>
          <div className="pud-detail-actions">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" onClick={onEdit}>
              <Pencil size={14} />
              Edit
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}