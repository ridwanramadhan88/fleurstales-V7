/**
 * @file ActiveOrdersList.tsx
 * @description Branch-aware list of orders, with support for Today / In Progress / Completed views.
 */

import type { FC } from 'react'
import {
  Clock,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react'

/**
 * @description View modes for the ActiveOrdersList component.
 * - today: all orders for the branch today
 * - inProgress: non-delivered orders in motion
 * - completed: delivered orders
 */
export type ActiveOrdersViewMode = 'today' | 'inProgress' | 'completed'

/**
 * @description Props for the ActiveOrdersList component.
 */
export interface ActiveOrdersListProps {
  /** Currently active branch context. */
  activeBranch: 'Kedamaian' | 'Pahoman'
  /** Optional view mode, defaults to 'today'. */
  viewMode?: ActiveOrdersViewMode
}

/**
 * @description Shape of a lightweight order used for the mock list.
 */
interface ActiveOrderItem {
  /** Internal id for React key. */
  id: string
  /** Human-readable order number. */
  orderNumber: string
  /** Display name for the customer. */
  customerName: string
  /** Current lifecycle status. */
  status:
    | 'pending_verification'
    | 'confirmed'
    | 'assigned'
    | 'processing'
    | 'finished'
    | 'ready'
    | 'delivering'
    | 'delivered'
  /** Delivery or pickup fulfillment type. */
  fulfillmentType: 'delivery' | 'pickup'
  /** Human-readable ETA label for the order. */
  etaLabel: string
  /** Branch owning the order. */
  branch: 'Kedamaian' | 'Pahoman'
  /** Payment status for the order. */
  paymentStatus: 'unpaid' | 'partial' | 'paid'
}

/**
 * @description Mock data representing active orders for both branches.
 * In production this will be replaced by real API data.
 */
const MOCK_ACTIVE_ORDERS: ActiveOrderItem[] = [
  {
    id: '1',
    orderNumber: 'KDM-2026-0001',
    customerName: 'Dita Anjani',
    status: 'processing',
    fulfillmentType: 'delivery',
    etaLabel: 'Today · 14:30',
    branch: 'Kedamaian',
    paymentStatus: 'partial',
  },
  {
    id: '2',
    orderNumber: 'KDM-2026-0002',
    customerName: 'Rangga Putra',
    status: 'ready',
    fulfillmentType: 'pickup',
    etaLabel: 'Today · 16:00',
    branch: 'Kedamaian',
    paymentStatus: 'paid',
  },
  {
    id: '3',
    orderNumber: 'PHM-2026-0101',
    customerName: 'Ibu Sari',
    status: 'assigned',
    fulfillmentType: 'delivery',
    etaLabel: 'Today · 18:00',
    branch: 'Pahoman',
    paymentStatus: 'unpaid',
  },
  {
    id: '4',
    orderNumber: 'PHM-2026-0102',
    customerName: 'Michael Lee',
    status: 'delivered',
    fulfillmentType: 'pickup',
    etaLabel: 'Today · 11:00',
    branch: 'Pahoman',
    paymentStatus: 'paid',
  },
]

/**
 * @description Maps internal status codes to a short human-friendly label.
 */
const statusLabelMap: Record<ActiveOrderItem['status'], string> = {
  pending_verification: 'Pending verification',
  confirmed: 'Confirmed',
  assigned: 'Assigned',
  processing: 'Processing',
  finished: 'Finished',
  ready: 'Ready',
  delivering: 'Delivering',
  delivered: 'Delivered',
}

/**
 * @description Maps order status to a subtle badge color class.
 */
const statusColorMap: Record<ActiveOrderItem['status'], string> = {
  pending_verification:
    'bg-warning/10 text-warning ring-1 ring-warning/15',
  confirmed: 'bg-info/10 text-info ring-1 ring-info/15',
  assigned: 'bg-info/10 text-info ring-1 ring-info/15',
  processing: 'bg-info/10 text-info ring-1 ring-info/15',
  finished: 'bg-success/10 text-success ring-1 ring-success/15',
  ready: 'bg-success/10 text-success ring-1 ring-success/15',
  delivering: 'bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/15',
  delivered: 'bg-muted text-muted-foreground ring-1 ring-border',
}

/**
 * @description Maps payment status to a text color class.
 */
const paymentStatusColorMap: Record<ActiveOrderItem['paymentStatus'], string> =
  {
    unpaid: 'text-destructive',
    partial: 'text-warning',
    paid: 'text-success',
  }

/**
 * @description Derives list copy (title, subtitle, empty state) from the view mode.
 */
const getCopyForViewMode = (
  viewMode: ActiveOrdersViewMode,
  branch: 'Kedamaian' | 'Pahoman',
) => {
  if (viewMode === 'inProgress') {
    return {
      title: 'In progress',
      subtitle: `Orders currently being prepared or delivered for ${branch}.`,
      emptyTitle: 'No orders in progress right now.',
      emptyHint: 'New or completed orders will appear here when relevant.',
      countSuffix: 'in progress',
    }
  }

  if (viewMode === 'completed') {
    return {
      title: 'Completed orders',
      subtitle: `Delivered orders for ${branch}.`,
      emptyTitle: 'No completed orders yet today.',
      emptyHint: 'Delivered orders will appear here for quick review.',
      countSuffix: 'completed',
    }
  }

  return {
    title: 'Today’s orders',
    subtitle: `Live view for ${branch} today.`,
    emptyTitle: 'No orders for this branch right now.',
    emptyHint: 'New orders will appear here as they are created.',
    countSuffix: 'orders',
  }
}

/**
 * @description Branch-aware list of orders with compact Apple-style cards and view-mode filtering.
 */
export const ActiveOrdersList: FC<ActiveOrdersListProps> = ({
  activeBranch,
  viewMode = 'today',
}) => {
  const ordersForBranch = MOCK_ACTIVE_ORDERS.filter(
    (order) => order.branch === activeBranch,
  )

  // Apply additional filtering based on the selected view mode.
  const displayedOrders: ActiveOrderItem[] =
    viewMode === 'inProgress'
      ? ordersForBranch.filter((order) => order.status !== 'delivered')
      : viewMode === 'completed'
        ? ordersForBranch.filter((order) => order.status === 'delivered')
        : ordersForBranch

  const copy = getCopyForViewMode(viewMode, activeBranch)

  return (
    <section className="p-0">
      <header className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/15">
            <ShoppingBag className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {copy.title}
            </h2>
            <p className="text-[0.7rem] text-muted-foreground">{copy.subtitle}</p>
          </div>
        </div>
        <span className="rounded-full bg-card/90 px-2 py-0.5 text-[0.65rem] text-muted-foreground ring-1 ring-border">
          {displayedOrders.length} {copy.countSuffix}
        </span>
      </header>

      {displayedOrders.length === 0 ? (
        <div className="flex items-center justify-between rounded-2xl bg-muted px-3 py-3 text-[0.7rem] text-muted-foreground">
          <div className="flex items-center gap-2">
            <Package className="h-3.5 w-3.5 text-muted-foreground/70" />
            <p>{copy.emptyTitle}</p>
          </div>
          <span className="text-[0.65rem] text-muted-foreground/70">
            {copy.emptyHint}
          </span>
        </div>
      ) : (
        <ul className="space-y-2">
          {displayedOrders.map((order) => (
            <li
              key={order.id}
              className="flex items-start justify-between gap-3 rounded-2xl bg-card px-3 py-2 text-[0.7rem] text-foreground/90 ring-1 ring-border/60"
            >
              <div className="flex flex-1 items-start gap-2">
                <span className="mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-card text-muted-foreground ring-1 ring-border">
                  {order.fulfillmentType === 'delivery' ? (
                    <Truck className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[0.72rem] font-semibold text-foreground">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[0.6rem] font-medium ${statusColorMap[order.status]}`}
                    >
                      {statusLabelMap[order.status]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <User className="h-3 w-3 text-muted-foreground/70" />
                      {order.customerName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-3 w-3 text-muted-foreground/70" />
                      {order.etaLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 text-[0.65rem] text-muted-foreground">
                    <span className="capitalize">
                      {order.fulfillmentType}
                    </span>
                    <span className="mx-1 h-0.5 w-0.5 rounded-full bg-muted-foreground/30" />
                    <span
                      className={
                        paymentStatusColorMap[order.paymentStatus]
                      }
                    >
                      {order.paymentStatus === 'unpaid' && 'Unpaid'}
                      {order.paymentStatus === 'partial' && 'Partial payment'}
                      {order.paymentStatus === 'paid' && 'Paid'}
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
