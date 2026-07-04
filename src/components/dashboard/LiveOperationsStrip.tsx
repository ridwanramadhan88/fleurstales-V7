/**
 * @file LiveOperationsStrip.tsx
 * @description Compact real-time order flow strip for the Home dashboard.
 * Shows counts of active, processing, delivering, and completed-today orders
 * using the same runtime order data as OrdersTableView and TvDashboard.
 */

import type { FC } from 'react'
import { useMemo } from 'react'
import { Activity, CheckCircle2, Loader2, Truck } from 'lucide-react'
import { useOrdersStore } from '../../store/ordersStore'
import { useOrderRuntimeStore } from '../../store/orderRuntimeStore'
import type { BranchId, OrderStatus, OrderTableRow } from '../../types/orders'
import { MOCK_ORDERS_TABLE } from '../orders/OrdersTableView'

/**
 * @description Props for the LiveOperationsStrip component.
 */
export interface LiveOperationsStripProps {
  /** Active branch context for order counts. */
  activeBranch: BranchId
}

/**
 * @description Returns the effective list of orders (local + mock + patches) for a branch.
 */
const useBranchOrders = (branch: BranchId): OrderTableRow[] => {
  const localOrders = useOrdersStore((state) => state.orders)
  const patches = useOrderRuntimeStore((state) => state.patches)

  return useMemo(() => {
    const base = [...localOrders, ...MOCK_ORDERS_TABLE]
    const withPatches = base.map((order) => {
      const patch = patches[order.orderNumber]
      return patch ? { ...order, ...patch } : order
    })
    return withPatches.filter((order) => order.branch === branch)
  }, [localOrders, patches, branch])
}

/**
 * @description Attempts to parse the createdAt label into a Date for "today" checks.
 * Expects formats like "12 Apr 2026 · 10:15". Returns null if parsing fails.
 */
const parseCreatedAtToDate = (label: string): Date | null => {
  const [datePart] = label.split('·')
  const trimmed = datePart.trim()
  if (!trimmed) return null
  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * @description Fast helper to check if a date is today.
 */
const isToday = (date: Date): boolean => {
  const now = new Date()
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  )
}

/**
 * @description Live operations strip summarizing order flow for today.
 */
export const LiveOperationsStrip: FC<LiveOperationsStripProps> = ({
  activeBranch,
}) => {
  const orders = useBranchOrders(activeBranch)

  const activeStatuses: OrderStatus[] = [
    'pending_verification',
    'confirmed',
    'processing',
    'delivering',
  ]

  const activeOrders = orders.filter((order) =>
    activeStatuses.includes(order.status),
  )
  const processingOrders = orders.filter(
    (order) => order.status === 'processing',
  )
  const deliveringOrders = orders.filter(
    (order) => order.status === 'delivering',
  )
  const completedTodayOrders = orders.filter((order) => {
    if (order.status !== 'delivered') return false
    const date = parseCreatedAtToDate(order.createdAtLabel)
    return date ? isToday(date) : false
  })

  return (
    <section
      aria-label="Live operations flow"
      className="rounded-2xl bg-card px-3 py-3 shadow-ios-sm ring-1 ring-border/60 sm:px-4"
    >
      <header className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-white">
            <Activity className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Live operations · Today
            </h2>
            <p className="text-[0.7rem] text-muted-foreground">
              Real-time flow for {activeBranch}. Counts update with every change.
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-2 sm:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl bg-muted px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-white">
              <Activity className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[0.7rem] font-medium text-foreground/90">
                Active
              </p>
              <p className="text-[0.65rem] text-muted-foreground">
                Pending, confirmed, in motion
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-foreground">
            {activeOrders.length}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-info/10 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-info text-white">
              <Loader2 className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[0.7rem] font-medium text-info">
                Processing
              </p>
              <p className="text-[0.65rem] text-info">
                In production at florist table
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-info">
            {processingOrders.length}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-violet-500/10 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 text-white">
              <Truck className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[0.7rem] font-medium text-violet-700">
                Delivering
              </p>
              <p className="text-[0.65rem] text-violet-700">
                Out for delivery
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-violet-700">
            {deliveringOrders.length}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-success/10 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-success text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[0.7rem] font-medium text-success">
                Completed today
              </p>
              <p className="text-[0.65rem] text-success">
                Delivered orders with today&apos;s date
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-success">
            {completedTodayOrders.length}
          </span>
        </div>
      </div>
    </section>
  )
}

export default LiveOperationsStrip
