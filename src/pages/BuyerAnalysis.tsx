import { useMemo } from 'react'
import {
  BadgeCheck,
  Building2,
  Gauge,
  Target,
  TrendingUp,
  Truck,
  Upload,
  UsersRound,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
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
import { ExportActions } from '../components/ExportActions'
import { BuyerPerformanceBarChart, MiniBarList } from '../components/Charts'
import { DataTable } from '../components/DataTable'
import { formatDate, formatInteger, formatQuantity, formatPct } from '../lib/format'
import {
  buildBuyerIdentityLookup,
  lookupBuyerIdentity,
} from '../lib/buyerIdentity'

function splitText(split: Array<{ factory: string; quantityMt: number }>) {
  if (!split.length) return '—'
  return split.map((item) => `${item.factory} ${formatQuantity(item.quantityMt)}`).join(' · ')
}

export function BuyerAnalysis({
  dataset,
  summary,
  buyerSummaries,
  onFocusBuyer,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
}: DashboardPageProps) {
  const topBuyer = buyerSummaries[0]
  const averagePerTrip = summary.averagePerTripMt
  const totalBuyers = buyerSummaries.length
  const buyerIdentity = useMemo(
    () => buildBuyerIdentityLookup(dataset.buyers),
    [dataset.buyers],
  )
  const topBuyerIdentity = topBuyer
    ? lookupBuyerIdentity(topBuyer.buyer, buyerIdentity, dataset.buyers)
    : null

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="BUYER ANALYSIS"
        title="Buyer Performance"
        description="Received volume, delivery frequency, factory supply relationships, and buyer contribution for the current selection."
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
          label="Buyer received"
          value={formatQuantity(summary.totalQuantityMt)}
          icon={BadgeCheck}
          accent="green"
          sub={`${formatInteger(summary.totalTrips)} delivery transactions`}
        />
        <KpiCard
          label="Buyers in scope"
          value={formatInteger(totalBuyers)}
          unit="buyers"
          icon={UsersRound}
          accent="blue"
          sub={`${summary.uniqueFactories} factories supplying these buyers`}
        />
        <KpiCard
          label="Top buyer"
          value={topBuyerIdentity?.shortLabel ?? '—'}
          valueSub={topBuyerIdentity?.fullName}
          icon={TrendingUp}
          accent="amber"
          sub={topBuyer ? `${formatQuantity(topBuyer.quantityMt)} · ${formatPct(topBuyer.contributionPct)} contribution` : 'No buyer data'}
        />
        <KpiCard
          label="Average per trip"
          value={formatQuantity(averagePerTrip)}
          icon={Truck}
          accent="violet"
          sub="Across all buyers in scope"
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Buyer concentration',
            value: topBuyer ? formatPct(topBuyer.contributionPct) : '—',
            sub: topBuyer
              ? `${topBuyerIdentity?.shortLabel ?? topBuyer.buyer} share of received volume`
              : 'No data',
            tone: 'green',
          },
          {
            label: 'Average factories / buyer',
            value: totalBuyers
              ? (buyerSummaries.reduce((sum, buyer) => sum + buyer.factories, 0) / totalBuyers).toFixed(1)
              : '—',
            sub: 'Supply breadth per buyer',
            tone: 'blue',
          },
          {
            label: 'Multi-factory buyers',
            value: formatInteger(buyerSummaries.filter((buyer) => buyer.factories > 1).length),
            sub: 'Buyers receiving from more than one factory',
          },
          {
            label: 'Last delivery',
            value: summary.lastDate ? formatDate(summary.lastDate) : '—',
            sub: 'Latest transaction in scope',
          },
        ]}
      />

      <InfoNote tone="warning">
        <b>Buyer-level target not configured.</b> The source dataset contains a single monthly PKS target
        of {formatQuantity(summary.monthlyTargetMt)}. Outstanding buyer quantity and buyer-level actual-versus-target
        cannot be calculated without an approved buyer allocation. No allocation is inferred here.
      </InfoNote>

      <div className="factory-chart-grid">
        <Card className="buyer-share-card">
          <SectionHeader
            title="Buyer performance"
            subtitle="Delivered volume by buyer, ranked high to low."
            actions={<Badge tone="green">{totalBuyers} buyers</Badge>}
          />
          <BuyerPerformanceBarChart
            data={buyerSummaries.map((buyer) => {
              const identity = lookupBuyerIdentity(
                buyer.buyer,
                buyerIdentity,
                dataset.buyers,
              )
              return {
                buyer: buyer.buyer,
                shortLabel: identity.shortLabel,
                fullName: identity.fullName,
                color: identity.color,
                quantityMt: buyer.quantityMt,
                sharePct: buyer.contributionPct,
              }
            })}
          />
        </Card>
        <Card className="analytics-mix-card">
          <SectionHeader
            title="Top buyer factory mix"
            subtitle={
              topBuyer
                ? `${topBuyerIdentity?.shortLabel ?? topBuyer.buyer} supply relationships`
                : 'No buyer selected'
            }
          />
          {topBuyer ? (
            <>
              <div className="factory-mix-head">
                <div className="factory-mix-volume">
                  <span className="factory-mix-label">Received volume</span>
                  <strong className="factory-mix-total">{formatQuantity(topBuyer.quantityMt)}</strong>
                </div>
                <Badge tone="green">{topBuyer.factories} factories</Badge>
              </div>
              <MiniBarList
                data={topBuyer.factorySplit.map((item) => ({
                  label: item.factory,
                  value: item.quantityMt,
                  sub: formatPct((item.quantityMt / topBuyer.quantityMt) * 100),
                }))}
                valueFormatter={(value) => formatQuantity(value)}
                maxValue={topBuyer.quantityMt}
              />
            </>
          ) : (
            <EmptyState title="No buyer data" icon={UsersRound} />
          )}
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Buyer ranking & factory supply"
          subtitle="Click a buyer row or Focus to filter the dashboard to that buyer."
          actions={<Badge tone="neutral">{buyerSummaries.length} buyers</Badge>}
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
              key: 'factorySplit',
              header: 'Factory supply',
              sortValue: (row) => row.factorySplit.length,
              render: (row) => <span className="split-text">{splitText(row.factorySplit)}</span>,
            },
            {
              key: 'focus',
              header: '',
              align: 'right',
              sortable: false,
              render: (row) => (
                <Button size="sm" variant="ghost" onClick={() => onFocusBuyer(row.buyer)}>
                  Focus
                </Button>
              ),
            },
          ]}
          rows={buyerSummaries}
          rowKey={(row) => row.buyer}
          pageSize={10}
          emptyTitle="No buyer records"
          emptyDescription="Adjust the filters or import delivery data."
          onRowClick={(row) => onFocusBuyer(row.buyer)}
        />
      </Card>

      <div className="insight-grid">
        <Card className="insight-card">
          <div className="insight-icon">
            <Building2 size={18} />
          </div>
          <div>
            <span>Factory supply breadth</span>
            <strong>
              {buyerSummaries.filter((buyer) => buyer.factories > 1).length} multi-factory buyers
            </strong>
            <p>
              Buyers receiving from more than one factory have greater supply resilience but require
              tighter quality and weight reconciliation.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-blue">
            <Target size={18} />
          </div>
          <div>
            <span>Target coverage</span>
            <strong>
              {topBuyer
                ? `${topBuyerIdentity?.shortLabel ?? topBuyer.buyer} · ${formatPct(topBuyer.contributionPct)}`
                : '—'}
            </strong>
            <p>
              Buyer targets are not present in the current data model. Add approved buyer allocations
              before measuring outstanding delivery quantity.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-amber">
            <Gauge size={18} />
          </div>
          <div>
            <span>Delivery frequency</span>
            <strong>
              {summary.totalTrips && totalBuyers
                ? `${(summary.totalTrips / totalBuyers).toFixed(1)} trips per buyer`
                : '—'}
            </strong>
            <p>Average number of delivery transactions per buyer in the current scope.</p>
          </div>
        </Card>
      </div>
    </div>
  )
}