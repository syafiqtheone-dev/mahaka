import { useEffect } from 'react'
import {
  CalendarDays,
  Factory,
  Hash,
  MapPin,
  Package,
  Truck,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import type { Delivery } from '../types'
import { formatDate, formatIdr, formatQuantity } from '../lib/format'
import { getDeliveryCode } from '../lib/referenceCode'
import { Badge, Button, StatusBadge } from './ui'

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays
  label: string
  value: string
}) {
  return (
    <div className="detail-row">
      <span className="detail-icon">
        <Icon size={15} />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  )
}

export function DeliveryDrawer({
  delivery,
  onClose,
}: {
  delivery: Delivery | null
  onClose: () => void
}) {
  useEffect(() => {
    if (!delivery) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('drawer-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('drawer-open')
    }
  }, [delivery, onClose])

  if (!delivery) return null

  return (
    <div className="drawer-layer" role="presentation" onMouseDown={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Delivery details ${getDeliveryCode(delivery)}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="drawer-head">
          <div>
            <div className="eyebrow">DELIVERY DETAIL</div>
            <h2>{getDeliveryCode(delivery)}</h2>
            <div className="drawer-head-meta">
              <StatusBadge status={delivery.status} />
              <span>{formatDate(delivery.date, 'long')}</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close delivery details">
            <X size={18} />
          </Button>
        </header>

        <div className="drawer-body">
          <section className="drawer-quantity">
            <span>Accepted delivery quantity</span>
            <strong>{formatQuantity(delivery.quantityMt)}</strong>
            <small>Quantity basis: accepted / received</small>
            <div className="drawer-quantity-chips">
              <Badge tone="green">PKS</Badge>
              <Badge tone="neutral">Week {delivery.week}</Badge>
              <Badge tone="neutral">W{delivery.weekOfMonth}</Badge>
            </div>
          </section>

          <section className="drawer-section">
            <h3>Route & parties</h3>
            <div className="detail-grid">
              <DetailRow icon={Factory} label="Factory" value={delivery.factory} />
              <DetailRow icon={UserRound} label="Buyer" value={delivery.buyer} />
              <DetailRow icon={Package} label="Supplier" value={delivery.supplier} />
              <DetailRow icon={MapPin} label="Origin" value={`${delivery.originCode} · ${delivery.origin}`} />
              <DetailRow icon={MapPin} label="Destination" value={delivery.destination} />
              <DetailRow icon={Truck} label="Truck plate" value={delivery.truckPlate} />
              <DetailRow icon={Hash} label="Reference" value={getDeliveryCode(delivery)} />
              {delivery.commodityCode ? (
                <DetailRow icon={Package} label="Commodity" value={delivery.commodityCode} />
              ) : null}
              {delivery.sequenceNumber != null ? (
                <DetailRow icon={Hash} label="Sequence" value={`#${delivery.sequenceNumber}`} />
              ) : null}
              <DetailRow icon={CalendarDays} label="Delivery date" value={formatDate(delivery.date, 'long')} />
            </div>
          </section>

          <section className="drawer-section">
            <h3>Quantity reconciliation</h3>
            <div className="recon-grid">
              <div>
                <span>Ordered</span>
                <strong>{delivery.orderedQtyMt == null ? '—' : formatQuantity(delivery.orderedQtyMt)}</strong>
              </div>
              <div>
                <span>Dispatched</span>
                <strong>{delivery.dispatchedQtyMt == null ? '—' : formatQuantity(delivery.dispatchedQtyMt)}</strong>
              </div>
              <div>
                <span>Received</span>
                <strong>{delivery.receivedQtyMt == null ? '—' : formatQuantity(delivery.receivedQtyMt)}</strong>
              </div>
              <div>
                <span>Accepted</span>
                <strong>{delivery.acceptedQtyMt == null ? '—' : formatQuantity(delivery.acceptedQtyMt)}</strong>
              </div>
            </div>
          </section>

          <section className="drawer-section">
            <h3>
              <Wallet size={15} />
              Financial data
            </h3>
            <div className="detail-grid">
              <DetailRow
                icon={Wallet}
                label="Purchase price"
                value={
                  delivery.purchasePriceIdrPerMt == null
                    ? 'Not provided'
                    : `${formatIdr(delivery.purchasePriceIdrPerMt / 1000)} / KG`
                }
              />
              <DetailRow
                icon={Wallet}
                label="Sales price"
                value={
                  delivery.salesPriceIdrPerMt == null
                    ? 'Not provided'
                    : `${formatIdr(delivery.salesPriceIdrPerMt / 1000)} / KG`
                }
              />
              <DetailRow
                icon={Wallet}
                label="Trucking cost"
                value={
                  delivery.truckingCostIdr == null ? 'Not provided' : formatIdr(delivery.truckingCostIdr)
                }
              />
              <DetailRow
                icon={Wallet}
                label="Operational cost"
                value={
                  delivery.operationalCostIdr == null
                    ? 'Not provided'
                    : formatIdr(delivery.operationalCostIdr)
                }
              />
            </div>
            <div className="drawer-note">
              Blank financial fields are never inferred. Import the actual purchase price, sales price,
              trucking cost, and operating cost to calculate profitability.
            </div>
          </section>

          {delivery.notes ? (
            <section className="drawer-section">
              <h3>Notes</h3>
              <p className="drawer-notes">{delivery.notes}</p>
            </section>
          ) : null}

          <section className="drawer-section">
            <h3>Source</h3>
            <div className="source-line">
              <Badge tone={delivery.source === 'reference-snapshot' ? 'green' : 'blue'}>
                {delivery.source === 'reference-snapshot' ? 'Reference snapshot' : 'Imported file'}
              </Badge>
              <span>Created {formatDate(delivery.createdAt.slice(0, 10), 'long')}</span>
            </div>
          </section>
        </div>
      </aside>
    </div>
  )
}