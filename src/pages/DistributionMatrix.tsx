import { useMemo } from 'react'
import {
  ArrowRightLeft,
  Boxes,
  Grid3X3,
  Route,
  Upload,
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
import { MiniBarList } from '../components/Charts'
import { DataTable } from '../components/DataTable'
import { buildDistributionMatrix, getDeliveryQuantity } from '../lib/dataEngine'
import {
  buildBuyerIdentityLookup,
  lookupBuyerIdentity,
} from '../lib/buyerIdentity'
import { formatInteger, formatQuantity, formatPct } from '../lib/format'

function heatStyle(value: number, max: number) {
  if (!value) return {}
  const alpha = 0.1 + (value / max) * 0.72
  return {
    backgroundColor: `rgba(23, 132, 97, ${alpha.toFixed(3)})`,
    color: alpha > 0.52 ? '#ffffff' : '#173b2d',
  }
}

export function DistributionMatrix({
  dataset,
  deliveries,
  summary,
  onFocusRoute,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
}: DashboardPageProps) {
  const matrix = useMemo(() => buildDistributionMatrix(deliveries), [deliveries])
  const buyerIdentity = useMemo(
    () => buildBuyerIdentityLookup(dataset.buyers),
    [dataset.buyers],
  )
  const maxCell = Math.max(...matrix.rows.flatMap((row) => row.cells), 1)
  const routes = useMemo(() => {
    const map = new Map<string, { factory: string; buyer: string; quantityMt: number; trips: number }>()
    deliveries.forEach((delivery) => {
      const key = `${delivery.factory}||${delivery.buyer}`
      const current = map.get(key) ?? {
        factory: delivery.factory,
        buyer: delivery.buyer,
        quantityMt: 0,
        trips: 0,
      }
      current.quantityMt += getDeliveryQuantity(delivery)
      current.trips += 1
      map.set(key, current)
    })
    return [...map.values()].sort((a, b) => b.quantityMt - a.quantityMt)
  }, [deliveries])
  const sortedRows = [...matrix.rows].sort((a, b) => b.total - a.total)
  const sortedBuyers = [...matrix.buyers].sort(
    (a, b) =>
      matrix.columnTotals[matrix.buyers.indexOf(b)] - matrix.columnTotals[matrix.buyers.indexOf(a)],
  )
  const sortedColumnTotals = sortedBuyers.map((buyer) => matrix.columnTotals[matrix.buyers.indexOf(buyer)])
  const activeRoutes = routes.length
  const topRoute = routes[0]

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="DISTRIBUTION MATRIX"
        title="Factory vs Buyer Distribution"
        description="An interactive matrix of factory-to-buyer PKS distribution. Quantities are in KG and reflect the global filters."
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
          label="Matrix volume"
          value={formatQuantity(matrix.total)}
          icon={Boxes}
          accent="green"
          sub={`${formatInteger(deliveries.length)} transactions`}
        />
        <KpiCard
          label="Active routes"
          value={formatInteger(activeRoutes)}
          unit="factory–buyer pairs"
          icon={Route}
          accent="blue"
          sub={`${matrix.factories.length} factories × ${matrix.buyers.length} buyers`}
        />
        <KpiCard
          label="Top route"
          value={
            topRoute
              ? `${topRoute.factory} → ${
                  lookupBuyerIdentity(topRoute.buyer, buyerIdentity, dataset.buyers).shortLabel
                }`
              : '—'
          }
          icon={ArrowRightLeft}
          accent="amber"
          sub={topRoute ? `${formatQuantity(topRoute.quantityMt)} · ${formatPct((topRoute.quantityMt / matrix.total) * 100)} share` : 'No routes'}
        />
        <KpiCard
          label="Matrix concentration"
          value={topRoute ? formatPct((topRoute.quantityMt / matrix.total) * 100) : '—'}
          icon={Grid3X3}
          accent="violet"
          sub="Top route share of total volume"
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Factory coverage',
            value: `${matrix.rows.filter((row) => row.total > 0).length} / ${matrix.factories.length}`,
            sub: 'Factories with at least one delivery',
            tone: 'green',
          },
          {
            label: 'Buyer coverage',
            value: `${matrix.columnTotals.filter((total) => total > 0).length} / ${matrix.buyers.length}`,
            sub: 'Buyers with at least one delivery',
            tone: 'blue',
          },
          {
            label: 'Average route size',
            value: activeRoutes ? formatQuantity(matrix.total / activeRoutes) : '—',
            sub: 'Volume per active factory–buyer pair',
          },
          {
            label: 'Matrix total',
            value: formatQuantity(matrix.total),
            sub: summary.totalQuantityMt === matrix.total ? 'Reconciles to delivered volume' : 'Check filter reconciliation',
            tone: summary.totalQuantityMt === matrix.total ? 'green' : 'amber',
          },
        ]}
      />

      <InfoNote>
        <b>Interactive matrix.</b> Click any non-zero cell to filter the entire dashboard to that
        factory–buyer route. Blank cells are true zeros in the current selection. All values are KG.
      </InfoNote>

      <Card className="matrix-card">
        <SectionHeader
          title="Distribution matrix"
          subtitle="Factory rows, buyer columns, and total volume per route."
          actions={
            <div className="matrix-actions">
              <Badge tone="green">{activeRoutes} active routes</Badge>
              <Badge tone="neutral">{formatQuantity(matrix.total)} total</Badge>
            </div>
          }
        />
        <div className="matrix-scroll">
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="matrix-corner">Factory</th>
                {sortedBuyers.map((buyer) => {
                  const identity = lookupBuyerIdentity(
                    buyer,
                    buyerIdentity,
                    dataset.buyers,
                  )
                  return (
                    <th key={buyer} title={identity.fullName} scope="col">
                      {identity.shortLabel}
                    </th>
                  )
                })}
                <th className="matrix-total-head">Total</th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => {
                const cells = sortedBuyers.map(
                  (buyer) => row.cells[matrix.buyers.indexOf(buyer)],
                )
                return (
                  <tr key={row.factory}>
                    <th className="matrix-row-head">{row.factory}</th>
                    {cells.map((value, index) => {
                      const buyer = sortedBuyers[index]
                      return (
                        <td key={buyer}>
                          <button
                            type="button"
                            className={value ? 'matrix-cell matrix-cell-active' : 'matrix-cell'}
                            style={heatStyle(value, maxCell)}
                            onClick={() => onFocusRoute(row.factory, buyer)}
                            disabled={!value}
                            title={
                              value
                                ? `${row.factory} → ${buyer}: ${formatQuantity(value)}. Click to focus.`
                                : `${row.factory} → ${buyer}: no volume`
                            }
                          >
                            {value ? formatQuantity(value) : '—'}
                          </button>
                        </td>
                      )
                    })}
                    <td className="matrix-total">
                      <b>{formatQuantity(row.total)}</b>
                      <span>{formatPct((row.total / matrix.total) * 100)} of total</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <th className="matrix-row-head">Total</th>
                {sortedColumnTotals.map((total, index) => (
                  <td key={sortedBuyers[index]}>
                    <b>{formatQuantity(total)}</b>
                  </td>
                ))}
                <td className="matrix-total">
                  <b>{formatQuantity(matrix.total)}</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <div className="matrix-bottom-grid">
        <Card className="route-ranking-card">
          <SectionHeader
            title="Route ranking"
            subtitle="Active factory–buyer routes ranked by delivered volume."
            actions={<Badge tone="neutral">{routes.length} routes</Badge>}
          />
          <div className="matrix-table-pad">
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
                sortValue: (row) => row.factory,
                render: (row) => <span className="table-strong">{row.factory}</span>,
              },
              {
                key: 'buyer',
                header: 'Buyer',
                sortValue: (row) => row.buyer,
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
                header: 'Volume',
                align: 'right',
                sortValue: (row) => row.quantityMt,
                render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
              },
              {
                key: 'share',
                header: 'Share',
                align: 'right',
                sortValue: (row) => row.quantityMt,
                render: (row) => formatPct((row.quantityMt / matrix.total) * 100),
              },
              {
                key: 'trips',
                header: 'Transactions',
                align: 'right',
                sortValue: (row) => row.trips,
                render: (row) => formatInteger(row.trips),
              },
              {
                key: 'average',
                header: 'Avg / trip',
                align: 'right',
                sortValue: (row) => row.quantityMt / row.trips,
                render: (row) => formatQuantity(row.quantityMt / row.trips),
              },
              {
                key: 'focus',
                header: '',
                align: 'right',
                sortable: false,
                render: (row) => (
                  <Button size="sm" variant="ghost" onClick={() => onFocusRoute(row.factory, row.buyer)}>
                    Focus
                  </Button>
                ),
              },
            ]}
            rows={routes}
            rowKey={(row) => `${row.factory}-${row.buyer}`}
            pageSize={10}
            emptyTitle="No active routes"
            onRowClick={(row) => onFocusRoute(row.factory, row.buyer)}
          />
          </div>
        </Card>
        <Card className="top-routes-card">
          <SectionHeader title="Top routes" subtitle="Share of total matrix volume." />
          <div className="matrix-routes-pad">
            {routes.length ? (
              <MiniBarList
                data={routes.slice(0, 6).map((route) => {
                  const identity = lookupBuyerIdentity(
                    route.buyer,
                    buyerIdentity,
                    dataset.buyers,
                  )
                  return {
                    label: `${route.factory} → ${identity.shortLabel}`,
                    title: `${route.factory} → ${identity.fullName}`,
                    value: route.quantityMt,
                    sub: `${formatPct((route.quantityMt / matrix.total) * 100)} · ${route.trips} trips`,
                  }
                })}
                valueFormatter={(value) => formatQuantity(value)}
              />
            ) : (
              <div className="chart-empty">No route data for this selection.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}