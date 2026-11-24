import { useMemo } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarCheck,
  Factory,
  PackageCheck,
  ShieldCheck,
  Target,
  Truck,
  UsersRound,
} from 'lucide-react'
import type { DashboardPageProps } from './pageProps'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  PageHeader,
  ProgressBar,
  SectionHeader,
  StatStrip,
  StatusBadge,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import {
  BuyerShareChart,
  DailyDeliveryChart,
  FactoryBarChart,
  MonthlyDeliveryProgress,
  WeeklyDeliveryChart,
} from '../components/Charts'
import { DataTable } from '../components/DataTable'
import { WarehouseVisualization } from '../components/WarehouseVisualization'
import type { Delivery } from '../types'
import { buildDailySummary, buildWeeklyPeriods } from '../lib/dataEngine'
import { getDeliveryCode } from '../lib/referenceCode'
import {
  buildBuyerIdentityLookup,
  lookupBuyerIdentity,
} from '../lib/buyerIdentity'
import {
  formatDate,
  formatInteger,
  formatKgNumber,
  formatQuantity,
  formatPct,
} from '../lib/format'

export function ExecutiveOverview({
  dataset,
  deliveries,
  summary,
  quality,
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
}: DashboardPageProps) {
  const daily = buildDailySummary(deliveries)
  const weekly = buildWeeklyPeriods(deliveries, dataset.settings.monthlyTargetMt)
  const recent = [...deliveries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const topFactories = factorySummaries.slice(0, 5)
  const topBuyers = buyerSummaries.slice(0, 5)
  const buyerIdentity = useMemo(
    () => buildBuyerIdentityLookup(dataset.buyers),
    [dataset.buyers],
  )
  const topBuyerIdentity = summary.topBuyer
    ? lookupBuyerIdentity(summary.topBuyer[0], buyerIdentity, dataset.buyers)
    : null

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="EXECUTIVE OVERVIEW"
        title="PKS Delivery Intelligence"
        description="A management view of palm kernel shell delivery performance, target attainment, factory contribution, and buyer demand."
        actions={
          <div className="header-actions">
            <Badge tone={quality.qualityScore >= 90 ? 'green' : quality.qualityScore >= 75 ? 'amber' : 'red'}>
              <ShieldCheck size={13} />
              {quality.qualityScore.toFixed(1)} quality
            </Badge>
            <ExportActions
              onExportCsv={onExportCsv}
              onExportExcel={onExportExcel}
              onPrint={onPrint}
              isExporting={isExporting}
            />
          </div>
        }
      />

      <section className="hero-panel">
        <div className="hero-grid" />
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="hero-live-dot" />
            OPERATIONAL SNAPSHOT · {formatDate(summary.firstDate)} – {formatDate(summary.lastDate)}
          </div>
          <div className="hero-amount">
            {formatKgNumber(summary.totalQuantityMt)}
            <span>KG</span>
          </div>
          <p className="hero-description">
            PKS delivered across {formatInteger(summary.totalTrips)} transactions from{' '}
            {formatInteger(summary.uniqueFactories)} factories to {formatInteger(summary.uniqueBuyers)}{' '}
            buyers.
          </p>
          <div className="hero-progress">
            <div className="hero-progress-head">
              <span>Monthly target achievement</span>
              <b>{formatPct(summary.targetAchievementPct)}</b>
            </div>
            <ProgressBar
              value={summary.targetAchievementPct}
              tone={summary.targetAchievementPct >= 100 ? 'green' : 'green'}
              label={`${formatQuantity(summary.totalQuantityMt)} of ${formatQuantity(summary.monthlyTargetMt)}`}
            />
            <div className="hero-progress-foot">
              <span>{formatQuantity(summary.targetRemainingMt)} remaining</span>
              <span>{formatInteger(dataset.settings.monthlyTargetMt * 1000)} KG monthly target</span>
            </div>
          </div>
          <div className="hero-chips">
            <span>
              <PackageCheck size={13} />
              <b>{formatQuantity(summary.totalQuantityMt)}</b> delivered
            </span>
            <span>
              <Truck size={13} />
              <b>{formatInteger(summary.totalTrips)}</b> trips
            </span>
            <span>
              <Target size={13} />
              <b>{formatPct(summary.targetAchievementPct)}</b> of target
            </span>
          </div>
        </div>
        <div className="hero-side-card">
          <span>Latest transaction</span>
          <strong>{summary.latestDelivery ? getDeliveryCode(summary.latestDelivery) : '—'}</strong>
          <small>
            {summary.latestDelivery
              ? `${summary.latestDelivery.factory} → ${summary.latestDelivery.buyer}`
              : 'No transactions in scope'}
          </small>
          <div className="hero-side-meta">
            <div>
              <span>Date</span>
              <b>{summary.latestDelivery ? formatDate(summary.latestDelivery.date) : '—'}</b>
            </div>
            <div>
              <span>Quantity</span>
              <b>{summary.latestDelivery ? formatQuantity(summary.latestDelivery.quantityMt) : '—'}</b>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onImportClick}>
            Import data
          </Button>
        </div>
      </section>

      <WarehouseVisualization
        totalQuantityMt={summary.totalQuantityMt}
        monthlyTargetMt={summary.monthlyTargetMt}
        targetAchievementPct={summary.targetAchievementPct}
        targetRemainingMt={summary.targetRemainingMt}
      />

      <div className="kpi-grid">
        <KpiCard
          label="Delivered volume"
          value={formatKgNumber(summary.totalQuantityMt)}
          unit="KG"
          icon={Boxes}
          accent="green"
          sub={`${formatInteger(summary.totalTrips)} delivery transactions`}
        />
        <KpiCard
          label="Active factories"
          value={formatInteger(summary.uniqueFactories)}
          unit="factories"
          icon={Factory}
          accent="blue"
          sub={`Top: ${summary.topFactory?.[0] ?? '—'} · ${formatQuantity(summary.topFactory?.[1] ?? 0)}`}
        />
        <KpiCard
          label="Active buyers"
          value={formatInteger(summary.uniqueBuyers)}
          unit="buyers"
          icon={UsersRound}
          accent="amber"
          sub={`Top: ${topBuyerIdentity?.shortLabel ?? '—'} · ${formatQuantity(summary.topBuyer?.[1] ?? 0)}`}
        />
        <KpiCard
          label="Average per trip"
          value={formatKgNumber(summary.averagePerTripMt)}
          unit="KG"
          icon={Truck}
          accent="violet"
          sub={`${formatKgNumber(summary.averagePerActiveDayMt)} KG per active day`}
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Target achievement',
            value: formatPct(summary.targetAchievementPct),
            sub: `${formatQuantity(summary.targetRemainingMt)} to target`,
            tone: 'green',
          },
          {
            label: 'Month-over-month',
            value:
              summary.momGrowthPct == null ? 'No prior month' : `${summary.momGrowthPct >= 0 ? '+' : ''}${summary.momGrowthPct.toFixed(1)}%`,
            sub:
              summary.momGrowthPct == null
                ? 'Import another month to compare'
                : summary.momGrowthPct >= 0
                  ? 'Latest month vs previous month'
                  : 'Latest month below previous month',
            tone: summary.momGrowthPct != null && summary.momGrowthPct < 0 ? 'amber' : 'green',
          },
          {
            label: 'Active days',
            value: formatInteger(summary.uniqueDates),
            sub: `${summary.periodDays} calendar days in scope`,
            tone: 'blue',
          },
          {
            label: 'Data quality',
            value: `${quality.qualityScore.toFixed(1)} / 100`,
            sub: quality.exactDuplicates
              ? `${quality.exactDuplicates} exact duplicate${quality.exactDuplicates === 1 ? '' : 's'} flagged`
              : 'No exact duplicates detected',
            tone: quality.qualityScore >= 90 ? 'green' : 'amber',
          },
        ]}
      />

      <div className="dashboard-chart-grid dashboard-chart-grid-top">
        <Card>
          <SectionHeader
            title="Daily delivery performance"
            subtitle="Delivered PKS volume per transaction date for the current selection."
            actions={
              <Badge tone="neutral">
                {daily.length} active day{daily.length === 1 ? '' : 's'}
              </Badge>
            }
          />
          <div className="daily-performance-body">
            <MonthlyDeliveryProgress
              deliveredMt={summary.totalQuantityMt}
              targetMt={summary.monthlyTargetMt}
              remainingMt={summary.targetRemainingMt}
              achievementPct={summary.targetAchievementPct}
            />
            <DailyDeliveryChart data={daily} />
          </div>
        </Card>
        <Card className="buyer-share-card">
          <SectionHeader
            title="Buyer share"
            subtitle="Delivered volume by buyer for the current selection."
          />
          <BuyerShareChart
            data={topBuyers.map((buyer) => {
              const identity = lookupBuyerIdentity(
                buyer.buyer,
                buyerIdentity,
                dataset.buyers,
              )
              return {
                buyer: buyer.buyer,
                buyerLabel: identity.shortLabel,
                fullName: identity.fullName,
                color: identity.color,
                quantityMt: buyer.quantityMt,
              }
            })}
          />
        </Card>
      </div>

      <div className="dashboard-chart-grid dashboard-chart-grid-2">
        <Card>
          <SectionHeader
            title="Weekly delivery performance"
            subtitle="Delivery volume by fixed weekly period (Week 1–4) against the weekly target."
            actions={<Badge tone="amber">Target {formatQuantity(dataset.settings.monthlyTargetMt / 4)} / week</Badge>}
          />
          <WeeklyDeliveryChart data={weekly} targetMt={dataset.settings.monthlyTargetMt / 4} />
        </Card>
        <Card>
          <SectionHeader
            title="Factory contribution"
            subtitle="Top factories by delivered volume."
            actions={
              <Button size="sm" variant="ghost" onClick={() => onFocusFactory(topFactories[0]?.factory ?? '')}>
                Focus top factory
              </Button>
            }
          />
          <FactoryBarChart data={topFactories.map((factory) => ({ factory: factory.factory, quantityMt: factory.quantityMt }))} />
        </Card>
      </div>

      <div className="dashboard-bottom-grid">
        <Card className="recent-card">
          <SectionHeader
            title="Recent delivery transactions"
            subtitle="Click any row to inspect the full delivery record and quantity reconciliation."
            actions={<Badge tone="neutral">{recent.length} latest</Badge>}
          />
          <DataTable<Delivery>
            columns={[
              {
                key: 'date',
                header: 'Date',
                sortValue: (row) => row.date,
                render: (row) => <span className="table-date">{formatDate(row.date)}</span>,
              },
              {
                key: 'referenceNo',
                header: 'Reference',
                sortValue: (row) => getDeliveryCode(row),
                render: (row) => <span className="table-ref">{getDeliveryCode(row)}</span>,
              },
              {
                key: 'factory',
                header: 'Factory',
                sortValue: (row) => row.factory,
                render: (row) => row.factory,
              },
              {
                key: 'buyer',
                header: 'Buyer',
                sortValue: (row) => row.buyer,
                render: (row) => row.buyer,
              },
              {
                key: 'quantityMt',
                header: 'Quantity',
                align: 'right',
                sortValue: (row) => row.quantityMt,
                render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
              },
              {
                key: 'status',
                header: 'Status',
                sortValue: (row) => row.status,
                render: (row) => <StatusBadge status={row.status} />,
              },
            ]}
            rows={recent}
            rowKey={(row) => row.id}
            pageSize={8}
            onRowClick={onOpenDelivery}
            dense
          />
        </Card>

        <div className="dashboard-side-stack">
          <Card>
            <SectionHeader title="Top factories" subtitle="Ranked by delivered volume." />
            {topFactories.length ? (
              <div className="rank-list">
                {topFactories.map((factory, index) => (
                  <button
                    type="button"
                    className="rank-row"
                    key={factory.factory}
                    onClick={() => onFocusFactory(factory.factory)}
                  >
                    <span className={index === 0 ? 'rank rank-gold' : 'rank'}>{index + 1}</span>
                    <div>
                      <strong>{factory.factory}</strong>
                      <span>
                        {formatQuantity(factory.quantityMt)} · {formatInteger(factory.trips)} trips
                      </span>
                    </div>
                    <b>{formatPct(factory.contributionPct)}</b>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="No factory data" icon={Factory} />
            )}
          </Card>
          <Card>
            <SectionHeader title="Top buyers" subtitle="Ranked by received volume." />
            {topBuyers.length ? (
              <div className="rank-list">
                {topBuyers.map((buyer, index) => {
                  const identity = lookupBuyerIdentity(
                    buyer.buyer,
                    buyerIdentity,
                    dataset.buyers,
                  )
                  return (
                    <button
                      type="button"
                      className="rank-row"
                      key={buyer.buyer}
                      onClick={() => onFocusBuyer(buyer.buyer)}
                    >
                      <span className={index === 0 ? 'rank rank-gold' : 'rank'}>{index + 1}</span>
                      <div>
                        <strong title={identity.fullName}>
                          <span
                            className="rank-buyer-dot"
                            style={{ background: identity.color }}
                            aria-hidden="true"
                          />
                          {identity.shortLabel}
                        </strong>
                        <span>
                          {formatQuantity(buyer.quantityMt)} · {formatInteger(buyer.trips)} trips
                        </span>
                      </div>
                      <b>{formatPct(buyer.contributionPct)}</b>
                    </button>
                  )
                })}
              </div>
            ) : (
              <EmptyState title="No buyer data" icon={UsersRound} />
            )}
          </Card>
        </div>
      </div>

      <div className="insight-grid">
        <Card className="insight-card">
          <div className="insight-icon">
            <CalendarCheck size={18} />
          </div>
          <div>
            <span>Delivery cadence</span>
            <strong>
              {formatKgNumber(summary.averagePerActiveDayMt)} KG per active day
            </strong>
            <p>
              {summary.uniqueDates} active delivery days across {summary.periodDays} calendar days in the
              current scope.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-amber">
            {summary.momGrowthPct == null || summary.momGrowthPct >= 0 ? (
              <ArrowUpRight size={18} />
            ) : (
              <ArrowDownRight size={18} />
            )}
          </div>
          <div>
            <span>Month-over-month</span>
            <strong>
              {summary.momGrowthPct == null
                ? 'Not enough months'
                : `${summary.momGrowthPct >= 0 ? '+' : ''}${summary.momGrowthPct.toFixed(1)}%`}
            </strong>
            <p>
              {summary.momGrowthPct == null
                ? 'Import at least two months of delivery records to unlock month-over-month comparison.'
                : `Latest month ${summary.latestMonth?.[0] ?? ''} versus ${summary.previousMonth?.[0] ?? ''}.`}
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-blue">
            <ShieldCheck size={18} />
          </div>
          <div>
            <span>Data quality</span>
            <strong>{quality.qualityScore.toFixed(1)} / 100</strong>
            <p>
              {quality.exactDuplicates === 0 && quality.reconciliationIssues === 0
                ? 'No exact duplicates or quantity-basis mismatches detected in the current scope.'
                : `${quality.exactDuplicates} exact duplicates and ${quality.reconciliationIssues} quantity-basis mismatches flagged for review.`}
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}