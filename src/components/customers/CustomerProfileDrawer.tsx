/**
 * @file CustomerProfileDrawer.tsx
 * @description Detailed CRM drawer for a single customer profile.
 * All behavioural meaning (segment, activity, value) is derived in
 * customerDomain. This component only displays domain outputs and
 * raw order history.
 */

import type { FC } from 'react'
import { X } from 'lucide-react'
import type { CustomerProfile } from '../../store/customerStoreTypes'
import type { CustomerMetrics } from '../../domain/customerDomain'
import {
  getCustomerActivityLevel,
  getCustomerValueScore,
} from '../../domain/customerDomain'
import type { OrderTableRow } from '../../types/orders'

/**
 * @description Props for the CustomerProfileDrawer component.
 */
export interface CustomerProfileDrawerProps {
  /** Raw customer profile. */
  customer: CustomerProfile
  /** Domain metrics for this customer. */
  metrics: CustomerMetrics
  /** Orders linked to this customer (pre-joined in parent). */
  orders: OrderTableRow[]
  /** Called when drawer should close. */
  onClose: () => void
}

/**
 * @description Customer profile drawer showing metrics and order history.
 */
export const CustomerProfileDrawer: FC<CustomerProfileDrawerProps> = ({
  customer,
  metrics,
  orders,
  onClose,
}) => {
  const activity = getCustomerActivityLevel(metrics)
  const valueScore = getCustomerValueScore(metrics)

  const formatter = new Intl.NumberFormat('id-ID')

  const activityLabel = activity === 'active' ? 'Active' : 'Inactive'
  const activityClass =
    activity === 'active' ? 'text-success' : 'text-muted-foreground'

  const segmentLabelMap = {
    vip: 'VIP customer',
    regular: 'Regular customer',
    new: 'New customer',
  } as const

  const segmentLabel = segmentLabelMap[metrics.segment]

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/32 backdrop-blur-[2px] sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Customer ${customer.name} profile`}
        className="animate-sheet-up relative flex max-h-[90vh] w-full max-w-md flex-col rounded-t-[24px] bg-card p-4 text-[0.7rem] text-foreground/90 shadow-ios-lg ring-1 ring-border/70 sm:max-h-[80vh] sm:rounded-[24px] sm:p-5"
      >
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
              Customer
            </p>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {customer.name}
            </h2>
            <p className="text-[0.7rem] text-muted-foreground">
              {segmentLabel} · {customer.phone}
            </p>
            {customer.email && (
              <p className="text-[0.7rem] text-muted-foreground">
                {customer.email}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right text-[0.65rem]">
              <p className={activityClass}>{activityLabel}</p>
              <p className="text-muted-foreground/70">
                Value score {valueScore}/100
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border hover:bg-muted hover:text-foreground/90"
              aria-label="Close customer profile"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <section className="mb-3 grid grid-cols-2 gap-2 rounded-2xl bg-muted px-3 py-2">
          <div>
            <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
              Lifetime spend
            </p>
            <p className="text-sm font-semibold text-foreground">
              Rp {formatter.format(metrics.lifetimeSpend)}
            </p>
          </div>
          <div>
            <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
              Orders
            </p>
            <p className="text-sm font-semibold text-foreground">
              {metrics.orderCount}
            </p>
          </div>
          <div>
            <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
              Avg order value
            </p>
            <p className="text-sm font-semibold text-foreground">
              {metrics.averageOrderValue != null
                ? `Rp ${formatter.format(metrics.averageOrderValue)}`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
              Preferred branch
            </p>
            <p className="text-sm font-semibold text-foreground">
              {metrics.mostUsedBranch ?? customer.preferredBranch ?? '—'}
            </p>
          </div>
        </section>

        <section className="mb-3 space-y-1 rounded-2xl bg-card px-3 py-2 ring-1 ring-border">
          <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
            Notes & tags
          </p>
          <div className="space-y-1">
            {customer.tags && customer.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {customer.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[0.6rem] text-foreground/90"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <p className="text-[0.68rem] text-muted-foreground">
              {customer.notes ?? 'No internal notes yet.'}
            </p>
          </div>
        </section>

        <section className="flex-1 space-y-1 overflow-y-auto rounded-2xl bg-muted px-3 py-2">
          <p className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
            Order history
          </p>
          {orders.length === 0 ? (
            <p className="text-[0.68rem] text-muted-foreground">
              No orders linked to this customer yet.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {orders.map((order) => (
                <li
                  key={order.orderNumber}
                  className="flex items-center justify-between rounded-2xl bg-card px-2 py-1.5 text-[0.68rem] text-foreground/90 ring-1 ring-border"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {order.orderNumber}
                    </p>
                    <p className="text-[0.65rem] text-muted-foreground">
                      {order.createdAtLabel} · {order.branch}
                    </p>
                  </div>
                  <div className="text-right text-[0.68rem]">
                    <p className="font-semibold text-foreground">
                      Rp {formatter.format(order.totalIdr)}
                    </p>
                    <p className="text-[0.62rem] text-muted-foreground">
                      {order.status.replace('_', ' ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full px-4 py-1.5 text-[0.7rem] font-medium text-muted-foreground hover:bg-muted"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  )
}

export default CustomerProfileDrawer