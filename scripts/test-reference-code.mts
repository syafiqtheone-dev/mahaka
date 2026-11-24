import assert from 'node:assert/strict'
import {
  allocateDeliveryReferences,
  allocateDeliveryReference,
  buildDeliveryCode,
  formatDeliveryDateCode,
  formatSequence,
  getDeliveryCode,
  peekDeliveryCode,
  peekNextSequence,
  synchronizeDeliveryCodes,
} from '../src/lib/referenceCode.ts'
import type { Dataset } from '../src/types.ts'

// Mock localStorage for Node.js test environment
const store = new Map<string, string>()
globalThis.localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value) },
  removeItem: (key: string) => { store.delete(key) },
  clear: () => { store.clear() },
  length: 0,
  key: () => null,
} as unknown as Storage

let passed = 0
function check(label: string, fn: () => void) {
  fn()
  passed += 1
  console.log('  ok -', label)
}

function emptyDataset(): Dataset {
  return {
    meta: {
      name: 'test',
      source: 'test',
      sourceUrl: 'test',
      fetchedAt: '2026-11-24T00:00:00Z',
      recordCount: 0,
      firstDate: null,
      lastDate: null,
      quantityUnit: 'KG',
      notes: 'test',
    },
    factories: [],
    buyers: [],
    originRegions: [],
    destinations: [],
    localDestinations: [],
    deliveries: [],
    factoryTransactions: [],
    overloadingRecords: [],
    settings: { monthlyTargetMt: 0, currency: 'IDR', companyName: 'BBM' },
  }
}

/* ============================================================================
 * 1-4: Format helpers
 * ========================================================================== */

console.log('Format helpers')

check('formatSequence pads to 4 digits (0001)', () => {
  assert.equal(formatSequence(1), '0001')
})
check('formatSequence pads to 4 digits (0427)', () => {
  assert.equal(formatSequence(427), '0427')
})
check('formatSequence does not truncate > 9999', () => {
  assert.equal(formatSequence(12345), '12345')
})
check('formatDeliveryDateCode converts 2026-11-24 -> 241126', () => {
  assert.equal(formatDeliveryDateCode('2026-11-24'), '241126')
})

/* ============================================================================
 * 5-10: buildDeliveryCode — new format BBM-PKS-[SEQ]-[FACTORY]-[VEHICLE]-[ORIGIN]-[DDMMYY]
 * ========================================================================== */

console.log('buildDeliveryCode new format')

check('5: full format BBM-PKS-0001-PMK-VEH-001-BTL-241126', () => {
  assert.equal(
    buildDeliveryCode({
      sequence: 1,
      factoryCode: 'PMK',
      vehicleCode: 'VEH-001',
      originCode: 'BTL',
      date: '2026-11-24',
    }),
    'BBM-PKS-0001-PMK-VEH001-BTL-241126',
  )
})
check('6: missing factory defaults to FAC', () => {
  assert.equal(
    buildDeliveryCode({
      sequence: 1,
      factoryCode: '',
      vehicleCode: 'VEH-001',
      originCode: 'BTL',
      date: '2026-11-24',
    }),
    'BBM-PKS-0001-FAC-VEH001-BTL-241126',
  )
})
check('7: missing vehicle defaults to VEH', () => {
  assert.equal(
    buildDeliveryCode({
      sequence: 1,
      factoryCode: 'PMK',
      vehicleCode: '',
      originCode: 'BTL',
      date: '2026-11-24',
    }),
    'BBM-PKS-0001-PMK-VEH-BTL-241126',
  )
})
check('8: missing origin defaults to ORG', () => {
  assert.equal(
    buildDeliveryCode({
      sequence: 1,
      factoryCode: 'PMK',
      vehicleCode: 'VEH-001',
      originCode: '',
      date: '2026-11-24',
    }),
    'BBM-PKS-0001-PMK-VEH001-ORG-241126',
  )
})
check('9: sanitizes uppercase + strips special chars from vehicle code', () => {
  assert.equal(
    buildDeliveryCode({
      sequence: 1,
      factoryCode: 'PMK',
      vehicleCode: 'veh 001 !',
      originCode: 'BJM',
      date: '2026-11-24',
    }),
    'BBM-PKS-0001-PMK-VEH001-BJM-241126',
  )
})
check('10: no buyer segment anywhere in the code', () => {
  const code = buildDeliveryCode({
    sequence: 1,
    factoryCode: 'PMK',
    vehicleCode: 'VEH-001',
    originCode: 'BTL',
    date: '2026-11-24',
  })
  assert.ok(!code.split('-').includes('BUYER'), `buyer segment present: ${code}`)
  assert.ok(!code.includes('buyer'), `buyer literal present: ${code}`)
})

/* ============================================================================
 * 11-14: peekNextSequence / peekDeliveryCode / allocateDeliveryReference
 * ========================================================================== */

console.log('Sequence allocation')

check('11: peekNextSequence returns 1 for empty store/dataset', () => {
  assert.equal(peekNextSequence(emptyDataset(), 'PKS'), 1)
})
check('12: peekDeliveryCode builds from peeked sequence', () => {
  const code = peekDeliveryCode(emptyDataset(), {
    factoryCode: 'PMK',
    vehicleCode: 'VEH-001',
    originCode: 'BTL',
    date: '2026-11-24',
  })
  assert.equal(code, 'BBM-PKS-0001-PMK-VEH001-BTL-241126')
})

/* ============================================================================
 * 15-16: getDeliveryCode fallbacks
 * ========================================================================== */

console.log('getDeliveryCode fallbacks')

check('15: uses deliveryCode when present', () => {
  assert.equal(
    getDeliveryCode({ deliveryCode: 'BBM-PKS-0001-X' } as never),
    'BBM-PKS-0001-X',
  )
})
check('16: falls back to referenceNo when deliveryCode is null', () => {
  assert.equal(
    getDeliveryCode({ deliveryCode: null, referenceNo: 'REF-999' } as never),
    'REF-999',
  )
})

console.log(`\nAll ${passed} reference code checks passed.`)

;(async () => {
  // Clear sequence store so tests 13-14 start fresh
  localStorage.removeItem('bbm-pks-bi-sequence-v1')
  const r13 = await allocateDeliveryReference(emptyDataset(), {
    factoryCode: 'PMK',
    vehicleCode: 'VEH-001',
    originCode: 'BTL',
    date: '2026-11-24',
  })
  assert.equal(r13.sequence, 1)
  assert.equal(r13.code, 'BBM-PKS-0001-PMK-VEH001-BTL-241126')
  console.log('  ok - 13: allocateDeliveryReference returns single code')

  // Reset sequence counter for test 14
  localStorage.removeItem('bbm-pks-bi-sequence-v1')

  const r14 = await allocateDeliveryReferences(
    emptyDataset(),
    { factoryCode: 'PMK', vehicleCode: 'VEH-001', originCode: 'BTL', date: '2026-11-24' },
    3,
  )
  assert.equal(r14.length, 3)
  assert.equal(r14[0].sequence, 1)
  assert.equal(r14[1].sequence, 2)
  assert.equal(r14[2].sequence, 3)
  assert.equal(r14[0].code, 'BBM-PKS-0001-PMK-VEH001-BTL-241126')
  assert.equal(r14[1].code, 'BBM-PKS-0002-PMK-VEH001-BTL-241126')
  assert.equal(r14[2].code, 'BBM-PKS-0003-PMK-VEH001-BTL-241126')
  console.log('  ok - 14: allocateDeliveryReferences allocates contiguous block')

  /* ============================================================================
   * 17-20: synchronizeDeliveryCodes
   * ========================================================================== */

  console.log('Synchronization')

  // Clear sequence store before sync tests
  localStorage.removeItem('bbm-pks-bi-sequence-v1')

  check('17: backfills deliveryCode from referenceNo when deliveryCode is null', () => {
    const ds = synchronizeDeliveryCodes({
      ...emptyDataset(),
      deliveries: [
        {
          id: 'd-1',
          referenceNo: 'REF-EXISTING',
          deliveryCode: null,
          sequenceNumber: null,
          commodityCode: 'PKS',
          date: '2026-11-24',
          year: 2026,
          month: '2026-11',
          week: 47,
          weekOfMonth: 4,
          factoryId: 'f-1',
          factory: 'PMK',
          buyerId: 'b-1',
          buyer: 'Buyer A',
          supplierId: 's-1',
          supplier: 'Supplier',
          originId: 'o-1',
          originCode: 'BTL',
          origin: 'Batulicin',
          destination: 'Surabaya',
          truckPlate: 'KH 1234 AB',
          vehicleCode: 'VEH-001',
          quantityMt: 10,
          quantityKg: 10000,
          orderedQtyMt: 10,
          dispatchedQtyMt: 10,
          receivedQtyMt: 10,
          acceptedQtyMt: 10,
          status: 'delivered',
          purchasePriceIdrPerMt: null,
          salesPriceIdrPerMt: null,
          truckingCostIdr: null,
          operationalCostIdr: null,
          notes: null,
          source: 'manual',
          createdAt: '2026-11-24T00:00:00Z',
          updatedAt: null,
        },
      ],
    })
    assert.equal(ds.synced, 1)
    assert.equal(ds.dataset.deliveries[0].deliveryCode, 'REF-EXISTING')
    assert.equal(ds.dataset.deliveries[0].referenceNo, 'REF-EXISTING')
  })

  check('18: syncs referenceNo to deliveryCode when they mismatch', () => {
    const ds = synchronizeDeliveryCodes({
      ...emptyDataset(),
      deliveries: [
        {
          id: 'd-2',
          referenceNo: 'OLD-REF',
          deliveryCode: 'BBM-PKS-0099-PMK-VEH-002-BJM-250115',
          sequenceNumber: 99,
          commodityCode: 'PKS',
          date: '2026-01-15',
          year: 2026,
          month: '2026-01',
          week: 2,
          weekOfMonth: 3,
          factoryId: 'f-1',
          factory: 'PMK',
          buyerId: 'b-1',
          buyer: 'Buyer A',
          supplierId: 's-1',
          supplier: 'Supplier',
          originId: 'o-2',
          originCode: 'BJM',
          origin: 'Banjarmasin',
          destination: 'Surabaya',
          truckPlate: 'KH 5678 CD',
          vehicleCode: 'VEH-002',
          quantityMt: 10,
          quantityKg: 10000,
          orderedQtyMt: 10,
          dispatchedQtyMt: 10,
          receivedQtyMt: 10,
          acceptedQtyMt: 10,
          status: 'delivered',
          purchasePriceIdrPerMt: null,
          salesPriceIdrPerMt: null,
          truckingCostIdr: null,
          operationalCostIdr: null,
          notes: null,
          source: 'manual',
          createdAt: '2026-01-15T00:00:00Z',
          updatedAt: null,
        },
      ],
    })
    assert.equal(ds.synced, 1)
    assert.equal(ds.dataset.deliveries[0].referenceNo, 'BBM-PKS-0099-PMK-VEH-002-BJM-250115')
    assert.equal(ds.dataset.deliveries[0].deliveryCode, 'BBM-PKS-0099-PMK-VEH-002-BJM-250115')
  })

  check('19: generates new code when both deliveryCode and referenceNo are missing', () => {
    const ds = synchronizeDeliveryCodes({
      ...emptyDataset(),
      deliveries: [
        {
          id: 'd-3',
          referenceNo: '',
          deliveryCode: null,
          sequenceNumber: null,
          commodityCode: 'PKS',
          date: '2026-11-24',
          year: 2026,
          month: '2026-11',
          week: 47,
          weekOfMonth: 4,
          factoryId: 'f-1',
          factory: 'PMK',
          buyerId: 'b-1',
          buyer: 'Buyer A',
          supplierId: 's-1',
          supplier: 'Supplier',
          originId: 'o-1',
          originCode: 'BTL',
          origin: 'Batulicin',
          destination: 'Surabaya',
          truckPlate: 'KH 9012 EF',
          vehicleCode: 'VEH-003',
          quantityMt: 10,
          quantityKg: 10000,
          orderedQtyMt: 10,
          dispatchedQtyMt: 10,
          receivedQtyMt: 10,
          acceptedQtyMt: 10,
          status: 'delivered',
          purchasePriceIdrPerMt: null,
          salesPriceIdrPerMt: null,
          truckingCostIdr: null,
          operationalCostIdr: null,
          notes: null,
          source: 'manual',
          createdAt: '2026-11-24T00:00:00Z',
          updatedAt: null,
        },
      ],
    })
    assert.equal(ds.synced, 1)
    const d = ds.dataset.deliveries[0]
    assert.equal(d.deliveryCode, 'BBM-PKS-0001-PMK-VEH003-BTL-241126')
    assert.equal(d.referenceNo, 'BBM-PKS-0001-PMK-VEH003-BTL-241126')
    assert.equal(d.sequenceNumber, 1)
  })

  check('20: extracts sequenceNumber from deliveryCode when missing', () => {
    const ds = synchronizeDeliveryCodes({
      ...emptyDataset(),
      deliveries: [
        {
          id: 'd-4',
          referenceNo: 'BBM-PKS-0050-BSP-VEH-004-SPT-260310',
          deliveryCode: 'BBM-PKS-0050-BSP-VEH-004-SPT-260310',
          sequenceNumber: null,
          commodityCode: 'PKS',
          date: '2026-03-10',
          year: 2026,
          month: '2026-03',
          week: 10,
          weekOfMonth: 2,
          factoryId: 'f-2',
          factory: 'BSP',
          buyerId: 'b-2',
          buyer: 'Buyer B',
          supplierId: 's-2',
          supplier: 'Supplier',
          originId: 'o-3',
          originCode: 'SPT',
          origin: 'Sampit',
          destination: 'Surabaya',
          truckPlate: 'KH 3456 GH',
          vehicleCode: 'VEH-004',
          quantityMt: 10,
          quantityKg: 10000,
          orderedQtyMt: 10,
          dispatchedQtyMt: 10,
          receivedQtyMt: 10,
          acceptedQtyMt: 10,
          status: 'delivered',
          purchasePriceIdrPerMt: null,
          salesPriceIdrPerMt: null,
          truckingCostIdr: null,
          operationalCostIdr: null,
          notes: null,
          source: 'manual',
          createdAt: '2026-03-10T00:00:00Z',
          updatedAt: null,
        },
      ],
    })
    assert.equal(ds.synced, 1)
    assert.equal(ds.dataset.deliveries[0].sequenceNumber, 50)
  })

  console.log('All reference code checks passed.')
})()
