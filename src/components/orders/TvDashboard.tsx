/**
 * @file TvDashboard.tsx
 * @description Read-only TV Dashboard for live operational monitoring on a second monitor.
 * Desktop-only, admin/owner-only entry point. Uses the same data source as the
 * Orders table + detail view (mock orders + local orders + runtime patches).
 *
 * Layout:
 * - Minimal top bar with branch label, current time, and LIVE badge.
 * - Alert zone for Late / At-risk orders.
 * - Workflow columns: Confirmed, Processing, Ready / Dispatched, Delivering.
 */

import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { Activity, Clock, Radio, X } from 'lucide-react'
import { useOrdersStore } from '../../store/ordersStore'
import { useOrderRuntimeStore } from '../../store/orderRuntimeStore'
import type { OrderTableRow } from '../../types/orders'
import { MOCK_ORDERS_TABLE, getOrderUrgency } from './OrdersTableView'

/**
 * @description Props for the TvDashboard overlay.
 */
export interface TvDashboardProps {
  /** Called when the TV Dashboard should be closed. */
  onClose: () => void
}

/**
 * @description Derives a simple urgency label for display in the alert zone.
 */
const URGENCY_BADGE_LABEL: Record<
  ReturnType<typeof getOrderUrgency>,
  string
> = {
  late: 'Late',
  dueSoon: 'Due soon',
  onTrack: 'On track',
}

/**
 * @description TV Dashboard overlay component.
 * Read-only: no editing, only live reflection of current order data.
 */
export const TvDashboard: FC<TvDashboardProps> = ({ onClose }) => {
  const [nowLabel, setNowLabel] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  )

  // Update the clock every 30 seconds (sufficient for a wall monitor).
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowLabel(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      )
    }, 30_000)
    return () => window.clearInterval(id)
  }, [])

  const localOrders = useOrdersStore((state) => state.orders)
  const patches = useOrderRuntimeStore((state) => state.patches)

  // Base orders: local session orders + static mock orders.
  const baseOrders: OrderTableRow[] = [...localOrders, ...MOCK_ORDERS_TABLE]

  // Apply runtime patches to derive effective orders.
  const allOrders: OrderTableRow[] = baseOrders.map((order) => {
    const patch = patches[order.orderNumber]
    return patch ? { ...order, ...patch } : order
  })

  // Filter only operationally relevant orders (exclude cancelled/failed).
  const activeOrders = allOrders.filter(
    (order) => !['cancelled', 'failed'].includes(order.status),
  )

  // Derive urgency for alert zone.
  const lateOrders = activeOrders.filter(
    (order) => getOrderUrgency(order) === 'late',
  )
  const atRiskOrders = activeOrders.filter(
    (order) => getOrderUrgency(order) === 'dueSoon',
  )

  // Simple workflow columns derived from backend statuses.
  const confirmedOrders = activeOrders.filter((order) =>
    ['pending_verification', 'confirmed'].includes(order.status),
  )
  const processingOrders = activeOrders.filter(
    (order) => order.status === 'processing',
  )
  const readyOrDispatchedOrders = activeOrders.filter(
    (order) => order.status === 'delivering',
  )
  const deliveringOrders = activeOrders.filter(
    (order) => order.status === 'delivered',
  )

  const formatter = new Intl.NumberFormat('id-ID')

  const renderCard = (order: OrderTableRow) => (
    <div
      key={order.orderNumber}
      className="rounded-2xl bg-foreground/70 px-3 py-2 text-[0.75rem] text-white shadow-ios-sm ring-1 ring-white/15"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold tracking-tight">
          {order.orderNumber}
        </p>
        <p className="text-[0.65rem] text-muted-foreground/50">
          {order.etaLabel || order.createdAtLabel}
        </p>
      </div>
      <p className="mt-1 truncate text-[0.8rem] font-medium">
        {order.customerName}
      </p>
      <p className="mt-0.5 text-[0.65rem] text-muted-foreground/50">
        {order.status.replace('_', ' ')} · Rp {formatter.format(order.totalIdr)}
      </p>
    </div>
  )

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-foreground text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white">
              LIVE
            </span>
            <p className="text-sm font-semibold tracking-tight">
              Fleurstales · All branches
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground/50">
          <div className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 ring-1 ring-white/15">
            <Radio className="h-3 w-3 text-success" />
            <span>Synced</span>
          </div>
          <div className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-muted-foreground/70" />
            <span>{nowLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-foreground/90 text-muted-foreground/50 ring-1 ring-white/15 transition cursor-pointer hover:bg-foreground/80 hover:text-white"
            aria-label="Close TV dashboard"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Alert zone */}
      <section className="border-b border-white/10 bg-foreground/70 px-5 py-3">
        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground/50">
          <Activity className="h-3.5 w-3.5 text-destructive" />
          <p className="font-semibold tracking-[0.16em] text-white/80">
            ALERT ZONE
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl bg-destructive/15 px-3 py-2 ring-1 ring-destructive/30">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-destructive/60">
              Late orders
            </p>
            {lateOrders.length === 0 ? (
              <p className="mt-1 text-[0.72rem] text-destructive/70">
                No late orders right now.
              </p>
            ) : (
              <div className="mt-1 grid gap-1.5 text-[0.72rem]">
                {lateOrders.map((order) => (
                  <div
                    key={order.orderNumber}
                    className="flex items-center justify-between gap-2 text-destructive"
                  >
                    <span className="truncate">
                      {order.orderNumber} · {order.customerName}
                    </span>
                    <span className="text-[0.65rem] text-destructive/60">
                      {URGENCY_BADGE_LABEL.late}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-warning/15 px-3 py-2 ring-1 ring-warning/30">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-amber-100">
              At-risk (next 2 hours)
            </p>
            {atRiskOrders.length === 0 ? (
              <p className="mt-1 text-[0.72rem] text-warning/80">
                No at-risk orders right now.
              </p>
            ) : (
              <div className="mt-1 grid gap-1.5 text-[0.72rem]">
                {atRiskOrders.map((order) => (
                  <div
                    key={order.orderNumber}
                    className="flex items-center justify-between gap-2 text-warning"
                  >
                    <span className="truncate">
                      {order.orderNumber} · {order.customerName}
                    </span>
                    <span className="text-[0.65rem] text-amber-100">
                      {URGENCY_BADGE_LABEL.dueSoon}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Workflow columns */}
      <main className="flex flex-1 flex-col gap-4 overflow-hidden bg-foreground px-5 py-4 text-xs md:flex-row">
        <div className="flex-1 overflow-hidden">
          <h2 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/50">
            Confirmed
          </h2>
          <div className="flex h-full flex-col gap-2 overflow-y-auto">
            {confirmedOrders.length === 0 ? (
              <p className="text-[0.7rem] text-muted-foreground">No orders here.</p>
            ) : (
              confirmedOrders.map(renderCard)
            )}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <h2 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/50">
            Processing
          </h2>
          <div className="flex h-full flex-col gap-2 overflow-y-auto">
            {processingOrders.length === 0 ? (
              <p className="text-[0.7rem] text-muted-foreground">No orders here.</p>
            ) : (
              processingOrders.map(renderCard)
            )}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <h2 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/50">
            Ready / Dispatched
          </h2>
          <div className="flex h-full flex-col gap-2 overflow-y-auto">
            {readyOrDispatchedOrders.length === 0 ? (
              <p className="text-[0.7rem] text-muted-foreground">No orders here.</p>
            ) : (
              readyOrDispatchedOrders.map(renderCard)
            )}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <h2 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/50">
            Delivering
          </h2>
          <div className="flex h-full flex-col gap-2 overflow-y-auto">
            {deliveringOrders.length === 0 ? (
              <p className="text-[0.7rem] text-muted-foreground">No orders here.</p>
            ) : (
              deliveringOrders.map(renderCard)
            )}
          </div>
        </div>
      </main>
    </div>
  )
}