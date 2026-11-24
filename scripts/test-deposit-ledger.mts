import assert from 'node:assert/strict'
import { computeDepositLedger } from '../src/lib/depositLedger.ts'

let passed = 0
function check(label: string, fn: () => void) {
  fn()
  passed += 1
  console.log('  ok -', label)
}

const near = (actual: number, expected: number, msg: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${msg}: expected ${expected}, got ${actual}`)

// Minimal factories / deliveries / deposits for the two spec validation cases.
function scenario(settlement: 'paid' | 'deduct_from_next_deposit') {
  const factoryId = 'f1'
  const deposits = [
    {
      id: 'dep-1',
      referenceNo: 'DEP-001',
      date: '2026-01-01',
      factoryId,
      factory: 'F1',
      type: 'deposit' as const,
      quantityMt: 100,
      unitPriceIdrPerKg: null,
      ppnRate: 11,
      subtotalIdr: null,
      ppnAmountIdr: null,
      totalAmountIdr: null,
      deliveryId: null,
    },
    {
      id: 'dep-2',
      referenceNo: 'DEP-002',
      date: '2026-01-03',
      factoryId,
      factory: 'F1',
      type: 'deposit' as const,
      quantityMt: 50,
      unitPriceIdrPerKg: null,
      ppnRate: 11,
      subtotalIdr: null,
      ppnAmountIdr: null,
      totalAmountIdr: null,
      deliveryId: null,
    },
  ]
  const deliveries = [
    {
      id: 'd1',
      referenceNo: 'DEL-001',
      deliveryCode: 'BBM-PKS-0001-F1-BUY-010126',
      sequenceNumber: 1,
      commodityCode: 'PKS',
      date: '2026-01-02',
      year: 2026,
      month: '2026-01',
      week: 1,
      weekOfMonth: 1,
      factoryId,
      factory: 'F1',
      buyerId: 'b1',
      buyer: 'BUYER',
      supplierId: factoryId,
      supplier: 'F1',
      originId: 'o1',
      originCode: 'ORG',
      origin: 'ORIGIN',
      destination: 'DEST',
      truckPlate: 'B1',
      quantityMt: 105,
      quantityKg: 105000,
      orderedQtyMt: null,
      dispatchedQtyMt: 105,
      receivedQtyMt: 105,
      acceptedQtyMt: 105,
      status: 'delivered' as const,
      purchasePriceIdrPerMt: null,
      salesPriceIdrPerMt: null,
      truckingCostIdr: null,
      operationalCostIdr: null,
      notes: null,
      source: 'manual' as const,
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: null,
    },
  ]
  const settlements =
    settlement === 'paid'
      ? [
          {
            factoryId,
            overloadingEntryId: '', // resolved below
            type: 'paid' as const,
            settlementDate: '2026-01-02',
            referenceNo: 'SET-001',
          },
        ]
      : [
          {
            factoryId,
            overloadingEntryId: '',
            type: 'deduct_from_next_deposit' as const,
            settlementDate: '2026-01-02',
            referenceNo: 'DED-001',
          },
        ]
  // Resolve entry id requires a dry run; instead pass by matching the single
  // derived entry. The engine keys settlements by entry id, so do a first pass.
  const first = computeDepositLedger(deposits, deliveries, [])
  const entryId = first.overloading[0].id
  const withSettlement = settlements.map((s) => ({ ...s, overloadingEntryId: entryId }))
  return computeDepositLedger(deposits, deliveries, withSettlement)
}

console.log('Spec validation: Paid scenario (100k dep, 105k del, 5k OL paid, +50k dep)')
const paid = scenario('paid')
check('Gross Deposits = 150', () => near(paid.totals.grossDepositsMt, 150, 'gross'))
check('Deliveries = 105', () => near(paid.totals.deliveriesMt, 105, 'deliveries'))
check('Overloading identified = 5', () => near(paid.totals.totalOverloadingMt, 5, 'ol'))
check('Overloading Paid = 5', () => near(paid.totals.overloadingPaidMt, 5, 'paid'))
check('Overloading Deducted = 0', () => near(paid.totals.overloadingDeductedMt, 0, 'deducted'))
check('Outstanding = 0', () => near(paid.totals.outstandingOverloadingMt, 0, 'outstanding'))
check('Available = 50', () => near(paid.totals.availableBalanceMt, 50, 'available'))

console.log('Spec validation: Deduct scenario (100k dep, 105k del, 5k OL deduct, +50k dep)')
const deduct = scenario('deduct_from_next_deposit')
check('Gross Deposits = 150', () => near(deduct.totals.grossDepositsMt, 150, 'gross'))
check('Deliveries = 105', () => near(deduct.totals.deliveriesMt, 105, 'deliveries'))
check('Overloading identified = 5', () => near(deduct.totals.totalOverloadingMt, 5, 'ol'))
check('Overloading Paid = 0', () => near(deduct.totals.overloadingPaidMt, 0, 'paid'))
check('Overloading Deducted = 5', () => near(deduct.totals.overloadingDeductedMt, 5, 'deducted'))
check('Outstanding = 0', () => near(deduct.totals.outstandingOverloadingMt, 0, 'outstanding'))
check('Available = 45', () => near(deduct.totals.availableBalanceMt, 45, 'available'))

console.log('Pending scenario: over-delivery stays outstanding')
{
  // No settlement decision at all.
  const factories: never[] = []
  void factories
  const deposits = [
    {
      id: 'p-dep',
      referenceNo: 'DEP-P',
      date: '2026-01-01',
      factoryId: 'f1',
      factory: 'F1',
      type: 'deposit' as const,
      quantityMt: 100,
      unitPriceIdrPerKg: null,
      ppnRate: 11,
      subtotalIdr: null,
      ppnAmountIdr: null,
      totalAmountIdr: null,
      deliveryId: null,
    },
  ]
  const deliveries = [
    {
      id: 'p-d1',
      referenceNo: 'DEL-P',
      deliveryCode: null,
      sequenceNumber: null,
      commodityCode: null,
      date: '2026-01-02',
      year: 2026,
      month: '2026-01',
      week: 1,
      weekOfMonth: 1,
      factoryId: 'f1',
      factory: 'F1',
      buyerId: 'b1',
      buyer: 'BUYER',
      supplierId: 'f1',
      supplier: 'F1',
      originId: 'o1',
      originCode: 'ORG',
      origin: 'ORIGIN',
      destination: 'DEST',
      truckPlate: 'B1',
      quantityMt: 110,
      quantityKg: 110000,
      orderedQtyMt: null,
      dispatchedQtyMt: 110,
      receivedQtyMt: 110,
      acceptedQtyMt: 110,
      status: 'delivered' as const,
      purchasePriceIdrPerMt: null,
      salesPriceIdrPerMt: null,
      truckingCostIdr: null,
      operationalCostIdr: null,
      notes: null,
      source: 'manual' as const,
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: null,
    },
  ]
  const result = computeDepositLedger(deposits, deliveries, [])
  check('over-delivery identified = 10', () => near(result.totals.totalOverloadingMt, 10, 'ol'))
  check('pending = 10', () => near(result.totals.pendingOverloadingMt, 10, 'pending'))
  check('outstanding = 10', () => near(result.totals.outstandingOverloadingMt, 10, 'outstanding'))
  check('available = 0 (100 − funded 100); 10 over-delivery outstanding', () =>
    near(result.totals.availableBalanceMt, 0, 'available'),
  )
  check('paid = 0, deducted = 0', () => {
    near(result.totals.overloadingPaidMt, 0, 'paid')
    near(result.totals.overloadingDeductedMt, 0, 'deducted')
  })
}

console.log('Ledger integrity')
check('paid ledger has deposit+delivery+settlement rows', () => {
  const types = new Set(paid.ledger.map((row) => row.type))
  assert.ok(types.has('deposit') && types.has('delivery') && types.has('settlement'))
})
check('deduct ledger records a deposit_deduction settlement', () => {
  assert.ok(deduct.settlements.some((s) => s.type === 'deposit_deduction'))
})
check('paid available equals gross − funded deliveries', () => {
  const funded = paid.ledger
    .filter((r) => r.type === 'delivery')
    .reduce((s, r) => s + r.deliveryDeductionMt, 0)
  near(paid.totals.grossDepositsMt - funded, paid.totals.availableBalanceMt, 'balance identity')
})
check('running balance ends at available balance', () => {
  const lastDepositRow = [...paid.ledger].reverse().find((r) => r.type === 'deposit')
  near(lastDepositRow!.balanceMt, paid.totals.availableBalanceMt, 'final balance')
})

console.log(`\nAll ${passed} checks passed.`)