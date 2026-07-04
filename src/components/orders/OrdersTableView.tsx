/**
 * @file OrdersTableView.tsx
 * @description Responsive orders view with:
 * - Layer 1: Active / Completed scope (driven by activeScope).
 * - Layer 2: Combined search + status dropdown filter.
 * - Layer 3 (UI-only): Status group filter (Active workflow / Delivery stage / Completed / Exceptions).
 * Includes desktop table, mobile cards, and a click-to-view Order Details panel
 * acting as the Admin Control Center. The panel and the TV Dashboard share
 * a common runtime store for live patches and activity timelines.
 */

import type { FC, ComponentType } from 'react'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Pencil,
  RefreshCw,
  Search,
  Smartphone,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react'
import type { OrdersSubTabId } from './OrdersSubTabs'
import type { DateRange } from 'react-day-picker'
import { useOrdersStore } from '../../store/ordersStore'
import type {
  BranchId,
  OrderFulfillment,
  OrderSource,
  OrderStatus,
  OrderTableRow,
  PaymentStatus,
} from '../../types/orders'
import {
  useOrderRuntimeStore,
  type OrderActivityEvent,
} from '../../store/orderRuntimeStore'
import { useUserStore } from '../../store/userStore'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { FilterChip, StatusChip, type ChipTone } from '../ui/chip'
import { useDismissableModal } from '../../hooks/useDismissableModal'
import { DatePickerField, TimeSelectField } from '../ui/date-time-field'

/**
 * @description Allowed filter values for the status filter.
 */
export type OrderStatusFilter = 'all' | OrderStatus

/**
 * @description Props for the OrdersTableView component.
 */
export interface OrdersTableViewProps {
  /** The selected date range for Custom filter. */
  dateRange?: DateRange
  /**
   * Currently selected high-level scope.
   * Conceptually:
   * - Any value other than "completed" → Active
   * - "completed" → Completed
   */
  activeScope: OrdersSubTabId
  /**
   * Active branch context. The Orders table must scope to this branch the
   * same way every other tab (Revenue, Finance, HR, Stock, the dashboard's
   * ActiveOrdersList widget) already does — see bug 1.1 in the UI cleanup
   * brief: this was previously missing, so the Orders tab kept showing
   * orders from both branches regardless of the branch selector.
   */
  activeBranch: BranchId
}

/**
 * @description Mock table data closely mirroring the reference design screenshot,
 * enriched with extra fields for the details panel.
 */
export const MOCK_ORDERS_TABLE: OrderTableRow[] = [
  {
    orderNumber: 'KDM-2026-0142',
    customerName: 'Ibu Sari Wulandari',
    productName: 'Anniversary Bouquet',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'delivering',
    florist: 'Dewi',
    totalIdr: 315_000,
    branch: 'Kedamaian',
    paymentStatus: 'partial',
    createdAtLabel: '12 Apr 2026 · 10:15',
    etaLabel: 'Today · 14:30',
    internalNote: 'Anniversary bouquet · include handwritten card.',
  },
  {
    orderNumber: 'PHM-2026-0098',
    customerName: 'Bpk. Andra Yusuf',
    productName: 'Sunflower Basket',
    source: 'walk_in',
    fulfillment: 'pickup',
    status: 'processing',
    florist: 'Rina',
    totalIdr: 190_000,
    branch: 'Pahoman',
    paymentStatus: 'paid',
    createdAtLabel: '12 Apr 2026 · 09:40',
    etaLabel: 'Pickup · 16:00',
    internalNote: 'Customer will arrive early if rain stops.',
  },
  {
    orderNumber: 'KDM-2026-0141',
    customerName: 'Nadia Kusuma',
    productName: 'Wedding Centerpiece',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'confirmed',
    florist: undefined,
    totalIdr: 450_000,
    branch: 'Kedamaian',
    paymentStatus: 'unpaid',
    createdAtLabel: '12 Apr 2026 · 09:10',
    etaLabel: 'Today · 18:00',
    internalNote: 'Waiting for transfer proof before assigning florist.',
  },
  {
    orderNumber: 'KDM-2026-0140',
    customerName: 'Bpk. Farhan',
    productName: 'Graduation Bouquet',
    source: 'walk_in',
    fulfillment: 'delivery',
    status: 'delivered',
    florist: 'Dewi',
    totalIdr: 275_000,
    branch: 'Kedamaian',
    paymentStatus: 'paid',
    createdAtLabel: '11 Apr 2026 · 16:20',
    etaLabel: 'Delivered · 18:45',
  },
  {
    orderNumber: 'PHM-2026-0097',
    customerName: 'Ibu Melati',
    productName: 'Birthday Arrangement',
    source: 'customer_app',
    fulfillment: 'delivery',
    status: 'pending_verification',
    florist: undefined,
    totalIdr: 520_000,
    branch: 'Pahoman',
    paymentStatus: 'unpaid',
    createdAtLabel: '12 Apr 2026 · 08:55',
    etaLabel: 'Requested · 19:00',
    internalNote: 'Verify payment and delivery address via WhatsApp.',
  },
  {
    orderNumber: 'PHM-2026-0095',
    customerName: 'Citra Ayu',
    productName: 'Get Well Soon Bouquet',
    source: 'whatsapp',
    fulfillment: 'pickup',
    status: 'cancelled',
    florist: undefined,
    totalIdr: 160_000,
    branch: 'Pahoman',
    paymentStatus: 'refund_pending',
    createdAtLabel: '10 Apr 2026 · 15:10',
    etaLabel: 'Was · 17:00',
    internalNote: 'Customer cancelled · refund request sent to Finance.',
  },
  {
    orderNumber: 'KDM-2026-0138',
    customerName: 'Bpk. Reza',
    productName: 'Condolence Wreath',
    source: 'whatsapp',
    fulfillment: 'delivery',
    status: 'failed',
    florist: 'Dewi',
    totalIdr: 300_000,
    branch: 'Kedamaian',
    paymentStatus: 'refund_pending',
    createdAtLabel: '10 Apr 2026 · 13:25',
    etaLabel: 'Attempted · 19:30',
    internalNote: 'Recipient unreachable · decide refund vs write-off.',
  },
]

/**
 * @description Human-facing labels for each status.
 */
const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_verification: 'Pending verification',
  confirmed: 'Confirmed',
  processing: 'Processing',
  delivering: 'Delivering',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  failed: 'Failed',
}

/**
 * @description Icon per order status. Status is intentionally colorless now
 * (color is reserved for the time-until-delivery/pickup chip and for
 * payment states that need attention) — the icon carries the meaning
 * instead of a tint.
 */
const STATUS_ICONS: Record<OrderStatus, ComponentType<{ className?: string }>> = {
  pending_verification: Hourglass,
  confirmed: CheckCircle2,
  processing: RefreshCw,
  delivering: Navigation,
  delivered: PackageCheck,
  cancelled: XCircle,
  failed: AlertTriangle,
}

/**
 * @description Human-facing labels for order source.
 */
const SOURCE_LABELS: Record<OrderSource, string> = {
  whatsapp: 'WhatsApp',
  walk_in: 'Walk-in',
  customer_app: 'Customer app',
}

/**
 * @description Labels for payment status values.
 */
const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Partial payment',
  paid: 'Paid',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
}

/**
 * @description Chip tone per payment status, paired with STATUS_CHIP_TONE so
 * the status strip in Order Details uses two consistent StatusChips instead
 * of one hand-rolled pill with a dot and one without.
 */
const PAYMENT_CHIP_TONE: Record<PaymentStatus, ChipTone> = {
  unpaid: 'destructive',
  partial: 'warning',
  paid: 'success',
  refund_pending: 'info',
  refunded: 'neutral',
}

/**
 * @description Chip tone + label for the time-until-delivery/pickup chip.
 * Unlike order status, this is always colored — it's the one place color is
 * meant to draw the eye, since it tells staff how much time is left:
 * red (under 1h or overdue), yellow/orange (under 2h), blue (more than 2h).
 */
const URGENCY_CHIP: Record<OrderUrgency, { label: string; tone: ChipTone }> = {
  late: { label: 'Late', tone: 'destructive' },
  dueSoon: { label: 'Due soon', tone: 'warning' },
  onTrack: { label: 'On track', tone: 'info' },
}

/**
 * @description Options helper: order statuses for editing.
 */
const ORDER_STATUS_OPTIONS: { id: OrderStatus; label: string }[] = [
  { id: 'pending_verification', label: STATUS_LABELS.pending_verification },
  { id: 'confirmed', label: STATUS_LABELS.confirmed },
  { id: 'processing', label: STATUS_LABELS.processing },
  { id: 'delivering', label: STATUS_LABELS.delivering },
  { id: 'delivered', label: STATUS_LABELS.delivered },
  { id: 'cancelled', label: STATUS_LABELS.cancelled },
  { id: 'failed', label: STATUS_LABELS.failed },
]

/**
 * @description Options helper: order source for editing.
 */
const ORDER_SOURCE_OPTIONS: { id: OrderSource; label: string }[] = [
  { id: 'whatsapp', label: SOURCE_LABELS.whatsapp },
  { id: 'walk_in', label: SOURCE_LABELS.walk_in },
  { id: 'customer_app', label: SOURCE_LABELS.customer_app },
]

/**
 * @description Options helper: fulfillment types for editing.
 */
const FULFILLMENT_OPTIONS: { id: OrderFulfillment; label: string }[] = [
  { id: 'delivery', label: 'Delivery' },
  { id: 'pickup', label: 'Pickup' },
]

/**
 * @description Options helper: payment statuses for editing.
 */
const PAYMENT_STATUS_OPTIONS: { id: PaymentStatus; label: string }[] = [
  { id: 'unpaid', label: PAYMENT_STATUS_LABELS.unpaid },
  { id: 'partial', label: PAYMENT_STATUS_LABELS.partial },
  { id: 'paid', label: PAYMENT_STATUS_LABELS.paid },
  { id: 'refund_pending', label: PAYMENT_STATUS_LABELS.refund_pending },
  { id: 'refunded', label: PAYMENT_STATUS_LABELS.refunded },
]

/**
 * @description Options for the mobile sort-by dropdown, combining column + direction
 * into a single selectable value (desktop uses clickable column headers instead).
 */
const MOBILE_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'eta:asc', label: 'Time: soonest first' },
  { value: 'eta:desc', label: 'Time: latest first' },
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'order:asc', label: 'Customer A → Z' },
  { value: 'order:desc', label: 'Customer Z → A' },
  { value: 'status:asc', label: 'Status A → Z' },
  { value: 'total:desc', label: 'Total: High → Low' },
  { value: 'total:asc', label: 'Total: Low → High' },
  { value: 'source:asc', label: 'Source A → Z' },
  { value: 'fulfillment:asc', label: 'Fulfillment A → Z' },
  { value: 'florist:asc', label: 'Florist A → Z' },
]

/**
 * @description Options for the status dropdown filter (Layer 2 filter).
 */
const STATUS_FILTER_OPTIONS: { id: OrderStatusFilter; label: string }[] = [
  { id: 'all', label: 'All statuses' },
  { id: 'pending_verification', label: 'Pending verification' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'processing', label: 'Processing' },
  { id: 'delivering', label: 'Delivering' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'failed', label: 'Failed' },
]

/**
 * @description UI-only high-level status groups for scanning and filtering.
 * Backend statuses remain unchanged; this is purely a visual / UX abstraction.
 *
 * Conceptual mapping:
 * - Active workflow: Pending Verification, Confirmed, Processing
 * - Delivery stage: Delivering
 * - Completed: Delivered
 * - Exceptions: Cancelled, Failed
 */
type UiStatusGroup =
  | 'active_workflow'
  | 'delivery_stage'
  | 'completed'
  | 'exceptions'

/**
 * @description Human-facing labels for the UI status groups.
 */
const STATUS_GROUP_LABELS: Record<UiStatusGroup, string> = {
  active_workflow: 'Active workflow',
  delivery_stage: 'Delivery stage',
  completed: 'Completed',
  exceptions: 'Exceptions',
}

/**
 * @description Mapping from backend statuses into UI status groups.
 * This does not modify the underlying status values.
 */
const STATUS_GROUP_FROM_STATUS: Record<OrderStatus, UiStatusGroup> = {
  pending_verification: 'active_workflow',
  confirmed: 'active_workflow',
  processing: 'active_workflow',
  delivering: 'delivery_stage',
  delivered: 'completed',
  cancelled: 'exceptions',
  failed: 'exceptions',
}

/**
 * @description Options for the UI status group filter (Layer 3 filter).
 */
const STATUS_GROUP_FILTER_OPTIONS: { id: UiStatusGroup | 'all'; label: string }[] =
  [
    { id: 'all', label: 'All states' },
    { id: 'active_workflow', label: STATUS_GROUP_LABELS.active_workflow },
    { id: 'delivery_stage', label: STATUS_GROUP_LABELS.delivery_stage },
    { id: 'completed', label: STATUS_GROUP_LABELS.completed },
    { id: 'exceptions', label: STATUS_GROUP_LABELS.exceptions },
  ]

/**
 * @description Columns the orders list can be sorted by. Available on every
 * scope/tab (Active and Completed) since they share this component.
 */
export type OrderSortKey =
  | 'order'
  | 'source'
  | 'fulfillment'
  | 'status'
  | 'florist'
  | 'total'
  | 'createdAt'
  | 'eta'

/**
 * @description Sort direction for the currently selected column.
 */
export type SortDirection = 'asc' | 'desc'

/**
 * @description Attempts to parse a createdAtLabel (e.g. "12 Apr 2026 · 10:15")
 * into a timestamp for chronological sorting. Falls back to 0 (oldest) when
 * the label can't be parsed, so unparsable rows sort last in "newest first".
 */
const getCreatedAtTimestamp = (label: string): number => {
  const cleaned = label.replace('·', '').trim()
  const parsed = new Date(cleaned)
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime()
}

const getLocalDateString = (date: Date): string => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

const parseOrderDateString = (order: OrderTableRow): string | undefined => {
  if (order.etaDate) return order.etaDate
  if (!order.etaLabel) return undefined

  const lower = order.etaLabel.toLowerCase()
  const today = new Date()

  if (lower.includes('today')) return getLocalDateString(today)
  if (lower.includes('tomorrow')) return getLocalDateString(addDays(today, 1))

  const match = order.etaLabel.match(/(\d{1,2})\s+([a-zA-Z]{3})\s+(\d{4})/)
  if (!match) return undefined

  const day = Number(match[1])
  const year = Number(match[3])
  const months: Record<string, number> = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    mei: 4,
    jun: 5,
    jul: 6,
    ags: 7,
    aug: 7,
    sep: 8,
    okt: 9,
    oct: 9,
    nov: 10,
    des: 11,
    dec: 11,
  }
  const month = months[match[2].toLowerCase().substring(0, 3)]
  if (month === undefined) return undefined

  return getLocalDateString(new Date(year, month, day))
}

const getOrderTimeString = (order: OrderTableRow): string => {
  const match = order.etaLabel?.match(/(\d{1,2})[:.](\d{2})/)
  if (!match) return ''
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

const getOrderDateTime = (order: OrderTableRow): Date | null => {
  const dateString = parseOrderDateString(order)
  if (!dateString) return null

  const [year, month, day] = dateString.split('-').map(Number)
  const [hour = 0, minute = 0] = getOrderTimeString(order)
    .split(':')
    .map(Number)
  return new Date(year, month - 1, day, hour, minute, 0, 0)
}

const isFutureOrder = (order: OrderTableRow): boolean => {
  const orderDate = getOrderDateTime(order)
  if (!orderDate) return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const compareDate = new Date(orderDate)
  compareDate.setHours(0, 0, 0, 0)
  return compareDate > today
}

/**
 * @description Resolves a comparable timestamp for an order's ETA label, for
 * sorting by "soonest due first". Orders with no parseable ETA sort to the
 * very end (treated as +Infinity) rather than the beginning.
 */
const getEtaTimestamp = (order: OrderTableRow): number => {
  const eta = getOrderDateTime(order) ?? getEtaDateFromLabel(order.etaLabel ?? null)
  return eta ? eta.getTime() : Number.POSITIVE_INFINITY
}

/**
 * @description Compares two orders by the given sort key, ascending. Callers
 * flip the sign for descending order.
 */
const compareOrders = (
  a: OrderTableRow,
  b: OrderTableRow,
  key: OrderSortKey,
): number => {
  switch (key) {
    case 'order':
      return getOrderDisplayLabel(a).localeCompare(getOrderDisplayLabel(b))
    case 'source':
      return SOURCE_LABELS[a.source].localeCompare(SOURCE_LABELS[b.source])
    case 'fulfillment':
      return a.fulfillment.localeCompare(b.fulfillment)
    case 'status':
      return STATUS_LABELS[a.status].localeCompare(STATUS_LABELS[b.status])
    case 'florist':
      return (a.florist ?? '').localeCompare(b.florist ?? '')
    case 'total':
      return a.totalIdr - b.totalIdr
    case 'createdAt':
      return (
        getCreatedAtTimestamp(a.createdAtLabel) -
        getCreatedAtTimestamp(b.createdAtLabel)
      )
    case 'eta':
      return getEtaTimestamp(a) - getEtaTimestamp(b)
    default:
      return 0
  }
}

/**
 * @description Sorts a list of orders by the given key/direction without
 * mutating the input array.
 */
const sortOrders = (
  orders: OrderTableRow[],
  key: OrderSortKey,
  direction: SortDirection,
): OrderTableRow[] => {
  const sorted = [...orders].sort((a, b) => compareOrders(a, b, key))
  return direction === 'asc' ? sorted : sorted.reverse()
}

/**
 * @description Builds the combined "(Customer Name) - (Product Name) (Order No)"
 * label used everywhere an order needs a single, human-friendly identity
 * instead of separate Order / Customer columns.
 */
export const getOrderDisplayLabel = (order: OrderTableRow): string => {
  const product = order.productName?.trim() || 'Order'
  return `${order.customerName} - ${product} (${order.orderNumber})`
}

/**
 * @description Returns the "next" status along the main happy-path lifecycle.
 */
const getNextStatus = (status: OrderStatus): OrderStatus | null => {
  if (status === 'pending_verification') return 'confirmed'
  if (status === 'confirmed') return 'processing'
  if (status === 'processing') return 'delivering'
  if (status === 'delivering') return 'delivered'
  // delivered, cancelled, failed are terminal for this simple demo.
  return null
}

/**
 * @description Returns a list of orders filtered by high-level scope.
 * Conceptually:
 * - Active: all non-terminal statuses.
 * - Completed: delivered, cancelled, failed.
 * Any legacy scope other than "completed" is treated as "active".
 */
const filterOrdersByScope = (
  scope: OrdersSubTabId,
  orders: OrderTableRow[],
  dateRange?: DateRange,
): OrderTableRow[] => {
  const today = new Date()
  const todayStr = getLocalDateString(today)

  const tomorrowStr = getLocalDateString(addDays(today, 1))

  return orders.filter((order) => {
    const orderDateStr = parseOrderDateString(order)

    if (!orderDateStr) return false

    if (scope === 'today') {
      return orderDateStr === todayStr
    }

    if (scope === 'tomorrow') {
      return orderDateStr === tomorrowStr
    }

    if (scope === 'custom') {
      if (!dateRange || (!dateRange.from && !dateRange.to)) return true

      const [y, m, d] = orderDateStr.split('-').map(Number)
      const orderDate = new Date(y, m - 1, d)

      if (dateRange.from) {
        const fromCompare = new Date(dateRange.from)
        fromCompare.setHours(0, 0, 0, 0)
        if (orderDate < fromCompare) return false
      }

      if (dateRange.to) {
        const toCompare = new Date(dateRange.to)
        toCompare.setHours(23, 59, 59, 999)
        if (orderDate > toCompare) return false
      }

      return true
    }

    return true
  })
}

/**
 * @description Urgency/priority buckets used to surface time sensitivity in the list.
 * This is a coarse, UI-only indicator for faster scanning.
 */
export type OrderUrgency = 'late' | 'dueSoon' | 'onTrack'

/**
 * @description Display labels for urgency/priority buckets.
 */
export const URGENCY_LABELS: Record<OrderUrgency, string> = {
  late: 'Late',
  dueSoon: 'Due soon',
  onTrack: 'On track',
}

/**
 * @description Attempts to derive an ETA Date from an order's ETA-like label.
 * Interprets the first "HH:MM" pattern in the label as a time today.
 */
const getEtaDateFromLabel = (etaLabel?: string | null): Date | null => {
  if (!etaLabel) return null

  const match = etaLabel.match(/(\d{1,2})[:.](\d{2})/)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null
  }

  const eta = new Date()
  eta.setHours(hours, minutes, 0, 0)
  return eta
}

/**
 * @description Derives a time-until-delivery/pickup bucket for the order,
 * used to color the time chip:
 * - Late (red): ETA has passed, ETA is under 1 hour away, or the order is a
 *   terminal exception (cancelled/failed).
 * - Due soon (yellow): ETA is between 1 and 2 hours away.
 * - On track (blue): ETA is more than 2 hours away, or no ETA is available.
 */
export const getOrderUrgency = (order: OrderTableRow): OrderUrgency => {
  // Exceptions are always treated as late from an operational perspective.
  if (order.status === 'failed' || order.status === 'cancelled') {
    return 'late'
  }

  const eta = getOrderDateTime(order) ?? getEtaDateFromLabel(order.etaLabel ?? null)
  if (!eta) {
    return 'onTrack'
  }

  const now = new Date()
  const diffMs = eta.getTime() - now.getTime()

  const oneHourMs = 60 * 60 * 1000
  if (diffMs <= oneHourMs) {
    return 'late'
  }

  const twoHoursMs = 2 * oneHourMs
  if (diffMs <= twoHoursMs) {
    return 'dueSoon'
  }

  return 'onTrack'
}

/**
 * @description Local editable draft for order details inside the detail panel.
 */
interface OrderEditDraft {
  customerName: string
  productName: string
  florist: string
  source: OrderSource
  fulfillment: OrderFulfillment
  status: OrderStatus
  paymentStatus: PaymentStatus
  totalIdrText: string
  etaDate: string
  etaTime: string
  internalNote: string
}

/**
 * @description Builds a local editable draft from a full order row.
 */
const buildDraftFromOrder = (order: OrderTableRow): OrderEditDraft => ({
  customerName: order.customerName,
  productName: order.productName ?? '',
  florist: order.florist ?? '',
  source: order.source,
  fulfillment: order.fulfillment,
  status: order.status,
  paymentStatus: order.paymentStatus,
  totalIdrText: order.totalIdr.toString(),
  etaDate: parseOrderDateString(order) ?? '',
  etaTime: getOrderTimeString(order),
  internalNote: order.internalNote ?? '',
})

const formatOrderEtaLabel = (
  fulfillment: OrderFulfillment,
  etaDate: string,
  etaTime: string,
): string | undefined => {
  if (!etaDate && !etaTime) return undefined

  const today = new Date()
  const todayStr = getLocalDateString(today)
  const tomorrowStr = getLocalDateString(addDays(today, 1))

  let dateLabel = etaDate
  if (etaDate === todayStr) {
    dateLabel = fulfillment === 'delivery' ? 'Today' : 'Pickup today'
  } else if (etaDate === tomorrowStr) {
    dateLabel = fulfillment === 'delivery' ? 'Tomorrow' : 'Pickup tomorrow'
  } else if (etaDate) {
    const [year, month, day] = etaDate.split('-').map(Number)
    dateLabel = new Date(year, month - 1, day).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } else {
    dateLabel = fulfillment === 'delivery' ? 'Delivery' : 'Pickup'
  }

  return etaTime ? `${dateLabel} · ${etaTime}` : dateLabel
}

/**
 * @description Formats a numeric-like string into IDR-style text (e.g. 350000 → "350.000").
 */
const formatIdrText = (raw: string): string => {
  const numeric = raw.replace(/[^\d]/g, '')
  if (!numeric) return ''
  const formatter = new Intl.NumberFormat('id-ID')
  return formatter.format(Number.parseInt(numeric, 10))
}

/**
 * @description Clickable column header used in the desktop table to drive sorting.
 * Shows an up/down caret when the column is the active sort key, and toggles
 * direction on repeated clicks (handled by the parent's onSort callback).
 */
const SortableHeader: FC<{
  label: string
  sortKey: OrderSortKey
  activeKey: OrderSortKey
  direction: SortDirection
  onSort: (key: OrderSortKey) => void
  align?: 'left' | 'right'
}> = ({ label, sortKey, activeKey, direction, onSort, align = 'left' }) => {
  const isActive = sortKey === activeKey
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`flex items-center gap-1 text-[11px] font-semibold tracking-[0.12em] outline-none transition hover:text-foreground ${
        isActive ? 'text-foreground' : 'text-muted-foreground'
      } ${align === 'right' ? 'justify-end text-right' : 'text-left'}`}
      aria-label={`Sort by ${label}`}
    >
      <span>{label}</span>
      <span className="text-[11px]">
        {isActive ? (direction === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    </button>
  )
}

/**
 * @description Stable, shared empty-array reference used as a selector fallback.
 * IMPORTANT: never inline `?? []` in a zustand selector — a fresh array on
 * every call is a *new reference* each render, which makes React's
 * useSyncExternalStore think the store snapshot changed every time, causing
 * an infinite render loop ("Maximum update depth exceeded"). Using one
 * shared constant reference fixes that.
 */
const EMPTY_ACTIVITIES: OrderActivityEvent[] = []

/**
 * @description Lightweight panel for showing and editing full order details when a row/card is clicked.
 * Acts as the Admin Control Center for a single order:
 * - Critical summary (ID, status, urgency, customer).
 * - Fulfillment, payment, and operational notes.
 * - Activity timeline with timestamp and actor.
 * All updates go through the shared runtime store so the TV Dashboard stays in sync.
 */
const OrderDetailsPanel: FC<{
  order: OrderTableRow
  onClose: () => void
  formatter: Intl.NumberFormat
}> = ({ order, onClose, formatter }) => {
  const [isEditing, setIsEditing] = useState(false)
  /**
   * @description Controls whether full detail sections are visible (especially on mobile).
   */
  const [showFull, setShowFull] = useState(false)
  const [draft, setDraft] = useState<OrderEditDraft>(() =>
    buildDraftFromOrder(order),
  )

  const updateOrder = useOrderRuntimeStore((state) => state.updateOrder)
  const activities = useOrderRuntimeStore(
    (state) => state.activities[order.orderNumber] ?? EMPTY_ACTIVITIES,
  )
  const addActivity = useOrderRuntimeStore((state) => state.addActivity)
  const currentUserName = useUserStore((state) => state.name)

  /**
   * @description Syncs local draft when a different order is opened.
   */
  useEffect(() => {
    setIsEditing(false)
    setShowFull(false)
    setDraft(buildDraftFromOrder(order))
  }, [order.orderNumber])

  const nextStatus = getNextStatus(order.status)
  const urgency = getOrderUrgency(order)
  const StatusIcon = STATUS_ICONS[order.status]

  // This panel is only mounted while an order is selected, so it's always
  // "open" for as long as it exists — Escape should close it right away.
  useDismissableModal(true, onClose)

  /**
   * @description Handles field changes inside the edit form.
   */
  const handleDraftChange = <K extends keyof OrderEditDraft>(
    field: K,
    value: OrderEditDraft[K],
  ) => {
    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  /**
   * @description Normalizes a user-entered IDR-like string into a numeric value.
   */
  const parseIdr = (raw: string, fallback: number): number => {
    const numeric = raw.replace(/[^\d]/g, '')
    if (!numeric) return fallback
    const parsed = Number.parseInt(numeric, 10)
    if (Number.isNaN(parsed)) return fallback
    return parsed
  }

  /**
   * @description Saves edited fields back into the main Orders store (for domain logic
   * and other views) and uses the runtime store only for UI-only fields.
   */
  const handleSaveChanges = () => {
    const total = parseIdr(draft.totalIdrText, order.totalIdr)
    const etaLabel = formatOrderEtaLabel(
      draft.fulfillment,
      draft.etaDate,
      draft.etaTime,
    )

    const ordersApi = useOrdersStore.getState()

    const statusChanged = draft.status !== order.status
    const floristChanged = draft.florist !== (order.florist ?? '')
    const paymentStatusChanged = draft.paymentStatus !== order.paymentStatus
    const totalChanged = total !== order.totalIdr

    // Push core changes into the main Orders store so all dashboards see updates.
    if (statusChanged) {
      ordersApi.updateOrderStatus(order.orderNumber, draft.status)
    }

    if (floristChanged) {
      ordersApi.assignFlorist(
        order.orderNumber,
        draft.florist.trim() ? draft.florist.trim() : undefined,
      )
    }

    if (paymentStatusChanged || totalChanged) {
      ordersApi.updatePayment({
        orderNumber: order.orderNumber,
        paymentStatus: draft.paymentStatus,
        totalIdr: totalChanged ? total : undefined,
      })
    }

    // Runtime patch layer is used for fields not yet modeled by dedicated store methods
    // (e.g. etaLabel, internalNote, or interim edits).
    const patch: Partial<OrderTableRow> = {
      customerName: draft.customerName.trim() || order.customerName,
      productName: draft.productName.trim() || undefined,
      florist: draft.florist.trim() || undefined,
      source: draft.source,
      fulfillment: draft.fulfillment,
      status: draft.status,
      paymentStatus: draft.paymentStatus,
      totalIdr: total,
      etaDate: draft.etaDate || undefined,
      etaLabel,
      internalNote: draft.internalNote.trim() || undefined,
    }

    updateOrder(order.orderNumber, patch)

    const changeMessages: string[] = []

    if (statusChanged) {
      changeMessages.push(
        `Status → ${STATUS_LABELS[draft.status]} (was ${STATUS_LABELS[order.status]})`,
      )
    }
    if (paymentStatusChanged) {
      changeMessages.push(
        `Payment → ${PAYMENT_STATUS_LABELS[draft.paymentStatus]} (was ${
          PAYMENT_STATUS_LABELS[order.paymentStatus]
        })`,
      )
    }
    if (floristChanged) {
      changeMessages.push(
        draft.florist
          ? `Florist assigned → ${draft.florist}`
          : 'Florist unassigned',
      )
    }

    if (changeMessages.length > 0) {
      addActivity(order.orderNumber, {
        kind: 'status',
        description: changeMessages.join(' · '),
        actor: currentUserName,
      })
    }

    setIsEditing(false)
  }

  /**
   * @description Moves the order to its next lifecycle status, if any, and logs an activity event.
   */
  const handleMoveToNextStatus = () => {
    if (!nextStatus) return
    updateOrder(order.orderNumber, { status: nextStatus })
    addActivity(order.orderNumber, {
      kind: 'status',
      description: `Status advanced to ${STATUS_LABELS[nextStatus]}`,
      actor: currentUserName,
    })
  }

  /**
   * @description Formats an activity timestamp for timeline display.
   */
  const formatActivityTime = (event: OrderActivityEvent): string => {
    const date = new Date(event.at)
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${order.orderNumber} details`}
        onClick={(event) => event.stopPropagation()}
        className="animate-sheet-up relative flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-[24px] bg-card p-4 shadow-ios-lg ring-1 ring-border/70 sm:max-h-[84vh] sm:rounded-[22px] sm:p-5"
      >
        {/* Critical summary */}
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground/70">
              Order
            </p>
            <h2 className="text-xl font-semibold leading-tight tracking-tight text-foreground sm:text-2xl">
              {order.customerName}
            </h2>
            <p className="text-sm text-foreground sm:text-[15px]">
              <span className="font-semibold">
                {order.productName?.trim() || 'Order'}
              </span>{' '}
              <span className="text-muted-foreground">
                - {order.orderNumber}
              </span>
            </p>
            <p className="text-xs text-muted-foreground sm:text-[13px]">
              {order.branch} · {order.createdAtLabel}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Time-until-delivery/pickup indicator: always colored
                (red under 1h/overdue, yellow under 2h, blue beyond that) so
                it's the one thing here meant to draw the eye. */}
            <StatusChip tone={URGENCY_CHIP[urgency].tone} className="hidden sm:inline-flex">
              {order.etaLabel ?? URGENCY_CHIP[urgency].label}
            </StatusChip>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-white shadow-ios-sm transition hover:bg-foreground/90"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit details
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border transition hover:bg-muted hover:text-foreground/90"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <div className="mt-1 flex-1 overflow-y-auto text-[13px] text-foreground/90 sm:text-sm">
          {/* Desktop: genuine two-column layout instead of a shrunk mobile
              stack — status/customer/product/florist/etc. on the left,
              Activity timeline on the right, since there's unused width in
              the centered modal at sm: today. Mobile stays single column. */}
          <div className="space-y-3 sm:grid sm:grid-cols-5 sm:items-start sm:gap-4 sm:space-y-0">
          <div className="space-y-3 sm:col-span-3">
          {/* Status + payment (business-critical strip): two StatusChips for
              the two actual statuses, plus the price as plain bold text —
              it isn't a status, so it doesn't need a pill around it. */}
          <section className="flex flex-wrap items-center gap-2 rounded-2xl bg-muted/70 px-3 py-2.5 ring-1 ring-border/60">
            {!isEditing ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-foreground/90">
                  <StatusIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="text-[13px] font-medium">
                    {STATUS_LABELS[order.status]}
                  </span>
                </span>
                <StatusChip tone={PAYMENT_CHIP_TONE[order.paymentStatus]}>
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                </StatusChip>
                <span className="ml-auto text-[13px] font-bold text-foreground">
                  Rp {formatter.format(order.totalIdr)}
                </span>
              </>
            ) : (
              <div className="flex w-full flex-wrap items-center gap-2">
                <div className="flex min-w-[7rem] flex-1 flex-col gap-1">
                  <label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Status
                  </label>
                  <Select
                    value={draft.status}
                    onValueChange={(value) =>
                      handleDraftChange(
                        'status',
                        value as OrderStatus,
                      )
                    }
                  >
                    <SelectTrigger className="h-9 rounded-[10px] border border-border bg-card px-3 text-xs shadow-none sm:text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                    {ORDER_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex min-w-[7rem] flex-1 flex-col gap-1">
                  <label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Payment status
                  </label>
                  <Select
                    value={draft.paymentStatus}
                    onValueChange={(value) =>
                      handleDraftChange(
                        'paymentStatus',
                        value as PaymentStatus,
                      )
                    }
                  >
                    <SelectTrigger className="h-9 rounded-[10px] border border-border bg-card px-3 text-xs shadow-none sm:text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                    {PAYMENT_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </section>

          {/* Customer, product & florist */}
          <section className="grid grid-cols-1 gap-3 rounded-2xl bg-card px-3 py-3 ring-1 ring-border/70 sm:grid-cols-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                Customer
              </p>
              {!isEditing ? (
                <div className="flex items-center gap-1.5 text-foreground/90">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                    <User className="h-3 w-3" />
                  </span>
                  <span className="truncate text-[13px] font-medium sm:text-sm">
                    {order.customerName}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                    <User className="h-3 w-3" />
                  </span>
                  <input
                    type="text"
                    value={draft.customerName}
                    onChange={(event) =>
                      handleDraftChange('customerName', event.target.value)
                    }
                    className="h-9 flex-1 rounded-[10px] border border-border bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15 sm:text-[13px]"
                    placeholder="Customer name"
                  />
                </div>
              )}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                Product
              </p>
              {!isEditing ? (
                <p className="text-[13px] text-foreground/90 sm:text-sm">
                  {order.productName?.trim() || (
                    <span className="text-muted-foreground/70">Not set</span>
                  )}
                </p>
              ) : (
                <input
                  type="text"
                  value={draft.productName}
                  onChange={(event) =>
                    handleDraftChange('productName', event.target.value)
                  }
                  className="h-9 w-full rounded-[10px] border border-border bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15 sm:text-[13px]"
                  placeholder="Product / item name"
                />
              )}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                Florist
              </p>
              {!isEditing ? (
                <p className="text-[13px] text-foreground/90 sm:text-sm">
                  {order.florist ?? (
                    <span className="text-muted-foreground/70">Not assigned</span>
                  )}
                </p>
              ) : (
                <input
                  type="text"
                  value={draft.florist}
                  onChange={(event) =>
                    handleDraftChange('florist', event.target.value)
                  }
                  className="h-9 w-full rounded-[10px] border border-border bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15 sm:text-[13px]"
                  placeholder="Florist name (optional)"
                />
              )}
            </div>
          </section>

          {/* Source, fulfillment, timing (collapsed by default on mobile) */}
          {(isEditing || showFull) && (
            <section className="grid grid-cols-1 gap-3 rounded-2xl bg-card px-3 py-3 ring-1 ring-border/70 sm:grid-cols-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                  Source
                </p>
                {!isEditing ? (
                  <div className="flex items-center gap-1.5 text-foreground/90">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                      {order.source === 'whatsapp' ? (
                        <MessageCircle className="h-3 w-3" />
                      ) : (
                        <Smartphone className="h-3 w-3" />
                      )}
                    </span>
                    <span className="truncate text-xs sm:text-[13px]">
                      {SOURCE_LABELS[order.source]}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-foreground/90">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                      {draft.source === 'whatsapp' ? (
                        <MessageCircle className="h-3 w-3" />
                      ) : (
                        <Smartphone className="h-3 w-3" />
                      )}
                    </span>
                    <Select
                      value={draft.source}
                      onValueChange={(value) =>
                        handleDraftChange(
                          'source',
                          value as OrderSource,
                        )
                      }
                    >
                      <SelectTrigger className="h-9 flex-1 rounded-[10px] border border-border bg-background px-3 text-xs shadow-none sm:text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                      {ORDER_SOURCE_OPTIONS.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                  Fulfillment
                </p>
                {!isEditing ? (
                  <div className="flex items-center gap-1.5 text-foreground/90">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                      {order.fulfillment === 'delivery' ? (
                        <Truck className="h-3 w-3" />
                      ) : (
                        <MapPin className="h-3 w-3" />
                      )}
                    </span>
                    <span className="text-[13px] font-medium">
                      {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-foreground/90">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                      {draft.fulfillment === 'delivery' ? (
                        <Truck className="h-3 w-3" />
                      ) : (
                        <MapPin className="h-3 w-3" />
                      )}
                    </span>
                    <Select
                      value={draft.fulfillment}
                      onValueChange={(value) =>
                        handleDraftChange(
                          'fulfillment',
                          value as OrderFulfillment,
                        )
                      }
                    >
                      <SelectTrigger className="h-9 flex-1 rounded-[10px] border border-border bg-background px-3 text-xs shadow-none sm:text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                      {FULFILLMENT_OPTIONS.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                  {draft.fulfillment === 'delivery' ? 'Delivery schedule' : 'Pickup schedule'}
                </p>
                {!isEditing ? (
                  <div className="flex items-center gap-1.5 text-foreground/90">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground/70">
                      <Clock className="h-3 w-3" />
                    </span>
                    <span className="text-xs sm:text-[13px]">
                      {order.etaLabel ?? '—'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[12px] font-medium text-muted-foreground">
                        Date
                      </span>
                      <DatePickerField
                        value={draft.etaDate}
                        onChange={(value) =>
                          handleDraftChange('etaDate', value)
                        }
                        className="h-10 text-[13px]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[12px] font-medium text-muted-foreground">
                        Time
                      </span>
                      <TimeSelectField
                        value={draft.etaTime}
                        onChange={(value) =>
                          handleDraftChange('etaTime', value)
                        }
                        className="h-10 text-[13px]"
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Financial summary */}
          {(isEditing || showFull) && (
            <section className="space-y-2 rounded-2xl bg-card px-3 py-3 ring-1 ring-border/70">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                Financial summary
              </p>
              <div className="flex items-center justify-between gap-3 text-sm sm:text-sm">
                <span className="text-muted-foreground">Order total</span>
                {!isEditing ? (
                  <span className="font-semibold text-foreground">
                    Rp {formatter.format(order.totalIdr)}
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground sm:text-[13px]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={draft.totalIdrText}
                      onChange={(event) =>
                        handleDraftChange(
                          'totalIdrText',
                          formatIdrText(event.target.value),
                        )
                      }
                      className="h-9 w-32 rounded-[10px] border border-border bg-background px-3 text-right text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15 sm:text-[13px]"
                      placeholder="0"
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Operational note */}
          {(isEditing || showFull) && (
            <section className="rounded-2xl bg-muted px-3 py-2">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                  Operational note
                </p>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline sm:text-[12px]"
                  >
                    Edit details
                  </button>
                )}
              </div>

              {!isEditing ? (
                <p className="mt-0.5 text-[13px] text-foreground/90 sm:text-sm">
                  {order.internalNote ?? 'No internal note for this order yet.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  <textarea
                    value={draft.internalNote}
                    onChange={(event) =>
                      handleDraftChange('internalNote', event.target.value)
                    }
                    className="min-h-[64px] w-full rounded-2xl border border-border bg-card px-3 py-2 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15 sm:text-sm"
                    placeholder="Add florist instructions, customer context, or follow-ups."
                  />
                </div>
              )}
            </section>
          )}

          </div>

          {/* Activity timeline: right column on desktop */}
          <section className="space-y-1 rounded-2xl bg-card px-3 py-2 ring-1 ring-border sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                Activity timeline
              </p>
            </div>
            <div className="mt-1 space-y-1.5 text-[13px] text-foreground/90">
              {/* System-created base event */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-foreground">Order created</p>
                  <p className="text-[12px] text-muted-foreground">
                    System · {order.createdAtLabel}
                  </p>
                </div>
              </div>
              {activities.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">
                  No manual updates recorded yet.
                </p>
              ) : (
                activities.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {event.description}
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {event.actor} · {formatActivityTime(event)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          </div>

          {/* Compact mobile: "Show more" */}
          {!isEditing && !showFull && (
            <div className="mt-1 flex justify-center">
              <button
                type="button"
                onClick={() => setShowFull(true)}
                className="cursor-pointer rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-white shadow-ios-sm transition hover:bg-foreground/90 sm:text-xs"
              >
                Show full details
              </button>
            </div>
          )}

          {/* Actions: sticky so a long timeline can't push Close / Next status
              off-screen on mobile. */}
          <section className="sticky bottom-0 z-10 mt-1 flex flex-col gap-2 border-t border-border/70 bg-card pb-1 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false)
                    setDraft(buildDraftFromOrder(order))
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-medium text-muted-foreground transition hover:bg-muted sm:text-xs"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              {isEditing && (
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-foreground px-6 text-sm font-medium text-white shadow-ios-sm transition hover:bg-foreground/90 sm:text-xs"
                >
                  Save changes
                </button>
              )}
              {!isEditing && nextStatus && (
                <button
                  type="button"
                  onClick={handleMoveToNextStatus}
                  className="inline-flex cursor-pointer items-center justify-center rounded-full bg-primary px-5 py-1.5 text-sm font-medium text-white shadow-ios-sm transition hover:bg-primary sm:text-xs"
                >
                  Next status: {STATUS_LABELS[nextStatus]}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

/**
 * @description Primary orders view with:
 * - Layer 1: Active / Completed (via activeScope).
 * - Layer 2: Combined search + status dropdown.
 * - Layer 3: UI-only status group filter for simplified scanning.
 * Includes a desktop table, mobile card layout, and click-to-open order details.
 * Order changes are written to a shared runtime store so other views (e.g. TV Dashboard)
 * see live updates.
 */
export const OrdersTableView: FC<OrdersTableViewProps> = ({
  activeScope,
  activeBranch,
  dateRange,
}) => {
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<OrderTableRow | null>(null)
  /**
   * @description UI-only status group filter to visually cluster backend statuses.
   */
  const [statusGroupFilter, setStatusGroupFilter] = useState<
    UiStatusGroup | 'all'
  >('active_workflow')

  /**
   * @description Current sort column + direction for the orders list.
   * Applies to both the desktop table and the mobile card list, and works
   * the same way on every scope/tab (Active and Completed) since both
   * render through this same component.
   */
  const [sortKey, setSortKey] = useState<OrderSortKey>('eta')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  /**
   * @description Toggles sorting by a given column: clicking the same column
   * flips direction, clicking a new column starts it in a sensible default
   * direction (text columns ascending, numeric/date columns descending).
   */
  const handleSortChange = (key: OrderSortKey) => {
    if (key === sortKey) {
      setSortDirection((previous) => (previous === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDirection(key === 'total' || key === 'createdAt' ? 'desc' : 'asc')
  }

  const localOrders = useOrdersStore((state) => state.orders)
  const patches = useOrderRuntimeStore((state) => state.patches)

  /**
   * @description Merges the live orders store with the static demo dataset,
   * de-duplicated by orderNumber (live store entries win on conflict).
   * NOTE: MOCK_ORDERS_TABLE and the store's INITIAL_ORDERS both contain a
   * couple of overlapping order numbers (e.g. KDM-2026-0142). Without this
   * dedupe step, two different row objects would share the same React `key`,
   * which made row clicks behave unpredictably (wrong/duplicate details
   * panel, or clicks seeming to do nothing).
   */
  const baseOrders = useMemo<OrderTableRow[]>(() => {
    const byOrderNumber = new Map<string, OrderTableRow>()
    ;[...MOCK_ORDERS_TABLE, ...localOrders].forEach((order) => {
      byOrderNumber.set(order.orderNumber, order)
    })
    return Array.from(byOrderNumber.values())
  }, [localOrders])

  /**
   * @description Applies any runtime patches on top of base orders.
   */
  const allOrders: OrderTableRow[] = baseOrders.map((order) => {
    const patch = patches[order.orderNumber]
    return patch ? { ...order, ...patch } : order
  })

  /**
   * @description Scope orders to the active branch first, same as every
   * other tab and the ActiveOrdersList dashboard widget (bug 1.1 fix).
   */
  const branchOrders = allOrders.filter(
    (order) => order.branch === activeBranch,
  )

  const scopedOrders = filterOrdersByScope(activeScope, branchOrders, dateRange)

  const displayedOrders = scopedOrders.filter((order) => {
    const group = STATUS_GROUP_FROM_STATUS[order.status]
    const matchesGroup =
      statusGroupFilter === 'all' || group === statusGroupFilter

    const matchesStatus =
      statusFilter === 'all' || order.status === statusFilter

    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return matchesGroup && matchesStatus
    }

    const haystack = `${order.orderNumber} ${order.customerName} ${
      order.productName ?? ''
    } ${order.branch ?? ''}`
      .toLowerCase()
      .trim()

    const matchesSearch = haystack.includes(query)
    return matchesGroup && matchesStatus && matchesSearch
  })

  const sortedOrders = sortOrders(displayedOrders, sortKey, sortDirection)

  const formatter = new Intl.NumberFormat('id-ID')

  /**
   * @description Opens the detail panel for a specific order.
   */
  const handleOpenDetails = (order: OrderTableRow) => {
    setSelectedOrder(order)
  }

  /**
   * @description Closes the order details panel.
   */
  const handleCloseDetails = () => {
    setSelectedOrder(null)
  }

  const scopeLabel =
    activeScope === 'today'
      ? "Today's orders"
      : activeScope === 'tomorrow'
        ? "Tomorrow's orders"
        : 'Custom date orders'

  return (
    <section aria-label="Orders list" className="space-y-3">
      {/* Layer 1 summary + Layer 2 + Layer 3 filters */}
      <div className="rounded-[8px] bg-card p-3 shadow-ios-sm ring-1 ring-border/70">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
            {scopeLabel}
          </p>
          <p className="text-[13px] text-muted-foreground">
            Showing {displayedOrders.length} of {scopedOrders.length} orders
          </p>
          </div>
        </div>

        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground shadow-ios-sm">
            <Search className="h-3.5 w-3.5 text-muted-foreground/70" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search orders, customer, phone, or ID…"
              className="h-6 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="flex min-w-0 gap-1 overflow-x-auto rounded-full bg-muted p-1">
              {STATUS_GROUP_FILTER_OPTIONS.map((option) => (
                <FilterChip
                  key={option.id}
                  active={statusGroupFilter === option.id}
                  onClick={() =>
                    setStatusGroupFilter(option.id as UiStatusGroup | 'all')
                  }
                  className="shrink-0"
                >
                  {option.label}
                </FilterChip>
              ))}
            </div>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as OrderStatusFilter)}
            >
              <SelectTrigger className="h-9 min-w-[9rem] rounded-full border border-border bg-background px-3 py-1.5 text-[13px] shadow-ios-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Mobile-only sort control (desktop uses clickable column headers).
          Previously a native <select>, which rendered with default browser
          popover chrome and clipped/overlapped page content at the right
          edge (brief section 6). Swapped for the app's Radix-based Select,
          which positions its own popover and matches the pill aesthetic. */}
      <div className="flex items-center justify-end gap-2 sm:hidden">
        <label htmlFor="mobile-sort" className="text-[12px] text-muted-foreground">
          Sort by
        </label>
        <Select
          value={`${sortKey}:${sortDirection}`}
          onValueChange={(value) => {
            const [key, direction] = value.split(':') as [
              OrderSortKey,
              SortDirection,
            ]
            setSortKey(key)
            setSortDirection(direction)
          }}
        >
          <SelectTrigger
            id="mobile-sort"
            className="h-auto w-auto min-w-[9rem] rounded-full border border-border bg-card px-3 py-1.5 text-[13px] text-foreground/90 shadow-ios-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {MOBILE_SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>


      {/* Desktop / tablet table view */}
      <div className="hidden overflow-hidden rounded-[8px] bg-card/90 shadow-ios-sm ring-1 ring-border/70 sm:block sm:mx-auto sm:max-w-5xl">
        <div className="min-w-full text-[13px] text-foreground/90 sm:text-sm">
          {/* Header row */}
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] items-center bg-muted px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <SortableHeader
              label="ORDER"
              sortKey="order"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
            />
            <SortableHeader
              label="SOURCE"
              sortKey="source"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
            />
            <SortableHeader
              label="FULFILLMENT"
              sortKey="fulfillment"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
            />
            <SortableHeader
              label="STATUS"
              sortKey="status"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
            />
            <SortableHeader
              label="FLORIST"
              sortKey="florist"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
            />
            <SortableHeader
              label="TOTAL"
              sortKey="total"
              activeKey={sortKey}
              direction={sortDirection}
              onSort={handleSortChange}
              align="right"
            />
          </div>

          {/* Rows */}
          {sortedOrders.map((order) => {
            const urgency = getOrderUrgency(order)
            const StatusIcon = STATUS_ICONS[order.status]
            const isFutureCustomOrder =
              activeScope === 'custom' && isFutureOrder(order)
            return (
              <button
                key={order.orderNumber}
                type="button"
                onClick={() => handleOpenDetails(order)}
                className={`grid w-full cursor-pointer grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 border-t px-5 py-2.5 text-left text-[13px] text-foreground/90 transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 sm:text-sm ${
                  isFutureCustomOrder
                    ? 'border-l-4 border-l-sky-500 bg-sky-50/70 border-t-sky-100'
                    : 'border-border/70 bg-card'
                }`}
              >
                {/* Combined customer - product (order no) identity */}
                <div className="truncate pr-2">
                  <span className="font-semibold text-foreground">
                    {order.customerName}
                  </span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {order.productName?.trim() || 'Order'} (
                    {order.orderNumber})
                  </span>
                </div>

                {/* Source */}
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  {order.source === 'whatsapp' ? (
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {SOURCE_LABELS[order.source]}
                  </span>
                </div>

                {/* Fulfillment */}
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  {order.fulfillment === 'delivery' ? (
                    <Truck className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                  </span>
                </div>

                {/* Status: icon + plain text, no color — color is reserved
                    for the time chip below, which always carries a color
                    (red/yellow/blue) so staff can scan urgency at a glance. */}
                <div className="flex flex-col items-start gap-1">
                  <span className="inline-flex items-center gap-1.5 text-foreground/90">
                    <StatusIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="text-[12.5px] font-medium">
                      {STATUS_LABELS[order.status]}
                    </span>
                  </span>
                  <StatusChip
                    tone={
                      isFutureCustomOrder ? 'info' : URGENCY_CHIP[urgency].tone
                    }
                    className="px-2 py-0.5 text-[11px]"
                  >
                    {isFutureCustomOrder
                      ? `Future · ${order.etaLabel ?? URGENCY_CHIP[urgency].label}`
                      : order.etaLabel ?? URGENCY_CHIP[urgency].label}
                  </StatusChip>
                </div>

                {/* Florist */}
                <div className="truncate text-muted-foreground">
                  {order.florist ? (
                    order.florist
                  ) : (
                    <span className="text-muted-foreground/70">—</span>
                  )}
                </div>

                {/* Total */}
                <div className="text-right font-semibold text-foreground">
                  Rp {formatter.format(order.totalIdr)}
                </div>
              </button>
            )
          })}

          {displayedOrders.length === 0 && (
            <div className="border-t border-border/70 bg-muted px-5 py-4 text-center text-[13px] text-muted-foreground">
              No orders match this filter yet.
            </div>
          )}
        </div>
      </div>

      {/* Mobile card view */}
      <div className="space-y-2.5 sm:hidden">
        {sortedOrders.map((order) => {
          const urgency = getOrderUrgency(order)
          const StatusIcon = STATUS_ICONS[order.status]
          const isFutureCustomOrder =
            activeScope === 'custom' && isFutureOrder(order)
          const paymentNeedsAttention =
            order.paymentStatus === 'unpaid' ||
            order.paymentStatus === 'refund_pending'

          return (
            <button
              key={order.orderNumber}
              type="button"
              onClick={() => handleOpenDetails(order)}
              className={`w-full cursor-pointer rounded-2xl px-4 py-3 text-left shadow-ios-sm ring-1 transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 ${
                isFutureCustomOrder
                  ? 'border-l-4 border-l-sky-500 bg-sky-50/80 ring-sky-200'
                  : 'bg-card ring-border/70'
              }`}
            >
              {/* Line 1: customer name (biggest) + price */}
              <div className="flex items-start justify-between gap-2">
                <span className="truncate text-[15px] font-bold leading-tight text-foreground">
                  {order.customerName}
                </span>
                <span className="shrink-0 text-[15px] font-bold leading-tight text-foreground">
                  Rp {formatter.format(order.totalIdr)}
                </span>
              </div>

              {/* Line 2: product - order number + payment status */}
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className="truncate text-[12.5px] text-muted-foreground">
                  {order.productName?.trim() || 'Order'} · {order.orderNumber}
                </span>
                {paymentNeedsAttention ? (
                  <StatusChip
                    tone={PAYMENT_CHIP_TONE[order.paymentStatus]}
                    className="shrink-0 px-2 py-0.5 text-[11px]"
                  >
                    {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                  </StatusChip>
                ) : (
                  <span className="shrink-0 text-[12px] text-muted-foreground">
                    {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                  </span>
                )}
              </div>

              {/* Line 3: status icon + florist + fulfillment (no color), plus
                  a time chip that's always colored — red under 1h/overdue,
                  yellow under 2h, blue beyond that — so urgency is the one
                  thing that pops. */}
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
                  <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{STATUS_LABELS[order.status]}</span>
                  {order.florist && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{order.florist}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">
                    {order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                  </span>
                </div>

                {order.etaLabel && (
                  <StatusChip
                    tone={
                      isFutureCustomOrder ? 'info' : URGENCY_CHIP[urgency].tone
                    }
                    showDot={false}
                    className="shrink-0 px-2 py-0.5 text-[11px]"
                  >
                    {isFutureCustomOrder ? `Future · ${order.etaLabel}` : order.etaLabel}
                  </StatusChip>
                )}
              </div>
            </button>
          )
        })}

        {displayedOrders.length === 0 && (
          <div className="rounded-2xl bg-muted px-4 py-4 text-center text-sm text-muted-foreground">
            No orders match this filter yet.
          </div>
        )}
      </div>

      {selectedOrder && (
        <OrderDetailsPanel
          order={selectedOrder}
          onClose={handleCloseDetails}
          formatter={formatter}
        />
      )}
    </section>
  )
}
