import { useMemo } from 'react'
import {
  Boxes,
  Factory,
  Gauge,
  TrendingUp,
  UsersRound,
  Upload,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  PageHeader,
  SectionHeader,
  StatStrip,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import { FactoryBarChart, MiniBarList } from '../components/Charts'
import { DataTable } from '../components/DataTable'
import {
  formatDate,
  formatInteger,
  formatQuantity,
  formatPct,
} from '../lib/format'
import {
  buildBuyerIdentityLookup,
  lookupBuyerIdentity,
} from '../lib/buyerIdentity'

function splitText(
  split: Array<{ buyer: string; quantityMt: number }>,
  label: (buyer: string) => string,
) {
  if (!split.length) return '—'
  return split.map((item) => `${label(item.buyer)} ${formatQuantity(item.quantityMt)}`).join(' · ')
}

export function FactoryAnalysis({
  dataset,
  deliveries,
  summary,
  factorySummaries,
  onFocusFactory,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
}: DashboardPageProps) {
  const topFactory = factorySummaries[0]
  const totalQuantity = summary.totalQuantityMt
  const averageDaily =
    summary.uniqueDates > 0 ? totalQuantity / summary.uniqueDates : 0
  const buyerIdentity = useMemo(
    () => buildBuyerIdentityLookup(dataset.buyers),
    [dataset.buyers],
  )

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="FACTORY ANALYSIS"
        title="Factory Performance"
        description="Supply contribution, buyer distribution, delivery frequency, and ranking for every PKS factory in scope."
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

      <div className="kpi-grid">
        <KpiCard
          label="Factory supply"
          value={formatQuantity(totalQuantity)}
          icon={Boxes}
          accent="green"
          sub={`${formatInteger(deliveries.length)} delivery transactions`}
        />
        <KpiCard
          label="Factories in scope"
          value={formatInteger(factorySummaries.length)}
          unit="factories"
          icon={Factory}
          accent="blue"
          sub={`${summary.uniqueFactories} active factories in the dataset`}
        />
        <KpiCard
          label="Top factory"
          value={topFactory?.factory ?? '—'}
          icon={TrendingUp}
          accent="amber"
          sub={topFactory ? `${formatQuantity(topFactory.quantityMt)} · ${formatPct(topFactory.contributionPct)} contribution` : 'No factory data'}
        />
        <KpiCard
          label="Average daily supply"
          value={formatQuantity(averageDaily)}
          icon={Gauge}
          accent="violet"
          sub={`${summary.uniqueDates} active delivery days`}
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Factory concentration',
            value: topFactory ? formatPct(topFactory.contributionPct) : '—',
            sub: topFactory ? `${topFactory.factory} share of delivered volume` : 'No data',
            tone: 'green',
          },
          {
            label: 'Factories with buyers',
            value: formatInteger(factorySummaries.filter((factory) => factory.buyers > 1).length),
            sub: 'Supply more than one buyer',
          },
          {
            label: 'Average buyers / factory',
            value: factorySummaries.length
              ? (factorySummaries.reduce((sum, factory) => sum + factory.buyers, 0) / factorySummaries.length).toFixed(1)
              : '—',
            sub: 'Distribution breadth',
            tone: 'blue',
          },
          {
            label: 'Last delivery',
            value: summary.lastDate ? formatDate(summary.lastDate) : '—',
            sub: 'Latest transaction in scope',
          },
        ]}
      />

      <div className="factory-chart-grid">
        <Card>
          <SectionHeader
            title="Factory contribution ranking"
            subtitle="Delivered volume by factory for the current filters."
            actions={<Badge tone="green">Top {factorySummaries.length} factories</Badge>}
          />
          <FactoryBarChart
            data={factorySummaries.map((factory) => ({
              factory: factory.factory,
              quantityMt: factory.quantityMt,
            }))}
          />
        </Card>
        <Card className="analytics-mix-card">
          <SectionHeader
            title="Top factory buyer mix"
            subtitle={topFactory ? `${topFactory.factory} distribution across buyers` : 'No factory selected'}
          />
          {topFactory ? (
            <>
              <div className="factory-mix-head">
                <div className="factory-mix-volume">
                  <span className="factory-mix-label">Delivered volume</span>
                  <strong className="factory-mix-total">{formatQuantity(topFactory.quantityMt)}</strong>
                </div>
                <Badge tone="green">{formatPct(topFactory.contributionPct)} of total</Badge>
              </div>
              <MiniBarList
                data={topFactory.buyerSplit.map((item) => {
                  const identity = lookupBuyerIdentity(
                    item.buyer,
                    buyerIdentity,
                    dataset.buyers,
                  )
                  return {
                    label: identity.shortLabel,
                    title: identity.fullName,
                    value: item.quantityMt,
                    sub: formatPct((item.quantityMt / topFactory.quantityMt) * 100),
                  }
                })}
                valueFormatter={(value) => formatQuantity(value)}
                maxValue={topFactory.quantityMt}
              />
            </>
          ) : (
            <EmptyState title="No factory data" icon={Factory} />
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Factory ranking & buyer distribution"
          subtitle="Click a factory row or Focus to filter the entire dashboard to that factory."
          actions={<Badge tone="neutral">{factorySummaries.length} factories</Badge>}
        />
        <DataTable
          columns={[
            {
              key: 'rank',
              header: '#',
              align: 'center',
              sortable: false,
              render: (_row, index) => index + 1,
            },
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
              render: (row) => (
                <span className="contribution-cell">
                  <span className="contribution-bar">
                    <span style={{ width: `${Math.min(100, row.contributionPct)}%` }} />
                  </span>
                  <b>{formatPct(row.contributionPct)}</b>
                </span>
              ),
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
              key: 'buyerSplit',
              header: 'Buyer distribution',
              sortValue: (row) => row.buyerSplit.length,
              render: (row) => (
                <span className="split-text">
                  {splitText(row.buyerSplit, (buyer) =>
                    lookupBuyerIdentity(buyer, buyerIdentity, dataset.buyers).shortLabel,
                  )}
                </span>
              ),
            },
            {
              key: 'focus',
              header: '',
              align: 'right',
              sortable: false,
              render: (row) => (
                <Button size="sm" variant="ghost" onClick={() => onFocusFactory(row.factory)}>
                  Focus
                </Button>
              ),
            },
          ]}
          rows={factorySummaries}
          rowKey={(row) => row.factory}
          pageSize={10}
          emptyTitle="No factory records"
          emptyDescription="Adjust the filters or import delivery data."
          onRowClick={(row) => onFocusFactory(row.factory)}
        />
      </Card>

      <div className="insight-grid">
        <Card className="insight-card">
          <div className="insight-icon">
            <UsersRound size={18} />
          </div>
          <div>
            <span>Distribution breadth</span>
            <strong>
              {factorySummaries.filter((factory) => factory.buyers > 1).length} multi-buyer factories
            </strong>
            <p>
              Factories supplying more than one buyer reduce single-buyer dependency and provide
              allocation flexibility.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-blue">
            <TrendingUp size={18} />
          </div>
          <div>
            <span>Top factory contribution</span>
            <strong>
              {topFactory ? `${topFactory.factory} · ${formatPct(topFactory.contributionPct)}` : '—'}
            </strong>
            <p>
              {topFactory
                ? `${formatQuantity(topFactory.quantityMt)} delivered across ${topFactory.trips} transactions and ${topFactory.buyers} buyers.`
                : 'No factory data in the current selection.'}
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}