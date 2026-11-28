import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  Database,
  Info,
  LockKeyhole,
  RotateCcw,
  Save,
  ShieldCheck,
  Target,
} from 'lucide-react'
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
import { formatDate, formatQuantity } from '../lib/format'

export function SettingsPage({
  dataset,
  quality,
  onUpdateSettings,
  onResetSnapshot,
  cleanDeliveryStart,
  storageError,
}: DashboardPageProps) {
  const [target, setTarget] = useState(String(dataset.settings.monthlyTargetMt * 1000))
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setTarget(String(dataset.settings.monthlyTargetMt * 1000))
  }, [dataset.settings.monthlyTargetMt])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = Number(target)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    onUpdateSettings({ monthlyTargetMt: parsed / 1000 })
    setSaved(true)
    setTimeout(() => setSaved(false), 2200)
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="SETTINGS"
        title="Workspace Settings"
        description="Manage the monthly PKS target, inspect the data source, and control the local workspace state."
      />

      {storageError ? (
        <InfoNote tone="danger">
          <b>Browser storage issue.</b> {storageError}
        </InfoNote>
      ) : null}

      <StatStrip
        items={[
          {
            label: 'Monthly target',
            value: formatQuantity(dataset.settings.monthlyTargetMt),
            tone: 'green',
          },
          { label: 'Quantity unit', value: 'KG (kilograms)' },
          { label: 'Currency', value: 'IDR' },
          { label: 'Quality score', value: `${quality.qualityScore.toFixed(1)} / 100`, tone: 'blue' },
        ]}
      />

      <div className="settings-grid">
        <Card>
          <SectionHeader
            title="Delivery target"
            subtitle="The monthly target is used across the executive overview, weekly pro-rata targets, and monthly achievement."
            actions={<Badge tone="green">{saved ? 'Saved' : 'Active'}</Badge>}
          />
          <form className="settings-form" onSubmit={submit}>
            <label className="settings-field">
              <span>Monthly PKS target (KG)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                required
              />
              <small>Enter the approved monthly delivery target in kilograms.</small>
            </label>
            <div className="settings-actions">
              <Button type="submit" variant="primary">
                <Save size={15} />
                Save target
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setTarget(String(dataset.settings.monthlyTargetMt * 1000))}
              >
                Reset field
              </Button>
            </div>
          </form>
          <InfoNote>
            <b>Weekly target note.</b> Weekly targets shown in the dashboard are a pro-rata allocation of
            the monthly target (monthly target ÷ 4). They are a planning aid, not a separately approved
            weekly target.
          </InfoNote>
        </Card>

        <Card>
          <SectionHeader
            title="Company & data model"
            subtitle="Reference data used throughout the workspace."
            actions={<Badge tone="neutral">KG / IDR</Badge>}
          />
          <div className="settings-detail-list">
            <div className="settings-detail-row">
              <span className="settings-detail-icon">
                <Building2 size={16} />
              </span>
              <div>
                <span>Company</span>
                <strong>{dataset.settings.companyName}</strong>
              </div>
            </div>
            <div className="settings-detail-row">
              <span className="settings-detail-icon">
                <Target size={16} />
              </span>
              <div>
                <span>Quantity standard</span>
                <strong>Kilograms (KG)</strong>
              </div>
            </div>
            <div className="settings-detail-row">
              <span className="settings-detail-icon">
                <Database size={16} />
              </span>
              <div>
                <span>Records in dataset</span>
                <strong>{dataset.deliveries.length} delivery transactions</strong>
              </div>
            </div>
            <div className="settings-detail-row">
              <span className="settings-detail-icon">
                <LockKeyhole size={16} />
              </span>
              <div>
                <span>Local-first storage</span>
                <strong>Workspace data is saved in this browser</strong>
              </div>
            </div>
          </div>
          <div className="settings-source">
            <div>
              <span>Source</span>
              <strong>{dataset.meta.source}</strong>
            </div>
            <div>
              <span>Snapshot date</span>
              <strong>{formatDate(dataset.meta.fetchedAt.slice(0, 10), 'long')}</strong>
            </div>
            <div>
              <span>Coverage</span>
              <strong>
                {formatDate(dataset.meta.firstDate)} – {formatDate(dataset.meta.lastDate)}
              </strong>
            </div>
          </div>
          <div className="settings-actions">
            <Button variant="secondary" onClick={onResetSnapshot}>
              <RotateCcw size={15} />
              Reset to reference snapshot
            </Button>
            <Button variant="danger" onClick={cleanDeliveryStart}>
              <Database size={15} />
              Clean delivery start
            </Button>
          </div>
        </Card>
      </div>

      <div className="settings-grid">
        <Card>
          <SectionHeader
            title="Access & deployment"
            subtitle="This workspace is designed to be independently maintainable."
            actions={<Badge tone="green">Local-first</Badge>}
          />
          <div className="security-list">
            <div className="security-row">
              <span className="security-icon">
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>Data accuracy</strong>
                <p>
                  Imported records are validated, duplicate-checked, and normalised to KG. No financial
                  value is inferred from missing data.
                </p>
              </div>
            </div>
            <div className="security-row">
              <span className="security-icon">
                <LockKeyhole size={17} />
              </span>
              <div>
                <strong>Production authentication</strong>
                <p>
                  Deploy this independent application behind Mahaka Gama Borneo's corporate SSO or identity provider.
                  The supplied SQL schema includes a Supabase/PostgreSQL role and row-level security
                  pattern for a production deployment.
                </p>
              </div>
            </div>
            <div className="security-row">
              <span className="security-icon">
                <Info size={17} />
              </span>
              <div>
                <strong>Data portability</strong>
                <p>
                  Export Excel workbooks and CSV files from every module. The Excel workbook contains
                  summary, delivery, factory, buyer, matrix, logistics, financial, and quality sheets.
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Quantity basis policy"
            subtitle="How the dashboard chooses a quantity when multiple fields are present."
          />
          <div className="basis-list">
            <div className="basis-row">
              <span className="basis-rank">1</span>
              <div>
                <strong>Accepted quantity</strong>
                <span>Used first when present</span>
              </div>
            </div>
            <div className="basis-row">
              <span className="basis-rank">2</span>
              <div>
                <strong>Received quantity</strong>
                <span>Used when accepted is blank</span>
              </div>
            </div>
            <div className="basis-row">
              <span className="basis-rank">3</span>
              <div>
                <strong>Dispatched quantity</strong>
                <span>Used when received is blank</span>
              </div>
            </div>
            <div className="basis-row">
              <span className="basis-rank">4</span>
              <div>
                <strong>Ordered quantity</strong>
                <span>Used only when all others are blank</span>
              </div>
            </div>
          </div>
          <InfoNote>
            Cancelled records remain visible in the recapitulation but are excluded from delivered volume.
            Analytics never add quantity bases together.
          </InfoNote>
        </Card>
      </div>
    </div>
  )
}