import { useMemo } from 'react'
import {
  Boxes,
  Fuel,
  Gauge,
  Route,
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
  StatusBadge,
} from '../components/ui'
import { ExportActions } from '../components/ExportActions'
import { OriginBarChart, TruckBarChart } from '../components/Charts'
import { DataTable } from '../components/DataTable'
import type { Delivery, OverloadingRecord } from '../types'
import { formatDate, formatIdr, formatInteger, formatKgNumber, formatQuantity, formatNumberOnly, formatPct } from '../lib/format'

function matchesFilters(
  date: string,
  factory: string,
  filters: DashboardPageProps['filters'],
) {
  if (filters.from && date < filters.from) return false
  if (filters.to && date > filters.to) return false
  if (filters.year && !date.startsWith(filters.year)) return false
  if (filters.month && !date.startsWith(filters.month)) return false
  if (filters.factory && factory !== filters.factory) return false
  return true
}

export function LogisticsAnalysis({
  dataset,
  deliveries,
  logistics,
  filters,
  onOpenDelivery,
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting,
  onImportClick,
}: DashboardPageProps) {
  const overloads = useMemo(
    () =>
      dataset.overloadingRecords.filter((record) =>
        matchesFilters(record.date, record.factory, filters),
      ),
    [dataset.overloadingRecords, filters],
  )

  const firstDeliveryByTruck = useMemo(() => {
    const map = new Map<string, Delivery>()
    deliveries.forEach((delivery) => {
      if (!map.has(delivery.truckPlate)) map.set(delivery.truckPlate, delivery)
    })
    return map
  }, [deliveries])

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="LOGISTICS ANALYSIS"
        title="Trucking & Logistics"
        description="Trucking trips, transported tonnage, payload distribution, truck utilisation, and transport cost coverage."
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

      <div className="kpi-grid kpi-grid-6">
        <KpiCard
          label="Trucking trips"
          value={formatInteger(logistics.trips)}
          icon={Truck}
          accent="blue"
          sub={`${formatInteger(logistics.uniqueTrucks)} unique truck plates`}
        />
        <KpiCard
          label="Transported tonnage"
          value={formatQuantity(logistics.quantityMt)}
          icon={Boxes}
          accent="green"
          sub="Delivered volume in scope"
        />
        <KpiCard
          label="Average per trip"
          value={formatQuantity(logistics.averageMtPerTrip)}
          icon={Gauge}
          accent="violet"
          sub={`Range ${formatQuantity(logistics.minTripMt)} – ${formatQuantity(logistics.maxTripMt)}`}
        />
        <KpiCard
          label="Trips per truck"
          value={formatNumberOnly(logistics.averageTripsPerTruck, 1)}
          icon={Route}
          accent="amber"
          sub="Average repeat utilisation"
        />
        <KpiCard
          label="Trucking expense"
          value={logistics.truckingCostIdr ? formatIdr(logistics.truckingCostIdr) : 'Not supplied'}
          icon={Wallet}
          accent="green"
          sub={`${formatPct(logistics.truckingCostCoveragePct)} of records have cost`}
        />
        <KpiCard
          label="Cost per KG"
          value={
            logistics.costPerMt == null ? 'Not available' : formatIdr(logistics.costPerMt / 1000)
          }
          icon={Fuel}
          accent="violet"
          sub={
            logistics.costPerMt == null
              ? 'Import trucking cost to calculate'
              : 'Weighted across costed trips'
          }
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Payload range',
            value: `${formatKgNumber(logistics.minTripMt)} – ${formatKgNumber(logistics.maxTripMt)} KG`,
            sub: 'Smallest and largest trip',
            tone: 'blue',
          },
          {
            label: 'Truck coverage',
            value: formatPct(
              deliveries.length
                ? (deliveries.filter((delivery) => delivery.truckPlate !== '—').length / deliveries.length) * 100
                : 0,
            ),
            sub: 'Records with a truck plate',
            tone: 'green',
          },
          {
            label: 'Cost coverage',
            value: formatPct(logistics.truckingCostCoveragePct),
            sub: 'Records with trucking cost',
            tone: logistics.truckingCostCoveragePct >= 90 ? 'green' : 'amber',
          },
          {
            label: 'Top origin',
            value: logistics.byOrigin[0]?.origin ?? '—',
            sub: logistics.byOrigin[0] ? `${formatQuantity(logistics.byOrigin[0].quantityMt)} delivered` : 'No origin data',
          },
        ]}
      />

      {logistics.truckingCostIdr === 0 ? (
        <InfoNote tone="warning">
          <b>Trucking cost is not available.</b> The source snapshot contains trip and tonnage data but no
          transport cost. Import <code>trucking_cost_idr</code> per delivery to calculate cost per KG and
          logistics cost comparisons. No cost is inferred.
        </InfoNote>
      ) : null}

      <div className="logistics-chart-grid">
        <Card>
          <SectionHeader
            title="Delivered volume by origin"
            subtitle="Where PKS volume originates for the current selection."
            actions={<Badge tone="green">{logistics.byOrigin.length} origins</Badge>}
          />
          <OriginBarChart data={logistics.byOrigin} />
        </Card>
        <Card>
          <SectionHeader
            title="Top trucks by tonnage"
            subtitle="Truck plates ranked by delivered volume."
            actions={<Badge tone="blue">{logistics.uniqueTrucks} trucks</Badge>}
          />
          <TruckBarChart data={logistics.byTruck} />
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Truck performance"
          subtitle="Click a truck row to open one of its delivery records."
          actions={<Badge tone="neutral">{logistics.byTruck.length} truck plates</Badge>}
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
              key: 'truck',
              header: 'Truck plate',
              sortValue: (row) => row.quantityMt,
              render: (row) => <span className="table-mono table-strong">{row.truck}</span>,
            },
            {
              key: 'trips',
              header: 'Trips',
              align: 'right',
              sortValue: (row) => row.trips,
              render: (row) => formatInteger(row.trips),
            },
            {
              key: 'quantityMt',
              header: 'Delivered',
              align: 'right',
              sortValue: (row) => row.quantityMt,
              render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
            },
            {
              key: 'averageMt',
              header: 'Average payload',
              align: 'right',
              sortValue: (row) => row.averageMt,
              render: (row) => formatQuantity(row.averageMt),
            },
            {
              key: 'share',
              header: 'Share of tonnage',
              align: 'right',
              sortValue: (row) => row.quantityMt,
              render: (row) => formatPct((row.quantityMt / logistics.quantityMt) * 100),
            },
            {
              key: 'focus',
              header: '',
              align: 'right',
              sortable: false,
              render: (row) => (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const delivery = firstDeliveryByTruck.get(row.truck)
                    if (delivery) onOpenDelivery(delivery)
                  }}
                  disabled={!firstDeliveryByTruck.has(row.truck)}
                >
                  View trip
                </Button>
              ),
            },
          ]}
          rows={logistics.byTruck}
          rowKey={(row) => row.truck}
          pageSize={10}
          emptyTitle="No truck records"
          onRowClick={(row) => {
            const delivery = firstDeliveryByTruck.get(row.truck)
            if (delivery) onOpenDelivery(delivery)
          }}
        />
      </Card>

      <Card>
        <SectionHeader
          title="Overloading exceptions"
          subtitle="Overloading quantities are tracked separately and are not included in delivered volume."
          actions={<Badge tone={overloads.length ? 'amber' : 'neutral'}>{overloads.length} records</Badge>}
        />
        <DataTable<OverloadingRecord>
          columns={[
            {
              key: 'date',
              header: 'Date',
              sortValue: (row) => row.date,
              render: (row) => formatDate(row.date),
            },
            {
              key: 'factory',
              header: 'Factory',
              sortValue: (row) => row.factory,
              render: (row) => row.factory,
            },
            {
              key: 'referenceNo',
              header: 'Delivery reference',
              sortValue: (row) => row.referenceNo,
              render: (row) => <span className="table-ref">{row.referenceNo}</span>,
            },
            {
              key: 'quantityMt',
              header: 'Overload quantity',
              align: 'right',
              sortValue: (row) => row.quantityMt,
              render: (row) => <b>{formatQuantity(row.quantityMt)}</b>,
            },
            {
              key: 'paymentStatus',
              header: 'Payment status',
              sortValue: (row) => row.paymentStatus,
              render: (row) => <StatusBadge status={row.paymentStatus} />,
            },
            {
              key: 'delivery',
              header: '',
              align: 'right',
              sortable: false,
              render: (row) => {
                const delivery = deliveries.find(
                  (item) => item.referenceNo === row.referenceNo || item.id === row.deliveryId,
                )
                return (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => delivery && onOpenDelivery(delivery)}
                    disabled={!delivery}
                  >
                    View
                  </Button>
                )
              },
            },
          ]}
          rows={overloads}
          rowKey={(row) => row.id}
          pageSize={10}
          emptyTitle="No overloading records"
          emptyDescription="No overloading exceptions in the current selection."
        />
      </Card>

      <div className="insight-grid">
        <Card className="insight-card">
          <div className="insight-icon">
            <Gauge size={18} />
          </div>
          <div>
            <span>Payload consistency</span>
            <strong>{formatQuantity(logistics.averageMtPerTrip)} average</strong>
            <p>
              Largest trip is {formatQuantity(logistics.maxTripMt)} and smallest is{' '}
              {formatQuantity(logistics.minTripMt)}. Variance may reflect truck capacity, factory load-out, or
              weight-bridge differences.
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-blue">
            <Wallet size={18} />
          </div>
          <div>
            <span>Transport cost readiness</span>
            <strong>{formatPct(logistics.truckingCostCoveragePct)} coverage</strong>
            <p>
              {logistics.costPerMt == null
                ? 'Cost per KG cannot be calculated until trucking cost is imported against delivery records.'
                : `Weighted trucking cost is ${formatIdr(logistics.costPerMt / 1000)} per KG across costed trips.`}
            </p>
          </div>
        </Card>
        <Card className="insight-card">
          <div className="insight-icon insight-amber">
            <Truck size={18} />
          </div>
          <div>
            <span>Truck utilisation</span>
            <strong>{formatNumberOnly(logistics.averageTripsPerTruck, 1)} trips per truck</strong>
            <p>
              {logistics.uniqueTrucks} unique truck plates delivered {formatQuantity(logistics.quantityMt)} in{' '}
              {formatInteger(logistics.trips)} trips.
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}