/**
 * @file orders.ts
 * @description Shared order-related types used across Orders UI components and stores.
 */

/**
 * @description Supported branch identifiers in the system.
 */
export type BranchId = 'Kedamaian' | 'Pahoman'

/**
 * @description Source of the order (intake channel).
 */
export type OrderSource = 'whatsapp' | 'walk_in' | 'customer_app'

/**
 * @description Fulfillment type for the order.
 */
export type OrderFulfillment = 'delivery' | 'pickup'

/**
 * @description Core order status values used in the table and details views.
 */
export type OrderStatus =
  | 'pending_verification'
  | 'confirmed'
  | 'processing'
  | 'delivering'
  | 'delivered'
  | 'cancelled'
  | 'failed'

/**
 * @description Payment status for the order.
 */
export type PaymentStatus =
  | 'unpaid'
  | 'partial'
  | 'paid'
  | 'refund_pending'
  | 'refunded'

/**
 * @description Shared shape of an order row used in tables, cards, and the details panel.
 */
export interface OrderTableRow {
  /** Human-readable order number. */
  orderNumber: string
  /** Display customer name. */
  customerName: string
  /** Product / item name for this order (e.g. bouquet type). */
  productName?: string
  /** Intake source channel. */
  source: OrderSource
  /** Fulfillment type for this order. */
  fulfillment: OrderFulfillment
  /** Current lifecycle status. */
  status: OrderStatus
  /** Optional florist assigned to the order. */
  florist?: string
  /** Order total in IDR (numeric). */
  totalIdr: number
  /** Logical branch this order belongs to. */
  branch: BranchId
  /** Payment status of the order. */
  paymentStatus: PaymentStatus
  /** Human-friendly creation timestamp label. */
  createdAtLabel: string
  /** Optional ETA / delivery slot label. */
  etaLabel?: string
  /** Optional ETA date string in YYYY-MM-DD format for filtering. */
  etaDate?: string
  /** Optional free-form internal note used in the details view. */
  internalNote?: string
}
