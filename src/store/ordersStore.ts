/**
 * @file ordersStore.ts
 * @description Data layer for Orders.
 * Single source of truth for order records with minimal mutations only:
 * - createOrder / addOrderFromDraft (for compatibility with existing UI).
 * - updateOrderStatus
 * - assignFlorist
 * - updatePayment
 *
 * All business / grouping / priority logic must live in the domain layer
 * (see src/domain/ordersDomain.ts). UI should not compute business logic
 * directly from this store.
 */

import { create } from 'zustand'
import type {
  BranchId,
  OrderFulfillment,
  OrderSource,
  OrderStatus,
  OrderTableRow,
  PaymentStatus,
} from '../types/orders'
import {
  emitOrderAssigned,
  emitOrderCreated,
  emitOrderDelivered,
  emitOrderStatusChanged,
  emitOrderUpdated,
  evaluateOrderPriorityAndEmitAlerts,
} from '../core/events/eventService'

/**
 * @description Input payload used when adding a new order from the intake sheet.
 * This is kept for backward compatibility with existing UI components.
 */
export interface AddOrderFromDraftInput {
  /** Branch context for the new order. */
  branch: BranchId
  /** Customer display name. */
  customerName: string
  /** How the order was created (walk-in vs admin-created). */
  orderType: 'walk_in' | 'admin_created'
  /** Delivery vs pickup fulfillment. */
  fulfillmentType: OrderFulfillment
  /** Normalized deposit amount in IDR. */
  depositAmount: number
  /** Optional internal note from the intake form. */
  notes: string | null
}

/**
 * @description Input when creating a new order in the data layer.
 * This extends the legacy AddOrderFromDraftInput with an explicit total.
 */
export interface CreateOrderInput extends AddOrderFromDraftInput {
  /** Total order value in IDR. */
  totalIdr: number
  /** Source channel for this order (defaults are inferred in UI if omitted). */
  source?: OrderSource
  /** Product / item name for this order (defaults to a generic label if omitted). */
  productName?: string
  /** ETA label formatted for UI. */
  etaLabel?: string
  /** ETA date in YYYY-MM-DD format for filtering. */
  etaDate?: string
}

/**
 * @description Internal store state for Orders data.
 */
interface OrdersStoreState {
  /** All orders known to the system (mock seed + created during the session). */
  orders: OrderTableRow[]
  /** Per-branch running sequence used to generate human-friendly order numbers. */
  lastSequence: Record<BranchId, number>
  /**
   * @description Creates a new order from a structured input and returns the created row.
   */
  createOrder: (input: CreateOrderInput) => OrderTableRow
  /**
   * @description Legacy helper kept for compatibility with existing UI.
   * Uses createOrder under the hood with totalIdr=0.
   */
  addOrderFromDraft: (input: AddOrderFromDraftInput) => OrderTableRow
  /**
   * @description Updates the status of an existing order.
   */
  updateOrderStatus: (orderNumber: string, status: OrderStatus) => void
  /**
   * @description Assigns or clears a florist on an order.
   */
  assignFlorist: (orderNumber: string, florist: string | undefined) => void
  /**
   * @description Updates payment status (and optionally total value) of an order.
   */
  updatePayment: (params: {
    orderNumber: string
    paymentStatus: PaymentStatus
    totalIdr?: number
  }) => void
}

/**
 * @description Maps branch ids to the order number prefix.
 */
const BRANCH_CODE_MAP: Record<BranchId, string> = {
  Kedamaian: 'KDM',
  Pahoman: 'PHM',
}

/**
 * @description Derives an initial status for a new order based on its origin.
 */
const deriveInitialStatus = (
  orderType: 'walk_in' | 'admin_created',
): OrderStatus =>
  orderType === 'walk_in' ? 'confirmed' : 'pending_verification'

/**
 * @description Derives a payment status from the deposit and total amount.
 */
const derivePaymentStatus = (
  depositAmount: number,
  totalIdr: number,
): PaymentStatus => {
  if (totalIdr <= 0) {
    return depositAmount <= 0 ? 'unpaid' : 'partial'
  }
  if (depositAmount <= 0) return 'unpaid'
  if (depositAmount < totalIdr) return 'partial'
  return 'paid'
}

/**
 * @description Formats a creation timestamp label in a compact Indonesian style.
 */
const formatCreatedAtLabel = (date: Date): string => {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  // Replace the comma with a separator dot to match the design.
  return formatter.format(date).replace(',', ' ·')
}

/**
 * @description Initial demo orders used across Orders, Dashboard, and CRM.
 * In a real app this would come from the backend.
 */
const INITIAL_ORDERS: OrderTableRow[] = [
  {
    orderNumber: 'KDM-2026-0142',
    customerName: 'Ibu Sari Wulandari',
    productName: 'Anniversary Bouquet',
    source: 'walk_in',
    fulfillment: 'delivery',
    status: 'processing',
    florist: 'Dina',
    totalIdr: 450_000,
    branch: 'Kedamaian',
    paymentStatus: 'partial',
    createdAtLabel: '03 Jul 2026 · 09.10',
    etaLabel: 'Today · 11.30',
    etaDate: '2026-07-04',
    internalNote: 'Anniversary bouquet, prefers white roses.',
  },
  {
    orderNumber: 'KDM-2026-0143',
    customerName: 'Nadia Kusuma',
    productName: 'Premium Rose Arrangement',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'delivering',
    florist: 'Rudi',
    totalIdr: 750_000,
    branch: 'Kedamaian',
    paymentStatus: 'paid',
    createdAtLabel: '03 Jul 2026 · 08.40',
    etaLabel: 'Today · 10.00',
    etaDate: '2026-07-04',
    internalNote: 'Premium arrangement, evening delivery okay.',
  },
  {
    orderNumber: 'KDM-2026-0144',
    customerName: 'Walk-in customer',
    productName: 'Simple Bouquet',
    source: 'walk_in',
    fulfillment: 'pickup',
    status: 'confirmed',
    florist: undefined,
    totalIdr: 250_000,
    branch: 'Kedamaian',
    paymentStatus: 'unpaid',
    createdAtLabel: '03 Jul 2026 · 07.55',
    etaLabel: 'Today · 12.00',
    etaDate: '2026-07-04',
    internalNote: 'Simple bouquet.',
  },
  {
    orderNumber: 'PHM-2026-0099',
    customerName: 'Bpk. Andra Yusuf',
    productName: 'Standing Flower Set',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'pending_verification',
    florist: undefined,
    totalIdr: 1_200_000,
    branch: 'Pahoman',
    paymentStatus: 'unpaid',
    createdAtLabel: '02 Jul 2026 · 16.20',
    etaLabel: 'Tomorrow · 10.00',
    etaDate: '2026-07-05',
    internalNote: 'Office event, 3 standing flowers.',
  },
  {
    orderNumber: 'PHM-2026-0100',
    customerName: 'Citra Ayu',
    productName: 'Birthday Bouquet',
    source: 'customer_app',
    fulfillment: 'pickup',
    status: 'delivered',
    florist: 'Maya',
    totalIdr: 320_000,
    branch: 'Pahoman',
    paymentStatus: 'paid',
    createdAtLabel: '01 Jul 2026 · 14.05',
    etaLabel: '01 Jul 2026 · 16.00',
    etaDate: '2026-07-01',
    internalNote: 'Birthday bouquet.',
  },
  {
    orderNumber: 'KDM-2026-0141',
    customerName: 'Ibu Melati',
    productName: 'Sympathy Bouquet',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'cancelled',
    florist: undefined,
    totalIdr: 380_000,
    branch: 'Kedamaian',
    paymentStatus: 'refund_pending',
    createdAtLabel: '30 Jun 2026 · 11.20',
    etaLabel: '30 Jun 2026 · 15.00',
    etaDate: '2026-06-30',
    internalNote: 'Customer cancelled, refund in progress.',
  },
]

/**
 * @description Derives initial lastSequence per branch from a list of orders.
 */
const deriveInitialSequences = (
  orders: OrderTableRow[],
): Record<BranchId, number> => {
  const base: Record<BranchId, number> = {
    Kedamaian: 0,
    Pahoman: 0,
  }

  orders.forEach((order) => {
    const parts = order.orderNumber.split('-')
    const maybeSeq = parts[parts.length - 1]
    const parsed = Number.parseInt(maybeSeq, 10)
    if (!Number.isFinite(parsed)) return

    const current = base[order.branch] ?? 0
    if (parsed > current) {
      base[order.branch] = parsed
    }
  })

  return base
}

/**
 * @description Orders data store implementation.
 * Emits business events via the event service for every mutation.
 */
export const useOrdersStore = create<OrdersStoreState>((set, get) => ({
  orders: INITIAL_ORDERS,
  lastSequence: deriveInitialSequences(INITIAL_ORDERS),

  createOrder: (input: CreateOrderInput) => {
    const now = new Date()
    const currentSequences = get().lastSequence
    const currentSeq = currentSequences[input.branch] ?? 0
    const nextSeq = currentSeq + 1

    const prefix = BRANCH_CODE_MAP[input.branch]
    const orderNumber = `${prefix}-${now.getFullYear()}-${nextSeq
      .toString()
      .padStart(4, '0')}`

    const status = deriveInitialStatus(input.orderType)
    const paymentStatus = derivePaymentStatus(
      input.depositAmount,
      input.totalIdr,
    )

    const newOrder: OrderTableRow = {
      orderNumber,
      customerName: input.customerName,
      productName: input.productName?.trim() || 'Custom order',
      source:
        input.source ??
        (input.orderType === 'walk_in' ? 'walk_in' : 'whatsapp'),
      fulfillment: input.fulfillmentType,
      status,
      florist: undefined,
      totalIdr: input.totalIdr,
      branch: input.branch,
      paymentStatus,
      createdAtLabel: formatCreatedAtLabel(now),
      etaLabel: input.etaLabel,
      etaDate: input.etaDate,
      internalNote: input.notes ?? undefined,
    }

    set(() => ({
      orders: [newOrder, ...get().orders],
      lastSequence: {
        ...currentSequences,
        [input.branch]: nextSeq,
      },
    }))

    // Emit events after state mutation.
    emitOrderCreated(newOrder)
    evaluateOrderPriorityAndEmitAlerts(newOrder)

    return newOrder
  },

  addOrderFromDraft: (input: AddOrderFromDraftInput) =>
    get().createOrder({
      ...input,
      totalIdr: 0,
    }),

  updateOrderStatus: (orderNumber, status) => {
    let previousStatus: OrderStatus | null = null
    let updatedOrder: OrderTableRow | null = null

    set((state) => {
      const orders = state.orders.map((order) => {
        if (order.orderNumber !== orderNumber) {
          return order
        }
        previousStatus = order.status
        updatedOrder = { ...order, status }
        return updatedOrder
      })

      return { orders }
    })

    if (updatedOrder && previousStatus) {
      emitOrderStatusChanged(updatedOrder, previousStatus, status)
      emitOrderUpdated(updatedOrder, 'Status updated')

      if (status === 'delivered') {
        emitOrderDelivered(updatedOrder)
      }

      evaluateOrderPriorityAndEmitAlerts(updatedOrder)
    }
  },

  assignFlorist: (orderNumber, florist) => {
    let previousFlorist: string | undefined
    let updatedOrder: OrderTableRow | null = null

    set((state) => {
      const orders = state.orders.map((order) => {
        if (order.orderNumber !== orderNumber) {
          return order
        }
        previousFlorist = order.florist
        updatedOrder = { ...order, florist }
        return updatedOrder
      })

      return { orders }
    })

    if (updatedOrder) {
      emitOrderAssigned(updatedOrder, previousFlorist, florist)
      emitOrderUpdated(updatedOrder, 'Florist assignment updated')
    }
  },

  updatePayment: ({ orderNumber, paymentStatus, totalIdr }) => {
    let updatedOrder: OrderTableRow | null = null

    set((state) => {
      const orders = state.orders.map((order) => {
        if (order.orderNumber !== orderNumber) {
          return order
        }
        const nextOrder: OrderTableRow = {
          ...order,
          paymentStatus,
          totalIdr:
            typeof totalIdr === 'number' ? totalIdr : order.totalIdr,
        }
        updatedOrder = nextOrder
        return nextOrder
      })

      return { orders }
    })

    if (updatedOrder) {
      emitOrderUpdated(updatedOrder, 'Payment updated')
      evaluateOrderPriorityAndEmitAlerts(updatedOrder)
    }
  },
}))