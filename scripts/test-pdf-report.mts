import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildPdfDocument } from '../src/lib/pdfReport.ts'
import type { Dataset, Delivery, DashboardFilters } from '../src/types.ts'
import { EMPTY_FILTERS } from '../src/lib/dataEngine.ts'

const snap = JSON.parse(
  readFileSync(new URL('../src/data/reference-snapshot.json', import.meta.url), 'utf8'),
) as Dataset

let passed = 0
const check = (label: string, fn: () => void | Promise<void>) => {
  return Promise.resolve(fn()).then(() => {
    passed += 1
    console.log('  ok -', label)
  })
}

function makeDelivery(seq: number, date: string): Delivery {
  const factory = snap.factories[seq % snap.factories.length]
  const buyer = snap.buyers[seq % snap.buyers.length]
  const origin = snap.originRegions[seq % snap.originRegions.length]
  const month = date.slice(0, 7)
  const qtyMt = 4 + (seq % 9)
  return {
    id: `del-${seq}`,
    referenceNo: `REF-${seq}`,
    deliveryCode: `BBM-PKS-${date.replace(/-/g, '')}-${String(seq).padStart(3, '0')}`,
    sequenceNumber: seq,
    commodityCode: 'PKS',
    date,
    year: Number(date.slice(0, 4)),
    month,
    week: 45,
    weekOfMonth: 1,
    factoryId: factory.id,
    factory: factory.code || factory.name,
    buyerId: buyer.id,
    buyer: buyer.name,
    supplierId: factory.id,
    supplier: factory.code || factory.name,
    originId: origin.id,
    originCode: origin.code,
    origin: origin.name,
    destination: 'Harbor / Jetty (Container)',
    truckPlate: `KT ${1000 + seq} AB`,
    quantityMt: qtyMt,
    quantityKg: Math.round(qtyMt * 1000),
    orderedQtyMt: qtyMt,
    dispatchedQtyMt: qtyMt,
    receivedQtyMt: qtyMt,
    acceptedQtyMt: qtyMt,
    status: 'completed',
    purchasePriceIdrPerMt: 700000,
    salesPriceIdrPerMt: 950000,
    truckingCostIdr: 2000000,
    operationalCostIdr: 500000,
    notes: null,
    source: 'manual',
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: null,
  }
}

function buildDeliveries(count: number): Delivery[] {
  const out: Delivery[] = []
  const start = new Date('2026-11-01T00:00:00Z')
  for (let i = 0; i < count; i += 1) {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + (i % 55))
    const iso = d.toISOString().slice(0, 10)
    out.push(makeDelivery(i + 1, iso))
  }
  return out
}

const bytes = (doc: import('jspdf').jsPDF) => {
  const ab = doc.output('arraybuffer')
  return Buffer.from(ab).byteLength
}

async function main() {
  const dataset: Dataset = {
    ...snap,
    deliveries: buildDeliveries(60),
    factoryTransactions: [],
    overloadingRecords: [],
    overloadingSettlements: [],
  }
  const filters: DashboardFilters = { ...EMPTY_FILTERS }

  console.log('== PDF report verification ==')

  await check('daily report scope = single date, non-empty PDF', async () => {
    const res = await buildPdfDocument(dataset, dataset.deliveries, filters, {
      type: 'daily',
      date: '2026-11-10',
    })
    assert.ok(res.scope.deliveries.length > 0, 'daily scope has records')
    assert.ok(res.scope.deliveries.every((d) => d.date === '2026-11-10'), 'only selected date included')
    assert.match(res.filename, /^BBM_PKS_Daily_Report_2026-11-10\.pdf$/)
    assert.ok(bytes(res.doc) > 2000, 'PDF has content')
  })

  await check('monthly report scope = single month, filename correct', async () => {
    const res = await buildPdfDocument(dataset, dataset.deliveries, filters, {
      type: 'monthly',
      month: '2026-11',
    })
    assert.ok(res.scope.deliveries.length > 0, 'monthly scope has records')
    assert.ok(res.scope.deliveries.every((d) => d.month === '2026-11'), 'only selected month included')
    assert.match(res.filename, /^BBM_PKS_Monthly_Report_2026-11\.pdf$/)
    assert.ok(bytes(res.doc) > 2000, 'PDF has content')
  })

  await check('full dashboard respects base deliveries + filename', async () => {
    const res = await buildPdfDocument(dataset, dataset.deliveries, filters, { type: 'full' })
    assert.equal(res.scope.deliveries.length, dataset.deliveries.length, 'full uses all base deliveries')
    assert.match(res.filename, /^BBM_PKS_Full_Dashboard_\d{4}-\d{2}-\d{2}\.pdf$/)
    assert.ok(bytes(res.doc) > 3000, 'PDF has content')
  })

  await check('full dashboard respects active filters', async () => {
    const onlyFactory = dataset.deliveries[0].factoryId
    const filtered = dataset.deliveries.filter((d) => d.factoryId === onlyFactory)
    const res = await buildPdfDocument(dataset, filtered, filters, { type: 'full' })
    assert.equal(res.scope.deliveries.length, filtered.length)
    assert.ok(res.scope.deliveries.every((d) => d.factoryId === onlyFactory))
  })

  await check('empty data produces a valid 1-page PDF without throwing', async () => {
    const res = await buildPdfDocument({ ...dataset, deliveries: [] }, [], filters, { type: 'daily', date: '2026-11-10' })
    assert.ok(res.pages >= 1)
    assert.equal(res.scope.deliveries.length, 0)
    assert.ok(bytes(res.doc) > 1000, 'empty report still renders')
  })

  await check('large dataset spans multiple pages', async () => {
    const big: Dataset = { ...dataset, deliveries: buildDeliveries(400) }
    const res = await buildPdfDocument(big, big.deliveries, filters, { type: 'full' })
    assert.ok(res.pages > 1, `expected multi-page, got ${res.pages}`)
    assert.ok(bytes(res.doc) > 5000)
  })

  await check('custom title is accepted', async () => {
    const res = await buildPdfDocument(dataset, dataset.deliveries, filters, {
      type: 'monthly',
      month: '2026-11',
      title: 'Weekly Review',
    })
    assert.ok(bytes(res.doc) > 2000)
  })

  console.log(`\nAll ${passed} PDF checks passed.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})