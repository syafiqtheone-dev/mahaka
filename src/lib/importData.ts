import type { Dataset, Delivery, DeliveryStatus, ImportIssue, ImportResult } from '../types'
import { isoWeek, weekOfMonth } from './format'

type RawRow = Record<string, unknown>

const aliases: Record<string, string[]> = {
  date: ['date', 'delivery_date', 'tanggal', 'tgl'],
  factory: ['factory', 'factory_name', 'pabrik', 'source'],
  buyer: ['buyer', 'buyer_name', 'pembeli', 'customer'],
  supplier: ['supplier', 'supplier_name', 'pemasok'],
  origin: ['origin', 'origin_name', 'origin_region', 'asal', 'from_location'],
  destination: ['destination', 'to_location', 'tujuan', 'buyer_location'],
  truckPlate: ['truck_plate', 'plate', 'vehicle', 'truck', 'no_polisi'],
  quantityMt: ['quantity_mt', 'qty_mt', 'quantity(ton)', 'volume_mt', 'ton'],
  quantityKg: ['quantity_kg', 'qty_kg', 'quantity(kg)', 'kg'],
  referenceNo: ['reference_no', 'reference', 'ref', 'no_referensi', 'reference_number'],
  status: ['status', 'delivery_status', 'status_pengiriman'],
  purchasePrice: [
    'purchase_price_idr_per_mt',
    'purchase_price',
    'harga_beli',
  ],
  purchasePricePerKg: ['purchase_price_idr_per_kg', 'purchase_price_per_kg', 'harga_beli_per_kg'],
  salesPrice: ['sales_price_idr_per_mt', 'sales_price', 'selling_price', 'harga_jual'],
  truckingCost: ['trucking_cost_idr', 'trucking_cost', 'biaya_trucking', 'freight_cost'],
  operationalCost: [
    'operational_cost_idr',
    'operational_cost',
    'opex',
    'biaya_operasional',
  ],
  orderedQtyMt: ['ordered_qty_mt', 'ordered_quantity_mt', 'qty_order'],
  dispatchedQtyMt: ['dispatched_qty_mt', 'dispatched_quantity_mt', 'qty_dispatched'],
  receivedQtyMt: ['received_qty_mt', 'received_quantity_mt', 'qty_received'],
  acceptedQtyMt: ['accepted_qty_mt', 'accepted_quantity_mt', 'qty_accepted'],
  notes: ['notes', 'note', 'description', 'keterangan'],
}

function normalizeHeader(header: string) {
  return header.trim().toLowerCase().replace(/[()]/g, '').replace(/\s+/g, '_')
}

function mapRow(raw: RawRow) {
  const normalized = new Map<string, unknown>()
  Object.entries(raw).forEach(([key, value]) => {
    normalized.set(normalizeHeader(key), value)
  })
  const mapped: Record<string, unknown> = {}
  Object.entries(aliases).forEach(([field, names]) => {
    for (const name of names) {
      const normalizedName = normalizeHeader(name)
      if (normalized.has(normalizedName)) {
        const value = normalized.get(normalizedName)
        if (value !== undefined && value !== null && String(value).trim() !== '') {
          mapped[field] = value
          break
        }
      }
    }
  })
  return mapped
}

function parseNumber(value: unknown) {
  if (value == null || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  let text = String(value).trim().replace(/[Rp\s]/gi, '')
  if (!text) return null
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      text = text.replace(/\./g, '').replace(',', '.')
    } else {
      text = text.replace(/,/g, '')
    }
  } else if (lastComma >= 0) {
    const decimals = text.length - lastComma - 1
    if (decimals === 3 && (text.match(/,/g) ?? []).length > 1) {
      text = text.replace(/,/g, '')
    } else {
      text = text.replace(',', '.')
    }
  } else if (lastDot >= 0) {
    const decimals = text.length - lastDot - 1
    if (decimals === 3 && (text.match(/\./g) ?? []).length > 1) {
      text = text.replace(/\./g, '')
    }
  }
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

function parseDate(value: unknown) {
  if (value == null || value === '') return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (match) {
    const day = match[1].padStart(2, '0')
    const month = match[2].padStart(2, '0')
    return `${match[3]}-${month}-${day}`
  }
  const parsed = new Date(text)
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  return ''
}

function parseStatus(value: unknown): DeliveryStatus {
  const status = String(value ?? 'delivered').trim().toLowerCase()
  if (['cancelled', 'canceled', 'batal', 'void'].includes(status)) return 'cancelled'
  if (['pending', 'planned', 'proses', 'on_process', 'in_transit'].includes(status)) {
    return 'pending'
  }
  return 'delivered'
}

function parseQuantity(value: unknown) {
  return parseNumber(value)
}

function createId(prefix: string, index: number) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${index}`
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

async function readRows(file: File) {
  const extension = file.name.split('.').at(-1)?.toLowerCase()
  if (extension === 'csv') {
    const Papa = (await import('papaparse')).default
    const text = await file.text()
    const parsed = Papa.parse<RawRow>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim(),
    })
    return { rows: parsed.data, issues: [] as ImportIssue[] }
  }
  if (extension === 'xlsx' || extension === 'xls') {
    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await file.arrayBuffer())
    const sheet = workbook.worksheets[0]
    if (!sheet) {
      return {
        rows: [] as RawRow[],
        issues: [
          {
            row: 0,
            field: 'file',
            message: 'The workbook does not contain a worksheet.',
            severity: 'error' as const,
          },
        ],
      }
    }
    const headerValues = sheet.getRow(1).values as unknown[]
    const headers = headerValues.map((value) => String(value ?? '').trim())
    const rows: RawRow[] = []
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return
      const raw: RawRow = {}
      headers.forEach((header, index) => {
        if (!header) return
        const cell = row.getCell(index + 1)
        raw[header] = cell.value as unknown
      })
      if (Object.values(raw).some((value) => value !== undefined && value !== null && value !== '')) {
        rows.push(raw)
      }
    })
    return { rows, issues: [] as ImportIssue[] }
  }
  return {
    rows: [] as RawRow[],
    issues: [
      {
        row: 0,
        field: 'file',
        message: 'Unsupported file type. Upload a CSV or XLSX file.',
        severity: 'error' as const,
      },
    ],
  }
}

export async function importDeliveriesFromFile(
  dataset: Dataset,
  file: File,
  mode: 'append' | 'replace',
): Promise<{ dataset: Dataset; result: ImportResult }> {
  const { rows, issues: fileIssues } = await readRows(file)
  const issues: ImportIssue[] = [...fileIssues]
  const imported: Delivery[] = []
  const factories = [...dataset.factories]
  const buyers = [...dataset.buyers]
  const originRegions = [...dataset.originRegions]

  rows.forEach((raw, index) => {
    const rowNumber = index + 2
    const mapped = mapRow(raw)
    const date = parseDate(mapped.date)
    const factoryName = String(mapped.factory ?? '').trim()
    const buyerName = String(mapped.buyer ?? '').trim()
    const quantityMt = parseQuantity(mapped.quantityMt)
    const quantityKg = parseQuantity(mapped.quantityKg)
    let quantity = quantityMt
    if (quantity == null && quantityKg != null) quantity = quantityKg / 1000
    if (!date) {
      issues.push({
        row: rowNumber,
        field: 'date',
        message: 'Date is missing or invalid. Use YYYY-MM-DD.',
        severity: 'error',
      })
      return
    }
    if (!factoryName) {
      issues.push({
        row: rowNumber,
        field: 'factory',
        message: 'Factory is required.',
        severity: 'error',
      })
      return
    }
    if (!buyerName) {
      issues.push({
        row: rowNumber,
        field: 'buyer',
        message: 'Buyer is required.',
        severity: 'error',
      })
      return
    }
    if (quantity == null || quantity <= 0) {
      issues.push({
        row: rowNumber,
        field: 'quantity',
        message: 'Quantity must be a positive number in KG (or provide quantity_mt).',
        severity: 'error',
      })
      return
    }

    let factory = factories.find((item) => item.name.toLowerCase() === factoryName.toLowerCase())
    if (!factory) {
      factory = {
        id: createId('factory', rowNumber),
        name: factoryName,
        code: factoryName.slice(0, 8).toUpperCase(),
        status: 'active',
        province: '',
      }
      factories.push(factory)
      issues.push({
        row: rowNumber,
        field: 'factory',
        message: `Factory "${factoryName}" was added to master data.`,
        severity: 'warning',
      })
    }
    let buyer = buyers.find((item) => item.name.toLowerCase() === buyerName.toLowerCase())
    if (!buyer) {
      buyer = {
        id: createId('buyer', rowNumber),
        name: buyerName,
        code: buyerName.slice(0, 8).toUpperCase(),
        companyName: buyerName,
        location: '',
        status: 'active',
      }
      buyers.push(buyer)
      issues.push({
        row: rowNumber,
        field: 'buyer',
        message: `Buyer "${buyerName}" was added to master data.`,
        severity: 'warning',
      })
    }

    const originValue = String(mapped.origin ?? '').trim()
    const originCode = originValue || '—'
    let origin = originRegions.find(
      (item) =>
        item.name.toLowerCase() === originValue.toLowerCase() ||
        item.code.toLowerCase() === originValue.toLowerCase(),
    )
    if (!origin && originValue) {
      origin = {
        id: createId('origin', rowNumber),
        code: originValue.slice(0, 4).toUpperCase(),
        name: originValue.toUpperCase(),
        province: '',
      }
      originRegions.push(origin)
    }
    const destination =
      String(mapped.destination ?? '').trim() || 'Harbor / Jetty (Container)'
    const truckPlate = String(mapped.truckPlate ?? '').trim() || '—'
    const status = parseStatus(mapped.status)
    const supplier = String(mapped.supplier ?? '').trim() || factoryName
    const ordered = parseQuantity(mapped.orderedQtyMt)
    const dispatched = parseQuantity(mapped.dispatchedQtyMt)
    const received = parseQuantity(mapped.receivedQtyMt)
    const accepted = parseQuantity(mapped.acceptedQtyMt)
    const purchasePrice =
      parseNumber(mapped.purchasePricePerKg) != null
        ? (parseNumber(mapped.purchasePricePerKg) as number) * 1000
        : parseNumber(mapped.purchasePrice)
    const salesPrice = parseNumber(mapped.salesPrice)
    const truckingCost = parseNumber(mapped.truckingCost)
    const operationalCost = parseNumber(mapped.operationalCost)
    const referenceNo =
      String(mapped.referenceNo ?? '').trim() ||
      `IMP-${date.replace(/-/g, '')}-${String(rowNumber).padStart(4, '0')}`
    const delivery: Delivery = {
      id: createId('delivery', rowNumber),
      referenceNo,
      deliveryCode: null,
      sequenceNumber: null,
      commodityCode: 'PKS',
      date,
      year: Number(date.slice(0, 4)),
      month: date.slice(0, 7),
      week: isoWeek(date),
      weekOfMonth: weekOfMonth(date),
      factoryId: factory.id,
      factory: factory.name,
      buyerId: buyer.id,
      buyer: buyer.name,
      supplierId: `supplier-${slug(supplier)}`,
      supplier,
      originId: origin?.id ?? '',
      originCode,
      origin: origin?.name ?? originValue ?? '—',
      destination,
      truckPlate,
      vehicleCode: truckPlate,
      quantityMt: quantity,
      quantityKg: quantity * 1000,
      orderedQtyMt: ordered,
      dispatchedQtyMt: dispatched,
      receivedQtyMt: received,
      acceptedQtyMt: accepted,
      status,
      purchasePriceIdrPerMt: purchasePrice,
      salesPriceIdrPerMt: salesPrice,
      truckingCostIdr: truckingCost,
      operationalCostIdr: operationalCost,
      notes: mapped.notes ? String(mapped.notes) : null,
      source: 'import',
      createdAt: new Date().toISOString(),
      updatedAt: null,
    }
    imported.push(delivery)
  })

  const fingerprint = (delivery: Delivery) =>
    [
      delivery.date,
      delivery.factory.toLowerCase(),
      delivery.buyer.toLowerCase(),
      delivery.truckPlate.toLowerCase(),
      delivery.quantityMt.toFixed(3),
      delivery.referenceNo.toLowerCase(),
    ].join('|')
  const seen = new Set(mode === 'append' ? dataset.deliveries.map(fingerprint) : [])
  const deduped: Delivery[] = []
  let skipped = 0
  imported.forEach((delivery) => {
    const key = fingerprint(delivery)
    if (seen.has(key)) {
      skipped += 1
      issues.push({
        row: 0,
        field: 'duplicate',
        message: `Skipped duplicate ${delivery.referenceNo} (${delivery.date}, ${delivery.factory}).`,
        severity: 'warning',
      })
      return
    }
    seen.add(key)
    deduped.push(delivery)
  })

  const deliveries = [...(mode === 'append' ? dataset.deliveries : []), ...deduped].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  return {
    dataset: {
      ...dataset,
      factories,
      buyers,
      originRegions,
      deliveries,
      meta: {
        ...dataset.meta,
        recordCount: deliveries.length,
        firstDate: deliveries[0]?.date ?? null,
        lastDate: deliveries.at(-1)?.date ?? null,
      },
    },
    result: {
      imported: deduped.length,
      updated: mode === 'replace' ? dataset.deliveries.length : 0,
      skipped,
      issues,
      deliveries: deduped,
    },
  }
}

export function downloadImportTemplate() {
  const headers = [
    'date',
    'factory',
    'buyer',
    'supplier',
    'origin',
    'destination',
    'truck_plate',
    'quantity_kg',
    'reference_no',
    'status',
    'purchase_price_idr_per_mt',
    'sales_price_idr_per_mt',
    'trucking_cost_idr',
    'operational_cost_idr',
    'ordered_qty_mt',
    'dispatched_qty_mt',
    'received_qty_mt',
    'accepted_qty_mt',
    'notes',
  ]
  const example = [
    '2026-11-20',
    'BSP',
    'BMBS',
    'BSP',
    'BTL',
    'Surabaya',
    'KH 8372 PA',
    '9200',
    'PKS-20261120-001',
    'delivered',
    '825000',
    '1550000',
    '1012000',
    '92000',
    '9.2',
    '9.2',
    '9.2',
    '9.2',
    'Sample row. Replace with actual operational data.',
  ]
  const csv = [headers, example]
    .map((row) =>
      row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','),
    )
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'bbm-pks-delivery-import-template.csv'
  link.click()
  URL.revokeObjectURL(url)
}