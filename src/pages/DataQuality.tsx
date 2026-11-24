import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Gauge,
  RefreshCw,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import type { ImportResult } from '../types'
import {
  Badge,
  Button,
  Card,
  InfoNote,
  PageHeader,
  SectionHeader,
  SegmentedControl,
  StatStrip,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import { downloadImportTemplate } from '../lib/importData'
import { formatDate, formatInteger } from '../lib/format'

function severityTone(severity: 'high' | 'medium' | 'low') {
  return severity === 'high' ? 'red' : severity === 'medium' ? 'amber' : 'neutral'
}

export function DataQuality({
  dataset,
  quality,
  onExportExcel,
  onPrint,
  isExporting,
  onImportFile,
  isImporting,
  onResetSnapshot,
  storageError,
  onExportQualityCsv,
}: DashboardPageProps) {
  const [mode, setMode] = useState<'append' | 'replace'>('append')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File) => {
    const imported = await onImportFile(file, mode)
    setResult(imported)
    if (fileRef.current) fileRef.current.value = ''
  }

  const onDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) await handleFile(file)
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="DATA QUALITY"
        title="Data Quality & Import"
        description="Validate imported PKS delivery data, detect duplicates and outliers, monitor completeness, and reconcile quantity bases."
        actions={
          <div className="header-actions">
            <ExportActions
              onExportCsv={onExportQualityCsv}
              onExportExcel={onExportExcel}
              onPrint={onPrint}
              isExporting={isExporting}
            />
            <Button size="sm" variant="secondary" onClick={onExportQualityCsv}>
              <Download size={14} />
              Quality report
            </Button>
          </div>
        }
      />

      {storageError ? (
        <InfoNote tone="danger">
          <b>Browser storage issue.</b> {storageError}
        </InfoNote>
      ) : null}

      <div className="quality-top-grid">
        <Card className="quality-score-card">
          <div
            className="quality-score-ring"
            style={{
              background: `conic-gradient(var(--green) ${quality.qualityScore}%, #e7efeb 0)`,
            }}
          >
            <div>
              <strong>{quality.qualityScore.toFixed(1)}</strong>
              <span>quality score</span>
            </div>
          </div>
          <div className="quality-score-copy">
            <div className="eyebrow">DATA HEALTH</div>
            <h2>{quality.qualityScore >= 90 ? 'Healthy' : quality.qualityScore >= 75 ? 'Needs review' : 'Action required'}</h2>
            <p>
              {quality.totalRecords} records in the current scope. Score reflects exact duplicates,
              potential duplicates, missing operational fields, quantity outliers, and quantity-basis
              mismatches.
            </p>
            <div className="quality-badges">
              <Badge tone={quality.exactDuplicates ? 'red' : 'green'}>
                {quality.exactDuplicates} exact duplicates
              </Badge>
              <Badge tone={quality.potentialDuplicates ? 'amber' : 'green'}>
                {quality.potentialDuplicates} potential groups
              </Badge>
              <Badge tone={quality.reconciliationIssues ? 'amber' : 'green'}>
                {quality.reconciliationIssues} basis mismatches
              </Badge>
            </div>
          </div>
        </Card>
        <Card>
          <SectionHeader
            title="Import delivery data"
            subtitle="CSV or XLSX. Use the template to match the expected column names."
            actions={<Badge tone="blue">Local-first</Badge>}
          />
          <div className="import-mode">
            <SegmentedControl<'append' | 'replace'>
              value={mode}
              onChange={setMode}
              ariaLabel="Import mode"
              options={[
                { value: 'append', label: 'Append & dedupe' },
                { value: 'replace', label: 'Replace all' },
              ]}
            />
            <Button size="sm" variant="ghost" onClick={downloadImportTemplate}>
              <FileSpreadsheet size={14} />
              Download template
            </Button>
          </div>
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') fileRef.current?.click()
            }}
          >
            <span className="dropzone-icon">
              {isImporting ? <RefreshCw size={20} className="spin" /> : <Upload size={20} />}
            </span>
            <strong>{isImporting ? 'Validating and importing…' : 'Drop a delivery file here'}</strong>
            <span>CSV or XLSX · quantities in KG · financial fields optional</span>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleFile(file)
              }}
            />
          </div>
          {result ? (
            <div className="import-result">
              <div className="import-result-head">
                <CheckCircle2 size={16} />
                <strong>Import complete</strong>
                <Badge tone="green">{result.imported} imported</Badge>
              </div>
              <div className="import-result-metrics">
                <div>
                  <span>Imported</span>
                  <b>{formatInteger(result.imported)}</b>
                </div>
                <div>
                  <span>Skipped duplicates</span>
                  <b>{formatInteger(result.skipped)}</b>
                </div>
                <div>
                  <span>Issues</span>
                  <b>{formatInteger(result.issues.length)}</b>
                </div>
              </div>
              {result.issues.length ? (
                <div className="import-issue-list">
                  {result.issues.slice(0, 6).map((issue, index) => (
                    <div className="import-issue" key={`${issue.row}-${issue.field}-${index}`}>
                      <span className={issue.severity === 'error' ? 'issue-dot error' : 'issue-dot warning'} />
                      <span>
                        Row {issue.row || '—'} · {issue.field}: {issue.message}
                      </span>
                    </div>
                  ))}
                  {result.issues.length > 6 ? (
                    <small>+ {result.issues.length - 6} more issues</small>
                  ) : null}
                </div>
              ) : (
                <div className="import-clean">
                  <ShieldCheck size={14} /> No import issues detected.
                </div>
              )}
            </div>
          ) : null}
        </Card>
      </div>

      <StatStrip
        items={[
          { label: 'Records in scope', value: formatInteger(quality.totalRecords), tone: 'green' },
          { label: 'Exact duplicates', value: formatInteger(quality.exactDuplicates), tone: quality.exactDuplicates ? 'amber' : 'green' },
          { label: 'Potential duplicate groups', value: formatInteger(quality.potentialDuplicates), tone: quality.potentialDuplicates ? 'amber' : 'green' },
          { label: 'Missing buyer', value: formatInteger(quality.missingBuyer), tone: quality.missingBuyer ? 'amber' : 'green' },
          { label: 'Missing truck', value: formatInteger(quality.missingTruck), tone: quality.missingTruck ? 'amber' : 'green' },
          { label: 'Quantity outliers', value: formatInteger(quality.quantityOutliers), tone: quality.quantityOutliers ? 'amber' : 'green' },
        ]}
      />

      <div className="quality-bottom-grid">
        <Card>
          <SectionHeader
            title="Detected issues"
            subtitle="Issues are flags, not automatic deletions. Review before changing source records."
            actions={<Badge tone={quality.issues.length ? 'amber' : 'green'}>{quality.issues.length} issue types</Badge>}
          />
          {quality.issues.length ? (
            <div className="issue-list">
              {quality.issues.map((issue) => (
                <article className="issue-card" key={issue.id}>
                  <div className="issue-head">
                    <span className="issue-icon">
                      {issue.severity === 'high' ? (
                        <AlertTriangle size={16} />
                      ) : issue.severity === 'medium' ? (
                        <ScanSearch size={16} />
                      ) : (
                        <Gauge size={16} />
                      )}
                    </span>
                    <div>
                      <div className="issue-title-row">
                        <strong>{issue.title}</strong>
                        <Badge tone={severityTone(issue.severity)}>{issue.severity}</Badge>
                      </div>
                      <p>{issue.detail}</p>
                    </div>
                  </div>
                  <div className="issue-foot">
                    <span>{issue.type}</span>
                    <span>{issue.recordIds.length} record{issue.recordIds.length === 1 ? '' : 's'}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="quality-clean">
              <ShieldCheck size={22} />
              <div>
                <strong>No data quality issues detected</strong>
                <p>Duplicates, missing operational fields, outliers, and quantity-basis mismatches are clear in the current scope.</p>
              </div>
            </div>
          )}
        </Card>

        <div className="quality-side-stack">
          <Card>
            <SectionHeader title="Quantity reconciliation" subtitle="Quantity basis hierarchy used by analytics." />
            <div className="basis-list">
              <div className="basis-row">
                <span className="basis-rank">1</span>
                <div>
                  <strong>Accepted quantity</strong>
                  <span>Preferred when present</span>
                </div>
                <Badge tone="green">Primary</Badge>
              </div>
              <div className="basis-row">
                <span className="basis-rank">2</span>
                <div>
                  <strong>Received quantity</strong>
                  <span>Used when accepted is blank</span>
                </div>
                <Badge tone="neutral">Fallback</Badge>
              </div>
              <div className="basis-row">
                <span className="basis-rank">3</span>
                <div>
                  <strong>Dispatched quantity</strong>
                  <span>Used when received is blank</span>
                </div>
                <Badge tone="neutral">Fallback</Badge>
              </div>
              <div className="basis-row">
                <span className="basis-rank">4</span>
                <div>
                  <strong>Ordered quantity</strong>
                  <span>Used only when all others are blank</span>
                </div>
                <Badge tone="neutral">Last resort</Badge>
              </div>
            </div>
            <InfoNote>
              Cancelled records remain visible but are excluded from delivered volume. Analytics never
              add ordered, dispatched, received, and accepted quantities together.
            </InfoNote>
          </Card>

          <Card>
            <SectionHeader title="Data source" subtitle="Snapshot metadata and reset controls." />
            <div className="source-meta">
              <div>
                <span>Source</span>
                <strong>{dataset.meta.source}</strong>
              </div>
              <div>
                <span>Fetched</span>
                <strong>{formatDate(dataset.meta.fetchedAt.slice(0, 10), 'long')}</strong>
              </div>
              <div>
                <span>Coverage</span>
                <strong>
                  {formatDate(dataset.meta.firstDate)} – {formatDate(dataset.meta.lastDate)}
                </strong>
              </div>
              <div>
                <span>Records</span>
                <strong>{formatInteger(dataset.meta.recordCount)}</strong>
              </div>
              <div>
                <span>Unit</span>
                <strong>{dataset.meta.quantityUnit}</strong>
              </div>
            </div>
            <div className="source-actions">
              <Button size="sm" variant="secondary" onClick={onResetSnapshot}>
                <RotateCcw size={14} />
                Reset to snapshot
              </Button>
              <Button size="sm" variant="ghost" onClick={onExportQualityCsv}>
                <Download size={14} />
                Quality CSV
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <InfoNote tone="info">
        <b>Import columns.</b> Required: <code>date</code>, <code>factory</code>, <code>buyer</code>, and
        either <code>quantity_kg</code> or <code>quantity_mt</code>. Optional: supplier, origin,
        destination, truck_plate, reference_no, status, purchase_price_idr_per_kg,
        sales_price_idr_per_mt, trucking_cost_idr, operational_cost_idr, ordered/dispatched/received/accepted
        quantities, and notes.
      </InfoNote>
    </div>
  )
}