import { useMemo } from 'react'
import {
  Calculator,
  CircleDollarSign,
  FileText,
  Receipt,
  Settings2,
  TrendingUp,
  Truck,
  Upload,
  Wallet,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import {
  Badge,
  Button,
  Card,
  InfoNote,
  KpiCard,
  PageHeader,
  SectionHeader,
  StatStrip,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import { FinancialCoverageChart } from '../components/Charts'
import { DataTable } from '../components/DataTable'
import { filterTransactions } from '../lib/dataEngine'
import {
  formatDate,
  formatIdr,
  formatQuantity,
  formatPct,
} from '../lib/format'

function valueOrNot(value: number | null, formatter: (value: number) => string, missing = 'Not calculable') {
  return value == null ? missing : formatter(value)
}

function formatCostPerKg(valuePerMt: number | null) {
  return valuePerMt == null ? 'Not available' : `${formatIdr(valuePerMt / 1000)} / KG`
}

export function FinancialAnalysis({
  dataset,
  deliveries,
  financial,
  filters,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
}: DashboardPageProps) {
  const transactions = useMemo(
    () =>
      filterTransactions(dataset, filters)
        .filter((transaction) => transaction.type === 'deposit')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [dataset, filters],
  )
  const completeCoverage = deliveries.length
    ? (financial.completeCostDeliveries / deliveries.length) * 100
    : 0
  const purchasePriceAvailable = financial.purchaseValueIdr > 0
  const salesPriceAvailable = financial.salesCoveragePct > 0

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="FINANCIAL ANALYSIS"
        title="Financial Performance"
        description="Purchase value, sales value, gross profit, trucking expense, operating expense, and net profit. Missing values are never inferred."
        actions={
          <div className="header-actions">
            <ExportActions
              onExportCsv={onExportCsv}
              onExportExcel={onExportExcel}
              onPrint={onPrint}
              isExporting={isExporting}
            />
            <Button size="sm" variant="primary" onClick={onImportClick}>
              <Upload size={14} />
              Import
            </Button>
          </div>
        }
      />

      <InfoNote tone={completeCoverage >= 90 ? 'success' : 'warning'}>
        <b>Financial data readiness.</b> {formatPct(completeCoverage)} of transactions have a complete
        cost set (sales price, purchase price, trucking cost, and operating cost). Purchase value is
        available from factory deposit transactions; profit and margin are calculated only where the
        required fields are present.
      </InfoNote>

      <div className="kpi-grid kpi-grid-6">
        <KpiCard
          label="Purchase value"
          value={purchasePriceAvailable ? formatIdr(financial.purchaseValueIdr) : 'Not supplied'}
          icon={Wallet}
          accent="green"
          sub={`${formatQuantity(financial.purchaseQuantityMt)} deposited · incl. PPN`}
        />
        <KpiCard
          label="Weighted purchase cost"
          value={formatCostPerKg(financial.weightedPurchaseCostPerMt)}
          icon={Receipt}
          accent="blue"
          sub="Excluding PPN, weighted by deposited quantity"
        />
        <KpiCard
          label="Sales value"
          value={salesPriceAvailable ? formatIdr(financial.salesValueIdr) : 'Not supplied'}
          icon={TrendingUp}
          accent="amber"
          sub={`${formatPct(financial.salesCoveragePct)} of delivered quantity priced`}
        />
        <KpiCard
          label="Gross profit"
          value={valueOrNot(financial.grossProfitIdr, formatIdr)}
          icon={CircleDollarSign}
          accent="green"
          sub={
            financial.grossProfitPerMt == null
              ? 'Requires sales and purchase price on the same record'
              : formatCostPerKg(financial.grossProfitPerMt)
          }
        />
        <KpiCard
          label="Net profit"
          value={valueOrNot(financial.netProfitIdr, formatIdr)}
          icon={Calculator}
          accent="violet"
          sub={
            financial.netProfitPerMt == null
              ? 'Requires a complete cost set'
              : formatCostPerKg(financial.netProfitPerMt)
          }
        />
        <KpiCard
          label="Profit margin"
          value={valueOrNot(financial.profitMarginPct, (value) => formatPct(value))}
          icon={FileText}
          accent="blue"
          sub={
            financial.profitMarginPct == null
              ? 'Not calculable from current data'
              : `Across ${financial.completeCostDeliveries} complete records`
          }
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Trucking expense',
            value: financial.truckingExpenseIdr ? formatIdr(financial.truckingExpenseIdr) : 'Not supplied',
            sub: `${formatPct(financial.truckingCoveragePct)} of records carry cost`,
            tone: financial.truckingCoveragePct >= 90 ? 'green' : 'amber',
          },
          {
            label: 'Operating expense',
            value: financial.operationalExpenseIdr
              ? formatIdr(financial.operationalExpenseIdr)
              : 'Not supplied',
            sub: `${formatPct(financial.operationalCoveragePct)} of records carry cost`,
            tone: financial.operationalCoveragePct >= 90 ? 'green' : 'amber',
          },
          {
            label: 'Sales price coverage',
            value: formatPct(financial.salesCoveragePct),
            sub: `${financial.pricedDeliveries} of ${financial.totalDeliveries} transactions`,
            tone: financial.salesCoveragePct >= 90 ? 'green' : 'amber',
          },
          {
            label: 'Complete cost records',
            value: `${financial.completeCostDeliveries} / ${financial.totalDeliveries}`,
            sub: `${formatPct(completeCoverage)} coverage`,
            tone: completeCoverage >= 90 ? 'green' : 'amber',
          },
        ]}
      />

      <div className="financial-top-grid">
        <Card>
          <SectionHeader
            title="Financial data coverage"
            subtitle="A profit figure is only shown when the underlying cost set is complete."
            actions={<Badge tone={completeCoverage >= 90 ? 'green' : 'amber'}>{formatPct(completeCoverage)} ready</Badge>}
          />
          <FinancialCoverageChart
            salesCoverage={financial.salesCoveragePct}
            truckingCoverage={financial.truckingCoveragePct}
            operationalCoverage={financial.operationalCoveragePct}
            completeCoverage={completeCoverage}
          />
        </Card>
        <Card>
          <SectionHeader
            title="What is available"
            subtitle="Actual values in the current selection."
          />
          <div className="finance-readiness">
            <div className={purchasePriceAvailable ? 'ready-row ready' : 'ready-row'}>
              <span className="ready-dot" />
              <div>
                <strong>Purchase value</strong>
                <span>
                  {purchasePriceAvailable
                    ? `${formatIdr(financial.purchaseValueIdr)} from ${transactions.length} deposit transactions`
                    : 'No factory deposit transactions in scope'}
                </span>
              </div>
              <Badge tone={purchasePriceAvailable ? 'green' : 'neutral'}>
                {purchasePriceAvailable ? 'Available' : 'Missing'}
              </Badge>
            </div>
            <div className={salesPriceAvailable ? 'ready-row ready' : 'ready-row'}>
              <span className="ready-dot" />
              <div>
                <strong>Sales value</strong>
                <span>
                  {salesPriceAvailable
                    ? `${formatIdr(financial.salesValueIdr)} from priced delivery records`
                    : 'No sales price on delivery records'}
                </span>
              </div>
              <Badge tone={salesPriceAvailable ? 'green' : 'amber'}>
                {salesPriceAvailable ? 'Partial' : 'Missing'}
              </Badge>
            </div>
            <div className={financial.truckingCoveragePct >= 90 ? 'ready-row ready' : 'ready-row'}>
              <span className="ready-dot" />
              <div>
                <strong>Trucking cost</strong>
                <span>
                  {financial.truckingCoveragePct >= 90
                    ? formatIdr(financial.truckingExpenseIdr)
                    : 'No trucking cost on delivery records'}
                </span>
              </div>
              <Badge tone={financial.truckingCoveragePct >= 90 ? 'green' : 'amber'}>
                {financial.truckingCoveragePct >= 90 ? 'Available' : 'Missing'}
              </Badge>
            </div>
            <div className={financial.operationalCoveragePct >= 90 ? 'ready-row ready' : 'ready-row'}>
              <span className="ready-dot" />
              <div>
                <strong>Operating cost</strong>
                <span>
                  {financial.operationalCoveragePct >= 90
                    ? formatIdr(financial.operationalExpenseIdr)
                    : 'No operating cost on delivery records'}
                </span>
              </div>
              <Badge tone={financial.operationalCoveragePct >= 90 ? 'green' : 'amber'}>
                {financial.operationalCoveragePct >= 90 ? 'Available' : 'Missing'}
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Factory deposit ledger"
          subtitle="Purchase transactions used for purchase value and weighted purchase cost."
          actions={
            <div className="section-actions">
              <Badge tone="neutral">{transactions.length} deposits</Badge>
              <Button size="sm" variant="ghost" onClick={onImportClick}>
                <Settings2 size={14} />
                Import financial data
              </Button>
            </div>
          }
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
              key: 'referenceNo',
              header: 'Reference',
              sortValue: (row) => row.referenceNo,
              render: (row) => <span className="table-ref">{row.referenceNo}</span>,
            },
            {
              key: 'factory',
              header: 'Factory',
              sortValue: (row) => row.factory,
              render: (row) => <span className="table-strong">{row.factory}</span>,
            },
            {
              key: 'quantityMt',
              header: 'Quantity',
              align: 'right',
              sortValue: (row) => row.quantityMt,
              render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
            },
            {
              key: 'unitPrice',
              header: 'Purchase / KG',
              align: 'right',
              sortValue: (row) => row.unitPriceIdrPerKg ?? 0,
              render: (row) =>
                row.unitPriceIdrPerKg == null ? '—' : formatIdr(row.unitPriceIdrPerKg),
            },
            {
              key: 'subtotalIdr',
              header: 'Subtotal',
              align: 'right',
              sortValue: (row) => row.subtotalIdr ?? 0,
              render: (row) => formatIdr(row.subtotalIdr),
            },
            {
              key: 'ppnAmountIdr',
              header: 'PPN',
              align: 'right',
              sortValue: (row) => row.ppnAmountIdr ?? 0,
              render: (row) => formatIdr(row.ppnAmountIdr),
            },
            {
              key: 'totalAmountIdr',
              header: 'Total incl. PPN',
              align: 'right',
              sortValue: (row) => row.totalAmountIdr ?? 0,
              render: (row) => <b>{formatIdr(row.totalAmountIdr)}</b>,
            },
          ]}
          rows={transactions}
          rowKey={(row) => row.id}
          pageSize={10}
          emptyTitle="No deposit transactions"
          emptyDescription="No factory deposit records in the current selection."
        />
      </Card>

      <div className="insight-grid">
        <Card className="insight-card">
          <div className="insight-icon">
            <Receipt size={18} />
          </div>
          <div>
            <span>Purchase cost</span>
            <strong>
              {financial.weightedPurchaseCostPerMt == null
                ? 'Not available'
                : formatCostPerKg(financial.weightedPurchaseCostPerMt)}
            </strong>
            <p>
              Weighted by deposited quantity and excluding PPN. This is the actual purchase cost recorded
              in factory deposit transactions.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-amber">
            <Truck size={18} />
          </div>
          <div>
            <span>Trucking cost</span>
            <strong>{formatPct(financial.truckingCoveragePct)} coverage</strong>
            <p>
              {financial.truckingCoveragePct >= 90
                ? `${formatIdr(financial.truckingExpenseIdr)} recorded across delivery records.`
                : 'Import trucking cost per delivery to calculate cost per KG and net profit.'}
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-blue">
            <Calculator size={18} />
          </div>
          <div>
            <span>Profitability</span>
            <strong>
              {financial.profitMarginPct == null ? 'Not calculable' : formatPct(financial.profitMarginPct)}
            </strong>
            <p>
              {financial.profitMarginPct == null
                ? 'A complete cost set is required. No profit or margin is inferred from partial data.'
                : `Net profit of ${formatIdr(financial.netProfitIdr)} across ${financial.completeCostDeliveries} complete records.`}
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}