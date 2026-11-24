import { useState } from 'react'
import type { FormEvent } from 'react'
import { Building2, MapPin, Plus, Power, Trash2, UsersRound } from 'lucide-react'
import type {
  Buyer,
  BuyerInput,
  Factory,
  FactoryInput,
  MasterDataResult,
  OriginInput,
} from '../types'
import type { DashboardPageProps } from './pageProps'
import {
  Badge,
  Button,
  Card,
  InfoNote,
  PageHeader,
  SectionHeader,
  StatStrip,
} from '../components/ui'
import { DataTable } from '../components/DataTable'
import { formatInteger } from '../lib/format'

const emptyFactory: FactoryInput = {
  name: '',
  code: '',
  province: '',
  status: 'active',
}

const emptyBuyer: BuyerInput = {
  name: '',
  code: '',
  companyName: '',
  location: '',
  status: 'active',
}

const emptyOrigin: OriginInput = {
  name: '',
  code: '',
  province: '',
}

function ResultNote({ result }: { result: MasterDataResult | null }) {
  if (!result) return null
  return (
    <InfoNote tone={result.ok ? 'success' : 'danger'}>
      <b>{result.ok ? 'Saved.' : 'Not saved.'}</b> {result.message}
    </InfoNote>
  )
}

export function MasterData({
  dataset,
  onAddFactory,
  onAddBuyer,
  onAddOrigin,
  onDeleteFactory,
  onDeleteBuyer,
  onDeleteOrigin,
  onToggleOriginStatus,
  onToggleFactoryStatus,
  onToggleBuyerStatus,
}: DashboardPageProps) {
  const [factoryForm, setFactoryForm] = useState<FactoryInput>(emptyFactory)
  const [buyerForm, setBuyerForm] = useState<BuyerInput>(emptyBuyer)
  const [originForm, setOriginForm] = useState<OriginInput>(emptyOrigin)
  const [factoryResult, setFactoryResult] = useState<MasterDataResult | null>(null)
  const [buyerResult, setBuyerResult] = useState<MasterDataResult | null>(null)
  const [originResult, setOriginResult] = useState<MasterDataResult | null>(null)

  const activeFactories = dataset.factories.filter((factory) => factory.status === 'active').length
  const activeBuyers = dataset.buyers.filter((buyer) => buyer.status === 'active').length

  const factoryUsage = (factory: Factory) =>
    dataset.deliveries.filter(
      (delivery) =>
        delivery.factoryId === factory.id ||
        delivery.factory.toLowerCase() === factory.name.toLowerCase(),
    ).length +
    dataset.factoryTransactions.filter(
      (transaction) =>
        transaction.factoryId === factory.id ||
        transaction.factory.toLowerCase() === factory.name.toLowerCase(),
    ).length

  const buyerUsage = (buyer: Buyer) =>
    dataset.deliveries.filter(
      (delivery) =>
        delivery.buyerId === buyer.id || delivery.buyer.toLowerCase() === buyer.name.toLowerCase(),
    ).length

  const submitFactory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = onAddFactory(factoryForm)
    setFactoryResult(result)
    if (result.ok) setFactoryForm(emptyFactory)
  }

  const submitBuyer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = onAddBuyer(buyerForm)
    setBuyerResult(result)
    if (result.ok) setBuyerForm(emptyBuyer)
  }

  const originUsage = (id: string, name: string) =>
    dataset.deliveries.filter(
      (delivery) =>
        delivery.originId === id || delivery.origin.toLowerCase() === name.toLowerCase(),
    ).length

  const submitOrigin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = onAddOrigin(originForm)
    setOriginResult(result)
    if (result.ok) setOriginForm(emptyOrigin)
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="MASTER DATA"
        title="Master Data"
        description="Manage the factories and buyers used across filters, imports, and analysis. Records referenced by deliveries cannot be removed; set them inactive instead."
      />

      <StatStrip
        items={[
          {
            label: 'Factories',
            value: formatInteger(dataset.factories.length),
            sub: `${formatInteger(activeFactories)} active`,
            tone: 'green',
          },
          {
            label: 'Buyers',
            value: formatInteger(dataset.buyers.length),
            sub: `${formatInteger(activeBuyers)} active`,
            tone: 'blue',
          },
          {
            label: 'Origins',
            value: formatInteger(dataset.originRegions.length),
            sub: 'Loading origins',
          },
          {
            label: 'Delivery records',
            value: formatInteger(dataset.deliveries.length),
            sub: 'Factory and buyer references',
          },
        ]}
      />

      <div className="settings-grid">
        <Card className="master-card">
          <SectionHeader
            title="Factories"
            subtitle="Add a factory, change its status, or remove an unreferenced record."
            actions={<Badge tone="green">{activeFactories} active</Badge>}
          />

          <form className="settings-form master-form" onSubmit={submitFactory}>
            <label className="settings-field">
              <span>Factory name</span>
              <input
                type="text"
                value={factoryForm.name}
                onChange={(event) =>
                  setFactoryForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. BSP"
                required
              />
            </label>
            <label className="settings-field">
              <span>Code</span>
              <input
                type="text"
                value={factoryForm.code}
                onChange={(event) =>
                  setFactoryForm((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="Auto-generated from name"
              />
            </label>
            <label className="settings-field">
              <span>Province</span>
              <input
                type="text"
                value={factoryForm.province}
                onChange={(event) =>
                  setFactoryForm((current) => ({ ...current, province: event.target.value }))
                }
                placeholder="e.g. Kalimantan Selatan"
              />
            </label>
            <label className="settings-field">
              <span>Status</span>
              <select
                value={factoryForm.status}
                onChange={(event) =>
                  setFactoryForm((current) => ({
                    ...current,
                    status: event.target.value as FactoryInput['status'],
                  }))
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                <Plus size={15} />
                Add factory
              </Button>
            </div>
          </form>

          <ResultNote result={factoryResult} />

          <DataTable
            columns={[
              {
                key: 'name',
                header: 'Factory',
                sortValue: (row) => row.name,
                render: (row) => <span className="table-strong">{row.name}</span>,
              },
              {
                key: 'code',
                header: 'Code',
                sortValue: (row) => row.code,
                render: (row) => <span className="table-mono">{row.code}</span>,
              },
              {
                key: 'province',
                header: 'Province',
                sortValue: (row) => row.province ?? '',
                render: (row) => row.province || '—',
              },
              {
                key: 'usage',
                header: 'Usage',
                align: 'right',
                sortValue: (row) => factoryUsage(row),
                render: (row) => `${formatInteger(factoryUsage(row))} refs`,
              },
              {
                key: 'status',
                header: 'Status',
                sortValue: (row) => row.status,
                render: (row) => (
                  <Badge tone={row.status === 'active' ? 'green' : 'neutral'}>
                    {row.status === 'active' ? 'Active' : 'Inactive'}
                  </Badge>
                ),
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
                      variant="ghost"
                      onClick={() => setFactoryResult(onToggleFactoryStatus(row.id))}
                    >
                      <Power size={13} />
                      {row.status === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`Remove factory ${row.name}?`)) {
                          setFactoryResult(onDeleteFactory(row.id))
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
            rows={dataset.factories}
            rowKey={(row) => row.id}
            pageSize={10}
            emptyTitle="No factories"
            emptyDescription="Add a factory to make it available in filters and imports."
          />
        </Card>

        <Card className="master-card">
          <SectionHeader
            title="Buyers"
            subtitle="Add a buyer, change its status, or remove an unreferenced record."
            actions={<Badge tone="green">{activeBuyers} active</Badge>}
          />

          <form className="settings-form master-form" onSubmit={submitBuyer}>
            <label className="settings-field">
              <span>Buyer name</span>
              <input
                type="text"
                value={buyerForm.name}
                onChange={(event) =>
                  setBuyerForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. BMBS"
                required
              />
            </label>
            <label className="settings-field">
              <span>Code</span>
              <input
                type="text"
                value={buyerForm.code}
                onChange={(event) =>
                  setBuyerForm((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="Auto-generated from name"
              />
            </label>
            <label className="settings-field">
              <span>Company name</span>
              <input
                type="text"
                value={buyerForm.companyName}
                onChange={(event) =>
                  setBuyerForm((current) => ({ ...current, companyName: event.target.value }))
                }
                placeholder="Legal or trading name"
              />
            </label>
            <label className="settings-field">
              <span>Location</span>
              <input
                type="text"
                value={buyerForm.location}
                onChange={(event) =>
                  setBuyerForm((current) => ({ ...current, location: event.target.value }))
                }
                placeholder="e.g. Surabaya"
              />
            </label>
            <label className="settings-field">
              <span>Status</span>
              <select
                value={buyerForm.status}
                onChange={(event) =>
                  setBuyerForm((current) => ({
                    ...current,
                    status: event.target.value as BuyerInput['status'],
                  }))
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                <Plus size={15} />
                Add buyer
              </Button>
            </div>
          </form>

          <ResultNote result={buyerResult} />

          <DataTable
            columns={[
              {
                key: 'name',
                header: 'Buyer',
                sortValue: (row) => row.name,
                render: (row) => <span className="table-strong">{row.name}</span>,
              },
              {
                key: 'code',
                header: 'Code',
                sortValue: (row) => row.code,
                render: (row) => <span className="table-mono">{row.code}</span>,
              },
              {
                key: 'companyName',
                header: 'Company',
                sortValue: (row) => row.companyName,
                render: (row) => row.companyName || '—',
              },
              {
                key: 'location',
                header: 'Location',
                sortValue: (row) => row.location,
                render: (row) => row.location || '—',
              },
              {
                key: 'usage',
                header: 'Usage',
                align: 'right',
                sortValue: (row) => buyerUsage(row),
                render: (row) => `${formatInteger(buyerUsage(row))} refs`,
              },
              {
                key: 'status',
                header: 'Status',
                sortValue: (row) => row.status,
                render: (row) => (
                  <Badge tone={row.status === 'active' ? 'green' : 'neutral'}>
                    {row.status === 'active' ? 'Active' : 'Inactive'}
                  </Badge>
                ),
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
                      variant="ghost"
                      onClick={() => setBuyerResult(onToggleBuyerStatus(row.id))}
                    >
                      <Power size={13} />
                      {row.status === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`Remove buyer ${row.name}?`)) {
                          setBuyerResult(onDeleteBuyer(row.id))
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
            rows={dataset.buyers}
            rowKey={(row) => row.id}
            pageSize={10}
            emptyTitle="No buyers"
            emptyDescription="Add a buyer to make it available in filters and imports."
          />
        </Card>
      </div>

      <div className="settings-grid">
        <Card className="master-card">
          <SectionHeader
            title="Origins"
            subtitle="Loading origins available when recording deliveries. Add new origins beyond the defaults."
            actions={<Badge tone="green">{dataset.originRegions.length} origins</Badge>}
          />

          <form className="settings-form master-form" onSubmit={submitOrigin}>
            <label className="settings-field">
              <span>Origin name</span>
              <input
                type="text"
                value={originForm.name}
                onChange={(event) =>
                  setOriginForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. KOTABINGKU"
                required
              />
            </label>
            <label className="settings-field">
              <span>Code</span>
              <input
                type="text"
                value={originForm.code}
                onChange={(event) =>
                  setOriginForm((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="Auto-generated from name"
              />
            </label>
            <label className="settings-field">
              <span>Province</span>
              <input
                type="text"
                value={originForm.province}
                onChange={(event) =>
                  setOriginForm((current) => ({ ...current, province: event.target.value }))
                }
                placeholder="e.g. Central Kalimantan"
              />
            </label>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                <Plus size={15} />
                Add origin
              </Button>
            </div>
          </form>

          <ResultNote result={originResult} />

          <DataTable
            columns={[
              {
                key: 'name',
                header: 'Origin',
                sortValue: (row) => row.name,
                render: (row) => <span className="table-strong">{row.name}</span>,
              },
              {
                key: 'code',
                header: 'Code',
                sortValue: (row) => row.code,
                render: (row) => <span className="table-mono">{row.code}</span>,
              },
              {
                key: 'province',
                header: 'Province',
                sortValue: (row) => row.province,
                render: (row) => row.province || '—',
              },
              {
                key: 'usage',
                header: 'Usage',
                align: 'right',
                sortValue: (row) => originUsage(row.id, row.name),
                render: (row) => `${formatInteger(originUsage(row.id, row.name))} refs`,
              },
              {
                key: 'status',
                header: 'Status',
                sortValue: (row) => row.status ?? 'active',
                render: (row) => (
                  <Badge tone={(row.status ?? 'active') === 'active' ? 'green' : 'neutral'}>
                    {(row.status ?? 'active') === 'active' ? 'Active' : 'Inactive'}
                  </Badge>
                ),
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
                      variant="ghost"
                      onClick={() => setOriginResult(onToggleOriginStatus(row.id))}
                    >
                      <Power size={13} />
                      {(row.status ?? 'active') === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`Remove origin ${row.name}?`)) {
                          setOriginResult(onDeleteOrigin(row.id))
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
            rows={dataset.originRegions}
            rowKey={(row) => row.id}
            pageSize={10}
            emptyTitle="No origins"
            emptyDescription="Add an origin to make it available when recording deliveries."
          />
        </Card>

        <Card>
          <SectionHeader
            title="About origins"
            subtitle="Origins feed the delivery form and logistics origin analysis."
            actions={<Badge tone="blue">Loading points</Badge>}
          />
          <div className="security-list">
            <div className="security-row">
              <span className="security-icon">
                <MapPin size={17} />
              </span>
              <div>
                <strong>Delivery availability</strong>
                <p>
                  New origins appear immediately in the Add Delivery and Edit Delivery forms and can be
                  used as loading points for any factory.
                </p>
              </div>
            </div>
            <div className="security-row">
              <span className="security-icon">
                <Building2 size={17} />
              </span>
              <div>
                <strong>Referenced origins</strong>
                <p>
                  An origin used by any delivery cannot be removed. This keeps historical logistics
                  analysis intact.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="settings-grid">
        <Card>
          <SectionHeader
            title="How removal works"
            subtitle="Master data changes never delete delivery history."
            actions={<Badge tone="blue">Safe references</Badge>}
          />
          <div className="security-list">
            <div className="security-row">
              <span className="security-icon">
                <Building2 size={17} />
              </span>
              <div>
                <strong>Referenced factories</strong>
                <p>
                  A factory that appears in deliveries or factory transactions cannot be removed. Use
                  Deactivate to hide it from filter options while keeping historical analysis intact.
                </p>
              </div>
            </div>
            <div className="security-row">
              <span className="security-icon">
                <UsersRound size={17} />
              </span>
              <div>
                <strong>Referenced buyers</strong>
                <p>
                  A buyer that appears in deliveries cannot be removed. Use Deactivate to hide it from
                  filter options while keeping historical analysis intact.
                </p>
              </div>
            </div>
          </div>
        </Card>
        <Card>
          <SectionHeader
            title="Adding records"
            subtitle="New factories and buyers become available immediately."
            actions={<Badge tone="green">Local-first</Badge>}
          />
          <div className="security-list">
            <div className="security-row">
              <span className="security-icon">
                <Plus size={17} />
              </span>
              <div>
                <strong>Filter availability</strong>
                <p>
                  New active factories and buyers appear in the global filters. Inactive records stay in
                  master data but are hidden from filter choices.
                </p>
              </div>
            </div>
            <div className="security-row">
              <span className="security-icon">
                <Building2 size={17} />
              </span>
              <div>
                <strong>Import behaviour</strong>
                <p>
                  If an imported delivery uses a new factory or buyer name, the import adds it to master
                  data automatically and flags it as a warning.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}