import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Container as ContainerIcon,
  PackageCheck,
  Pencil,
  Plus,
  ShieldQuestion,
  Ship,
  Trash2,
  Truck,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import type {
  Container,
  ContainerCondition,
  ContainerQuickFilter,
  ExpeditionInput,
  QuarantineStatus,
  TravelStatus,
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
  SegmentedControl,
  SearchInput,
} from '../components/ui'
import { DataTable } from '../components/DataTable'
import type { DataTableColumn } from '../components/DataTable'
import { AddContainerModal } from '../components/AddContainerModal'
import { formatDateTimeShort, formatInteger } from '../lib/format'
import {
  conditionLabel,
  containerMonthTag,
  currentMonthKey,
  isContainerComplete,
  monthKeyLabel,
  quarantineStatusLabel,
  selectMonthView,
  shiftMonth,
  summarizeContainers,
  travelStatusLabel,
} from '../lib/containerEngine'

const TRAVEL_TONE: Record<TravelStatus, 'amber' | 'blue' | 'green'> = {
  planned: 'amber',
  on_board: 'blue',
  arrived: 'green',
}

const QUARANTINE_TONE: Record<QuarantineStatus, 'green' | 'amber' | 'blue' | 'violet'> = {
  done: 'green',
  not_yet: 'amber',
  submitting: 'blue',
  by_agent: 'violet',
}

const CONDITION_TONE: Record<ContainerCondition, 'amber' | 'blue' | 'green'> = {
  stuffing: 'amber',
  full: 'blue',
  completed: 'green',
}

const QUICK_OPTIONS: Array<{ value: ContainerQuickFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'Newly registered' },
  { value: 'carried', label: 'Carried forward' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
]

const emptyExpedition: ExpeditionInput = { name: '', prefix: '' }

export function ContainerManagement({
  dataset,
  filters,
  onFilterChange,
  onCreateContainer,
  onUpdateContainer,
  onAddExpedition,
  onDeleteExpedition,
}: DashboardPageProps) {
  const containers = useMemo(() => dataset.containers ?? [], [dataset.containers])
  const expeditions = useMemo(
    () => [...(dataset.expeditions ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [dataset.expeditions],
  )
  const history = useMemo(() => dataset.containerHistory ?? [], [dataset.containerHistory])

  const originNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const origin of dataset.originRegions) map.set(origin.id, origin.name)
    return map
  }, [dataset.originRegions])
  const resolveOriginName = (container: Container) =>
    originNameById.get(container.originId) ?? container.origin

  // Reporting month is driven by the global dashboard month selector so the
  // whole dashboard stays consistent; the container month bar reads/writes it.
  const month = filters.month || currentMonthKey()
  const setMonth = (next: string | ((current: string) => string)) => {
    const value = typeof next === 'function' ? next(month) : next
    if (value) onFilterChange({ month: value })
  }
  const [quick, setQuick] = useState<ContainerQuickFilter>('all')
  const [expeditionFilter, setExpeditionFilter] = useState('')
  const [travelFilter, setTravelFilter] = useState<TravelStatus | ''>('')
  const [quarantineFilter, setQuarantineFilter] = useState<QuarantineStatus | ''>('')
  const [conditionFilter, setConditionFilter] = useState<ContainerCondition | ''>('')
  const [search, setSearch] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Container | null>(null)
  const [detail, setDetail] = useState<Container | null>(null)
  const [expeditionForm, setExpeditionForm] = useState<ExpeditionInput>(emptyExpedition)
  const [expeditionMessage, setExpeditionMessage] = useState<{ ok: boolean; message: string } | null>(
    null,
  )

  const scoped = useMemo(
    () =>
      selectMonthView(containers, {
        month,
        quick,
        expeditionId: expeditionFilter || undefined,
        travelStatus: travelFilter || undefined,
        quarantineStatus: quarantineFilter || undefined,
        condition: conditionFilter || undefined,
        search,
      }),
    [containers, month, quick, expeditionFilter, travelFilter, quarantineFilter, conditionFilter, search],
  )

  const kpi = useMemo(() => summarizeContainers(scoped), [scoped])
  const activeMonthCount = useMemo(
    () => containers.filter((container) => containerMonthTag(container, month) === 'carried').length,
    [containers, month],
  )

  const openAdd = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (container: Container) => {
    setDetail(null)
    setEditing(container)
    setModalOpen(true)
  }

  const submitExpedition = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const outcome = onAddExpedition(expeditionForm)
    setExpeditionMessage(outcome)
    if (outcome.ok) setExpeditionForm(emptyExpedition)
  }

  const columns: DataTableColumn<Container>[] = [
    {
      key: 'expedition',
      header: 'Expedition',
      sortValue: (row) => row.expedition,
      render: (row) => <span className="table-strong">{row.expedition}</span>,
    },
    {
      key: 'number',
      header: 'Number',
      sortValue: (row) => row.fullContainerNumber,
      render: (row) => (
        <div className="container-number-cell">
          <span className="table-mono">{row.fullContainerNumber}</span>
          {containerMonthTag(row, month) === 'carried' ? (
            <Badge tone="blue">Carried</Badge>
          ) : (
            <Badge tone="green">New</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'origin',
      header: 'Origin',
      sortValue: (row) => resolveOriginName(row),
      render: (row) => resolveOriginName(row) || '—',
    },
    {
      key: 'destination',
      header: 'Destination',
      sortValue: (row) => row.destination,
      render: (row) => row.destination || '—',
    },
    {
      key: 'travel',
      header: 'Travel Status',
      sortValue: (row) => row.travelStatus,
      render: (row) => (
        <Badge tone={TRAVEL_TONE[row.travelStatus]}>{travelStatusLabel(row.travelStatus)}</Badge>
      ),
    },
    {
      key: 'quarantine',
      header: 'Quarantine',
      sortValue: (row) => row.quarantineStatus,
      render: (row) => (
        <Badge tone={QUARANTINE_TONE[row.quarantineStatus]}>
          {quarantineStatusLabel(row.quarantineStatus)}
        </Badge>
      ),
    },
    {
      key: 'condition',
      header: 'Condition',
      sortValue: (row) => row.condition,
      render: (row) => (
        <Badge tone={CONDITION_TONE[row.condition]}>{conditionLabel(row.condition)}</Badge>
      ),
    },
    {
      key: 'bl',
      header: 'BL Number',
      sortValue: (row) => row.blNumber,
      render: (row) => (row.blNumber ? <span className="table-mono">{row.blNumber}</span> : '—'),
    },
    {
      key: 'ship',
      header: 'Ship Name',
      sortValue: (row) => row.shipName,
      render: (row) => row.shipName || '—',
    },
    {
      key: 'finalQty',
      header: 'Final Qty (KG)',
      align: 'right',
      sortValue: (row) => row.finalQuantityKg ?? 0,
      render: (row) =>
        row.finalQuantityKg != null ? `${formatInteger(row.finalQuantityKg)} KG` : '—',
    },
  ]

  const detailHistory = useMemo(
    () =>
      detail
        ? history
            .filter((entry) => entry.containerId === detail.id)
            .sort((a, b) => b.changedAt.localeCompare(a.changedAt))
        : [],
    [detail, history],
  )

  const resetFilters = () => {
    setQuick('all')
    setExpeditionFilter('')
    setTravelFilter('')
    setQuarantineFilter('')
    setConditionFilter('')
    setSearch('')
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="LOGISTICS"
        title="Container Management"
        description="Register shipping containers, track their journey, and carry unfinished containers forward month to month — one permanent record per container."
        actions={
          <div className="container-header-actions">
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
            <Button variant="primary" onClick={openAdd}>
              <Plus size={15} />
              Add container
            </Button>
          </div>
        }
      />

      <Card className="container-month-bar">
        <div className="container-month-nav">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMonth((current) => shiftMonth(current, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </Button>
          <div className="container-month-title">
            <span>Active month view</span>
            <strong>{monthKeyLabel(month)}</strong>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMonth((current) => shiftMonth(current, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </Button>
        </div>
        <label className="container-month-picker">
          <CalendarClock size={15} />
          <input
            type="month"
            value={month}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
            aria-label="Select operational month"
          />
        </label>
        <div className="container-month-meta">
          <Badge tone="blue">{activeMonthCount} carried forward</Badge>
          {month !== currentMonthKey() ? (
            <Button variant="ghost" size="sm" onClick={() => setMonth(currentMonthKey())}>
              Jump to current month
            </Button>
          ) : null}
        </div>
      </Card>

      <div className="container-kpi-grid">
        <KpiCard label="Total containers" value={formatInteger(kpi.total)} icon={Boxes} accent="green" />
        <KpiCard label="Planned" value={formatInteger(kpi.planned)} icon={CalendarClock} accent="amber" />
        <KpiCard label="On board" value={formatInteger(kpi.onBoard)} icon={Ship} accent="blue" />
        <KpiCard label="Arrived" value={formatInteger(kpi.arrived)} icon={Truck} accent="green" />
        <KpiCard
          label="Pending quarantine"
          value={formatInteger(kpi.pendingQuarantine)}
          icon={ShieldQuestion}
          accent={kpi.pendingQuarantine > 0 ? 'amber' : 'slate'}
        />
        <KpiCard
          label="Completed"
          value={formatInteger(kpi.completed)}
          icon={CheckCircle2}
          accent={kpi.completed > 0 ? 'green' : 'slate'}
        />
        <KpiCard
          label="Total final quantity"
          value={`${formatInteger(kpi.totalFinalQuantityKg)} KG`}
          icon={PackageCheck}
          accent="violet"
        />
      </div>

      <Card>
        <div className="container-toolbar">
          <SegmentedControl
            value={quick}
            onChange={(value) => setQuick(value)}
            options={QUICK_OPTIONS}
            ariaLabel="Quick filters"
          />
          <div className="container-toolbar-filters">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search number, expedition, BL, ship…"
            />
            <select
              className="container-filter-select"
              value={expeditionFilter}
              onChange={(event) => setExpeditionFilter(event.target.value)}
              aria-label="Filter by expedition"
            >
              <option value="">All expeditions</option>
              {expeditions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              className="container-filter-select"
              value={travelFilter}
              onChange={(event) => setTravelFilter(event.target.value as TravelStatus | '')}
              aria-label="Filter by travel status"
            >
              <option value="">All travel statuses</option>
              <option value="planned">Planned</option>
              <option value="on_board">On Board</option>
              <option value="arrived">Arrived</option>
            </select>
            <select
              className="container-filter-select"
              value={quarantineFilter}
              onChange={(event) => setQuarantineFilter(event.target.value as QuarantineStatus | '')}
              aria-label="Filter by quarantine"
            >
              <option value="">All quarantine</option>
              <option value="done">Done</option>
              <option value="not_yet">Not Yet</option>
              <option value="submitting">Submitting</option>
              <option value="by_agent">By Agent</option>
            </select>
            <select
              className="container-filter-select"
              value={conditionFilter}
              onChange={(event) => setConditionFilter(event.target.value as ContainerCondition | '')}
              aria-label="Filter by condition"
            >
              <option value="">All conditions</option>
              <option value="stuffing">Stuffing</option>
              <option value="full">Full</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {scoped.length ? (
          <DataTable
            columns={columns}
            rows={scoped}
            rowKey={(row) => row.id}
            pageSize={10}
            onRowClick={(row) => setDetail(row)}
            initialSort={{ key: 'number', direction: 'asc' }}
          />
        ) : (
          <EmptyState
            title="No containers in this view"
            description="Adjust the month or filters, or add a new container to get started."
            icon={ContainerIcon}
            action={
              <Button variant="primary" size="sm" onClick={openAdd}>
                <Plus size={14} />
                Add container
              </Button>
            }
          />
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Expedition companies"
          subtitle="Manage expedition companies and their default container prefixes. Selecting an expedition auto-fills its prefix."
          actions={<Badge tone="blue">{expeditions.length} expeditions</Badge>}
        />
        <div className="container-expedition-grid">
          <form className="settings-form master-form" onSubmit={submitExpedition}>
            <label className="settings-field">
              <span>Expedition name</span>
              <input
                type="text"
                value={expeditionForm.name}
                onChange={(event) =>
                  setExpeditionForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. Salam Pacific"
                required
              />
            </label>
            <label className="settings-field">
              <span>Default prefix</span>
              <input
                type="text"
                value={expeditionForm.prefix}
                onChange={(event) =>
                  setExpeditionForm((current) => ({
                    ...current,
                    prefix: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. SPNU"
                maxLength={4}
                required
              />
            </label>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                <Plus size={15} />
                Add expedition
              </Button>
            </div>
          </form>
          <div className="container-expedition-list">
            {expeditionMessage ? (
              <InfoNote tone={expeditionMessage.ok ? 'success' : 'danger'}>
                {expeditionMessage.message}
              </InfoNote>
            ) : null}
            {expeditions.length ? (
              expeditions.map((item) => {
                const used = containers.filter((c) => c.expeditionId === item.id).length
                return (
                  <div className="container-expedition-row" key={item.id}>
                    <div>
                      <span className="table-strong">{item.name}</span>
                      <span className="table-mono container-prefix-chip">{item.prefix}</span>
                    </div>
                    <div className="container-expedition-row-end">
                      <span className="container-expedition-usage">{used} containers</span>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          if (window.confirm(`Remove expedition ${item.name}?`)) {
                            setExpeditionMessage(onDeleteExpedition(item.id))
                          }
                        }}
                      >
                        <Trash2 size={13} />
                        Remove
                      </Button>
                    </div>
                  </div>
                )
              })
            ) : (
              <EmptyState
                title="No expeditions"
                description="Add an expedition company and its default prefix."
                icon={Ship}
              />
            )}
          </div>
        </div>
      </Card>

      <AddContainerModal
        dataset={dataset}
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onCreateContainer={onCreateContainer}
        onUpdateContainer={onUpdateContainer}
      />

      {detail ? (
        <div className="modal-layer" role="presentation" onMouseDown={() => setDetail(null)}>
          <div
            className="modal container-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Container ${detail.fullContainerNumber}`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="modal-head">
              <div>
                <div className="eyebrow">CONTAINER DETAIL</div>
                <h2 className="container-detail-title">
                  <ContainerIcon size={18} /> {detail.fullContainerNumber}
                  {isContainerComplete(detail) ? <Badge tone="green">Completed</Badge> : null}
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDetail(null)} aria-label="Close detail">
                Close
              </Button>
            </header>

            <div className="modal-body">
              <div className="container-detail-grid">
                {[
                  ['Expedition', detail.expedition],
                  ['Prefix', detail.prefix],
                  ['Container number', detail.containerNumber],
                  ['Origin', resolveOriginName(detail) || '—'],
                  ['Destination', detail.destination || '—'],
                  ['Operational month', monthKeyLabel(detail.operationalMonth)],
                  ['Travel status', travelStatusLabel(detail.travelStatus)],
                  ['Quarantine', quarantineStatusLabel(detail.quarantineStatus)],
                  ['Condition', conditionLabel(detail.condition)],
                  ['BL number', detail.blNumber || '—'],
                  ['Ship name', detail.shipName || '—'],
                  [
                    'Final quantity',
                    detail.finalQuantityKg != null ? `${formatInteger(detail.finalQuantityKg)} KG` : '—',
                  ],
                  ['Created', formatDateTimeShort(detail.createdAt)],
                  ['Last updated', formatDateTimeShort(detail.updatedAt)],
                  ['Completion date', detail.completionDate ? formatDateTimeShort(detail.completionDate) : '—'],
                  [
                    'Active status',
                    isContainerComplete(detail)
                      ? 'Completed — archived from active views'
                      : 'Active — carries forward',
                  ],
                ].map(([label, value]) => (
                  <div className="container-detail-item" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <section className="container-history">
                <h3>Status history</h3>
                {detailHistory.length ? (
                  <div className="container-history-list">
                    {detailHistory.map((entry) => (
                      <div className="container-history-row" key={entry.id}>
                        <div>
                          <span className="container-history-field">{entry.field}</span>
                          <span className="container-history-change">
                            <span className="container-history-prev">{entry.previousValue}</span>
                            <ChevronRight size={12} />
                            <span className="container-history-next">{entry.newValue}</span>
                          </span>
                        </div>
                        <div className="container-history-meta">
                          <span>{formatDateTimeShort(entry.changedAt)}</span>
                          <span>{entry.changedBy}</span>
                          {entry.note ? <span className="container-history-note">{entry.note}</span> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="container-history-empty">
                    No status changes recorded yet. Edits will appear here.
                  </p>
                )}
              </section>
            </div>

            <footer className="modal-foot">
              <Button variant="ghost" onClick={() => setDetail(null)}>
                Close
              </Button>
              <Button variant="primary" onClick={() => openEdit(detail)}>
                <Pencil size={14} />
                Edit container
              </Button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  )
}