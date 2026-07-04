/**
 * @file NewOrderSheet.tsx
 * @description New order intake sheet for creating walk-in or admin-created orders
 * in a calm, Apple-style UI, now with a final review & confirmation step and
 * future-ready customer linking structure for CRM integration.
 *
 * UX focus:
 * - Primary: "Who is ordering" + "What is being ordered" (Customer & Order Item).
 * - Secondary: Order structure (source, fulfillment).
 * - Conditional delivery details only when needed.
 * - Non-critical fields (gift, payment, notes) are placed lower.
 * - Final read-only review step highlighting total, payment status, fulfillment.
 */

import type { FC, FormEvent, ChangeEvent } from 'react'
import { useEffect, useState } from 'react'
import { useOrdersStore } from '../../store/ordersStore'
import type { BranchId } from '../../types/orders'
import { useDismissableModal } from '../../hooks/useDismissableModal'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { DatePickerField, TimeSelectField } from '../ui/date-time-field'

/**
 * @description Props for the NewOrderSheet component.
 */
export interface NewOrderSheetProps {
  /** Controls visibility of the sheet. */
  open: boolean
  /** Callback when the sheet should be closed. */
  onClose: () => void
  /** Optional active branch context for the new order. */
  activeBranch?: string
}

/**
 * @description Lightweight mock catalog items used for the "Order Items" section.
 * This is UI-only and does not connect to a real backend yet.
 */
interface CatalogProduct {
  /** Internal identifier for the catalog product. */
  id: string
  /** Display name for the product. */
  name: string
  /** Base price in IDR used for reference. */
  priceIdr: number
}

/**
 * @description Basic in-memory catalog used to let users quickly select common items.
 */
const MOCK_ORDER_CATALOG: CatalogProduct[] = [
  {
    id: 'hand_bouquet_classic',
    name: 'Hand bouquet – Classic',
    priceIdr: 250_000,
  },
  {
    id: 'table_arrangement',
    name: 'Table arrangement – Medium',
    priceIdr: 350_000,
  },
  {
    id: 'flower_box',
    name: 'Flower box – Premium',
    priceIdr: 450_000,
  },
]

/**
 * @description Local form values for the new order intake.
 * Order items are captured for UX and console payload, but not yet persisted
 * into the Orders store (orders there stay lightweight).
 */
interface NewOrderFormValues {
  customerName: string
  customerPhone: string
  /**
   * @description Order item mode: choose from catalog or create a custom item.
   */
  orderItemMode: 'catalog' | 'custom'
  /** Selected catalog product id when using catalog mode. */
  orderItemCatalogId: string
  /** Custom item name when using custom mode. */
  orderItemCustomName: string
  /** Custom item price (IDR-like text) when using custom mode. */
  orderItemCustomPrice: string
  orderType: 'walk_in' | 'admin_created'
  fulfillmentType: '' | 'delivery' | 'pickup'
  /** Calendar date for delivery (for delivery orders). */
  deliveryDate: string
  /** Time of day for delivery (for delivery orders). */
  deliveryTime: string
  /** Calendar date for pickup (for pickup orders). */
  pickupDate: string
  /** Time of day for pickup (for pickup orders). */
  pickupTime: string
  deliveryAddress: string
  deliveryInstructions: string
  deliveryFee: string
  giftMessage: string
  /** Payment method chosen for this order. */
  paymentMethod: '' | 'cash' | 'transfer' | 'qris'
  /** Local payment status used for ops clarity (manual verification). */
  paymentStatus: 'unpaid' | 'partial' | 'paid'
  depositAmount: string
  notes: string
}

/**
 * @description Per-field error messages for validation.
 */
type NewOrderFormErrors = Partial<Record<keyof NewOrderFormValues, string>>

/**
 * @description Simple step indicator for the form flow.
 * - edit: user is filling/editing the form
 * - review: read-only summary before final confirmation
 */
type FormStep = 'edit' | 'review'

/**
 * @description Simple client-side representation of a customer, ready to be
 * linked with a future CRM / customer database.
 */
interface CustomerDraft {
  /** Backend customer id (null until resolved by backend). */
  id: string | null
  /** Display name from the form. */
  name: string
  /** Primary phone / WhatsApp, used as the main lookup key. */
  phone: string
  /** Lookup key used to find-or-create the customer (phone for v1). */
  lookupKey: string
}

const DRAFT_STORAGE_KEY = 'fleurstales_new_order_draft_v1'

/**
 * @description Normalizes an IDR currency-like input string into a numeric value.
 */
const sanitizeCurrency = (raw: string): number => {
  if (!raw.trim()) return 0
  const numeric = raw.replace(/[^\d]/g, '')
  if (!numeric) return 0
  return Number.parseInt(numeric, 10)
}

/**
 * @description Formats a numeric-like string into IDR-style text (e.g. 350000 → "350.000").
 */
const formatIdrInput = (raw: string): string => {
  const numeric = raw.replace(/[^\d]/g, '')
  if (!numeric) return ''
  const formatter = new Intl.NumberFormat('id-ID')
  return formatter.format(Number.parseInt(numeric, 10))
}

/**
 * @description Builds a lightweight customer draft from current form values.
 * This is structured so the backend can:
 * - Lookup by phone (lookupKey).
 * - If found: attach existing customer id.
 * - If not found: create a new customer, then attach id.
 */
const buildCustomerDraftFromForm = (values: NewOrderFormValues): CustomerDraft => {
  const trimmedName = values.customerName.trim()
  const trimmedPhone = values.customerPhone.trim()

  return {
    id: null,
    name: trimmedName,
    phone: trimmedPhone,
    lookupKey: trimmedPhone,
  }
}

const formatEtaLabel = (dateStr: string, timeStr: string): string => {
  if (!dateStr) return ''
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  
  const compareDate = new Date(date)
  compareDate.setHours(0, 0, 0, 0)

  const isToday = compareDate.getTime() === today.getTime()
  const isTomorrow = compareDate.getTime() === tomorrow.getTime()

  const formattedTime = timeStr ? timeStr.replace(':', '.') : ''

  if (isToday) {
    return `Today${formattedTime ? ` · ${formattedTime}` : ''}`
  }
  if (isTomorrow) {
    return `Tomorrow${formattedTime ? ` · ${formattedTime}` : ''}`
  }

  const formatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const formattedDate = formatter.format(date)
  return `${formattedDate}${formattedTime ? ` · ${formattedTime}` : ''}`
}

/**
 * @description New order intake sheet with basic validation, "Customer & Order Item"
 * as the primary section, local draft persistence, and a final review step.
 */
export const NewOrderSheet: FC<NewOrderSheetProps> = ({
  open,
  onClose,
  activeBranch,
}) => {
  const initialValues: NewOrderFormValues = {
    customerName: '',
    customerPhone: '',
    orderItemMode: 'catalog',
    orderItemCatalogId: '',
    orderItemCustomName: '',
    orderItemCustomPrice: '',
    orderType: 'admin_created',
    fulfillmentType: '',
    deliveryDate: '',
    deliveryTime: '',
    pickupDate: '',
    pickupTime: '',
    deliveryAddress: '',
    deliveryInstructions: '',
    deliveryFee: '',
    giftMessage: '',
    paymentMethod: '',
    paymentStatus: 'unpaid',
    depositAmount: '',
    notes: '',
  }

  const [values, setValues] = useState<NewOrderFormValues>(initialValues)
  const [errors, setErrors] = useState<NewOrderFormErrors>({})
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [step, setStep] = useState<FormStep>('edit')

  const createOrder = useOrdersStore((state) => state.createOrder)

  /**
   * @description Restores a saved draft from localStorage when the sheet opens.
   */
  useEffect(() => {
    if (!open) return

    try {
      const stored = window.localStorage.getItem(DRAFT_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<NewOrderFormValues>
        setValues((prev) => ({ ...prev, ...parsed }))
        setInfoMessage('Recovered saved draft for this order.')
      }
    } catch {
      // Silently ignore draft restoration failures.
    }
  }, [open])

  /**
   * @description Auto-saves the current draft to localStorage while the sheet is open.
   */
  useEffect(() => {
    if (!open) return

    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(values))
    } catch {
      // Silently ignore storage failures (e.g. private mode).
    }
  }, [values, open])

  /**
   * @description Clears informational messages after a short delay.
   */
  useEffect(() => {
    if (!infoMessage) return

    const id = window.setTimeout(() => setInfoMessage(null), 3500)
    return () => window.clearTimeout(id)
  }, [infoMessage])

  /**
   * @description Handles generic field changes for inputs, textareas, and selects.
   */
  const handleChange =
    <K extends keyof NewOrderFormValues>(field: K) =>
    (
      event: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      const { value } = event.target
      setValues((prev) => ({ ...prev, [field]: value as NewOrderFormValues[K] }))
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }

  /**
   * @description Special handler for fulfillment type toggle (delivery / pickup).
   */
  const handleFulfillmentChange = (type: 'delivery' | 'pickup') => {
    setValues((prev) => ({ ...prev, fulfillmentType: type }))
    setErrors((prev) => ({
      ...prev,
      fulfillmentType: undefined,
      deliveryAddress: type === 'pickup' ? undefined : prev.deliveryAddress,
    }))
  }

  /**
   * @description Validates core fields:
   * - Customer (name + phone).
   * - Order item (catalog or custom).
   * - Order structure.
   * - Delivery-specific fields.
   * - Payment method and partial-payment deposit.
   */
  const validateForm = (): NewOrderFormErrors => {
    const nextErrors: NewOrderFormErrors = {}

    // Customer is always primary.
    if (!values.customerName.trim()) {
      nextErrors.customerName = 'Customer name is required.'
    }
    if (!values.customerPhone.trim()) {
      nextErrors.customerPhone = 'Phone is required.'
    }

    // Order Items (primary, required).
    if (values.orderItemMode === 'catalog') {
      if (!values.orderItemCatalogId) {
        nextErrors.orderItemCatalogId = 'Select a product from the catalog.'
      }
    } else {
      if (!values.orderItemCustomName.trim()) {
        nextErrors.orderItemCustomName = 'Item name is required.'
      }
      if (!values.orderItemCustomPrice.trim()) {
        nextErrors.orderItemCustomPrice = 'Item price is required.'
      }
    }

    // Order structure.
    if (!values.fulfillmentType) {
      nextErrors.fulfillmentType = 'Choose Delivery or Pickup.'
    }
    if (values.fulfillmentType === 'delivery' && !values.deliveryAddress.trim()) {
      nextErrors.deliveryAddress = 'Delivery address is required for delivery.'
    }
    if (!values.orderType) {
      nextErrors.orderType = 'Select order source.'
    }

    // Payment: method is required for operational clarity.
    if (!values.paymentMethod) {
      nextErrors.paymentMethod = 'Choose a payment method.'
    }

    // Deposit is required when payment status is partial.
    if (values.paymentStatus === 'partial' && !values.depositAmount.trim()) {
      nextErrors.depositAmount = 'Deposit amount is required for partial payments.'
    }

    return nextErrors
  }

  /**
   * @description Builds a simple normalized representation of the primary order item
   * for the console payload. This remains client-side only.
   */
  const buildPrimaryOrderItemPayload = () => {
    if (values.orderItemMode === 'catalog') {
      const product =
        MOCK_ORDER_CATALOG.find(
          (item) => item.id === values.orderItemCatalogId,
        ) ?? null

      return {
        mode: 'catalog' as const,
        catalog_product_id: product?.id ?? values.orderItemCatalogId,
        name: product?.name ?? 'Catalog item',
        unit_price_idr: product?.priceIdr ?? 0,
      }
    }

    const customPriceValue = sanitizeCurrency(values.orderItemCustomPrice)

    return {
      mode: 'custom' as const,
      name: values.orderItemCustomName.trim(),
      unit_price_idr: customPriceValue,
    }
  }

  /**
   * @description Finalizes the order creation:
   * - Rebuilds a structured payload ready for future backend integration.
   * - Emphasizes customer as a linked entity (customer_id + customer object).
   * - Pushes a fully-valued row into the Orders store for local visibility.
   */
  const createOrderFromForm = () => {
    const branchForOrder: BranchId =
      activeBranch === 'Pahoman' ? 'Pahoman' : 'Kedamaian'

    const deliveryFeeValue =
      values.fulfillmentType === 'delivery'
        ? sanitizeCurrency(values.deliveryFee)
        : 0
    const depositValue = sanitizeCurrency(values.depositAmount)

    const customerDraft = buildCustomerDraftFromForm(values)
    const primaryOrderItem = buildPrimaryOrderItemPayload()

    const itemTotalIdr = primaryOrderItem.unit_price_idr
    const totalOrderIdr = itemTotalIdr + deliveryFeeValue

    const payload = {
      // Future-ready linking: backend will resolve this id using lookupKey.
      customer_id: customerDraft.id,
      customer_lookup_key: customerDraft.lookupKey,
      customer: {
        id: customerDraft.id,
        name: customerDraft.name,
        phone: customerDraft.phone,
      },
      branch: branchForOrder,
      order_type: values.orderType,
      fulfillment_type: values.fulfillmentType,
      // Primary order item for this simple intake flow.
      items: [primaryOrderItem],
      delivery_address:
        values.fulfillmentType === 'delivery'
          ? values.deliveryAddress.trim()
          : null,
      delivery_instructions:
        values.fulfillmentType === 'delivery' &&
        values.deliveryInstructions.trim().length > 0
          ? values.deliveryInstructions.trim()
          : null,
      delivery_fee: deliveryFeeValue,
      gift_message:
        values.giftMessage.trim().length > 0
          ? values.giftMessage.trim()
          : null,
      payment_method: values.paymentMethod || null,
      // Local, manually maintained payment status for ops.
      payment_status: values.paymentStatus || 'unpaid',
      deposit_amount: depositValue,
      notes: values.notes.trim().length > 0 ? values.notes.trim() : null,
      // Simple delivery timing capture for now; backend can map this to delivery_slot.
      delivery_date:
        values.fulfillmentType === 'delivery' && values.deliveryDate
          ? values.deliveryDate
          : null,
      delivery_time:
        values.fulfillmentType === 'delivery' && values.deliveryTime
          ? values.deliveryTime
          : null,
      pickup_date:
        values.fulfillmentType === 'pickup' && values.pickupDate
          ? values.pickupDate
          : null,
      pickup_time:
        values.fulfillmentType === 'pickup' && values.pickupTime
          ? values.pickupTime
          : null,
    }

    // In a production build, this would:
    // 1) Resolve or create the customer in the CRM (by lookupKey).
    // 2) Attach the resolved customer_id to the order.
    // 3) Persist the order and its items.
    // For now, we log it to the console to show the captured structure.
    // eslint-disable-next-line no-console
    console.log('New order draft (client-side only, CRM-ready):', payload)

    const dateToUse =
      values.fulfillmentType === 'delivery'
        ? values.deliveryDate
        : values.pickupDate
    const timeToUse =
      values.fulfillmentType === 'delivery'
        ? values.deliveryTime
        : values.pickupTime
    const calculatedEtaLabel = formatEtaLabel(dateToUse, timeToUse)

    // Create a fully-valued visible order in the Orders view.
    createOrder({
      branch: branchForOrder,
      customerName: values.customerName.trim(),
      orderType: values.orderType,
      fulfillmentType: values.fulfillmentType as 'delivery' | 'pickup',
      depositAmount: depositValue,
      notes: values.notes.trim().length > 0 ? values.notes.trim() : null,
      totalIdr: totalOrderIdr,
      source: values.orderType === 'walk_in' ? 'walk_in' : 'whatsapp',
      etaLabel: calculatedEtaLabel || undefined,
      etaDate: dateToUse || undefined,
    })

    // Clear persisted draft so the next order starts fresh.
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // Ignore storage errors silently.
    }

    setInfoMessage(
      'Order created locally and added to the Orders list. Connect backend to persist it.',
    )
    setStep('edit')
  }

  /**
   * @description Validates and either advances to the review step or confirms
   * the order creation, depending on the current step.
   */
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    const nextErrors = validateForm()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setStep('edit')
      return
    }

    if (step === 'edit') {
      // Move to read-only review.
      setStep('review')
      return
    }

    // step === 'review' → final confirmation
    createOrderFromForm()
  }

  /**
   * @description Handles closing the sheet.
   */
  const handleClose = () => {
    onClose()
    setStep('edit')
  }

  useDismissableModal(open, handleClose)

  if (!open) return null

  const branchLabel = activeBranch ?? 'Kedamaian'
  const catalogPriceFormatter = new Intl.NumberFormat('id-ID')

  const selectedCatalogProduct =
    values.orderItemMode === 'catalog'
      ? MOCK_ORDER_CATALOG.find(
          (item) => item.id === values.orderItemCatalogId,
        ) ?? null
      : null

  const primaryItemPriceIdr =
    values.orderItemMode === 'catalog'
      ? selectedCatalogProduct?.priceIdr ?? 0
      : sanitizeCurrency(values.orderItemCustomPrice)

  const deliveryFeeValueForReview =
    values.fulfillmentType === 'delivery'
      ? sanitizeCurrency(values.deliveryFee)
      : 0

  const estimatedOrderTotalIdr = primaryItemPriceIdr + deliveryFeeValueForReview

  const depositValueForReview =
    values.paymentStatus === 'partial'
      ? sanitizeCurrency(values.depositAmount)
      : 0

  const paymentStatusLabelForReview =
    values.paymentStatus === 'unpaid'
      ? 'Unpaid'
      : values.paymentStatus === 'partial'
        ? 'Partial'
        : values.paymentStatus === 'paid'
          ? 'Paid'
          : 'Unspecified'

  const paymentMethodLabelForReview =
    values.paymentMethod === 'cash'
      ? 'Cash'
      : values.paymentMethod === 'transfer'
        ? 'Transfer'
        : values.paymentMethod === 'qris'
          ? 'QRIS'
          : 'Not set'

  const fulfillmentLabelForReview =
    values.fulfillmentType === 'delivery'
      ? 'Delivery'
      : values.fulfillmentType === 'pickup'
        ? 'Pickup'
        : 'Not set'

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/32 backdrop-blur-[2px] px-4 py-4 sm:items-center"
      onClick={handleClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="animate-sheet-up w-full max-w-2xl rounded-t-[24px] sm:rounded-[24px] bg-card shadow-ios-lg ring-1 ring-border/70 sm:max-h-[90vh] sm:overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-border/70 px-5 py-3.5">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-foreground sm:text-lg">
              New order
            </h2>
            <p className="text-xs text-muted-foreground">{branchLabel}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="tap-scale inline-flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground transition cursor-pointer hover:bg-accent hover:text-foreground"
            aria-label="Close new order"
          >
            ×
          </button>
        </div>

        {infoMessage && (
          <div className="border-b border-success/15 bg-success/10 px-5 py-2 text-[11px] font-medium text-success">
            {infoMessage}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-5 py-4 sm:max-h-[65vh]"
        >
          {step === 'edit' && (
            <>
              {/* Desktop: genuine two-column form instead of one narrow
                  column at full width — this is the longest scroll of the
                  three sheets, so desktop's spare width matters most here.
                  Mobile stays single column (grid collapses below sm:). */}
              <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <div className="space-y-4">
              {/* PRIMARY SECTION: Customer & Order Item */}
              <section className="rounded-2xl bg-muted px-3 py-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Customer & Order Item
                </h3>

                <div className="mt-3 space-y-3 divide-y divide-border/70">
                  {/* Customer block */}
                  <div className="space-y-2 pb-3">
                    {/* Customer name */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="customerName"
                        className="text-xs font-semibold text-foreground"
                      >
                        Name<span className="text-destructive">*</span>
                      </label>
                      <input
                        id="customerName"
                        type="text"
                        value={values.customerName}
                        onChange={handleChange('customerName')}
                        className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                        placeholder="e.g. Dita Anjani"
                      />
                      {errors.customerName && (
                        <p className="text-[11px] text-destructive">
                          {errors.customerName}
                        </p>
                      )}
                    </div>

                    {/* Customer phone */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="customerPhone"
                        className="text-xs font-semibold text-foreground"
                      >
                        Phone / WhatsApp
                        <span className="text-destructive">*</span>
                      </label>
                      <input
                        id="customerPhone"
                        type="tel"
                        value={values.customerPhone}
                        onChange={handleChange('customerPhone')}
                        className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                        placeholder="e.g. 0812 3456 7890"
                      />
                      {errors.customerPhone && (
                        <p className="text-[11px] text-destructive">
                          {errors.customerPhone}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Order items block */}
                  <div className="space-y-2 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        Order items<span className="text-destructive">*</span>
                      </span>
                      <div className="inline-flex rounded-full border border-border bg-foreground/5 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setValues((prev) => ({
                              ...prev,
                              orderItemMode: 'catalog',
                            }))
                            setErrors((prev) => ({
                              ...prev,
                              orderItemCatalogId: undefined,
                            }))
                          }}
                          className={`flex-1 rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                            values.orderItemMode === 'catalog'
                              ? 'bg-foreground text-white shadow-ios-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Catalog
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setValues((prev) => ({
                              ...prev,
                              orderItemMode: 'custom',
                            }))
                            setErrors((prev) => ({
                              ...prev,
                              orderItemCustomName: undefined,
                              orderItemCustomPrice: undefined,
                            }))
                          }}
                          className={`flex-1 rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                            values.orderItemMode === 'custom'
                              ? 'bg-foreground text-white shadow-ios-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Custom
                        </button>
                      </div>
                    </div>

                    {values.orderItemMode === 'catalog' ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="orderItemCatalogId"
                          className="text-[11px] text-muted-foreground"
                        >
                          Choose a product from catalog
                        </label>
                        <Select
                          value={values.orderItemCatalogId}
                          onValueChange={(value) => {
                            setValues((prev) => ({
                              ...prev,
                              orderItemCatalogId: value,
                            }))
                            setErrors((prev) => ({
                              ...prev,
                              orderItemCatalogId: undefined,
                            }))
                          }}
                        >
                          <SelectTrigger id="orderItemCatalogId" className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs shadow-none">
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                          <SelectContent>
                          {MOCK_ORDER_CATALOG.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name} · Rp{' '}
                              {catalogPriceFormatter.format(product.priceIdr)}
                            </SelectItem>
                          ))}
                          </SelectContent>
                        </Select>
                        {errors.orderItemCatalogId && (
                          <p className="text-[11px] text-destructive">
                            {errors.orderItemCatalogId}
                          </p>
                        )}
                        {values.orderItemCatalogId && (
                          <p className="text-[11px] text-muted-foreground">
                            Base price will be confirmed in the pricing step.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="orderItemCustomName"
                            className="text-[11px] text-muted-foreground"
                          >
                            Item name
                          </label>
                          <input
                            id="orderItemCustomName"
                            type="text"
                            value={values.orderItemCustomName}
                            onChange={handleChange('orderItemCustomName')}
                            className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                            placeholder="e.g. Custom bouquet for anniversary"
                          />
                          {errors.orderItemCustomName && (
                            <p className="text-[11px] text-destructive">
                              {errors.orderItemCustomName}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="orderItemCustomPrice"
                            className="text-[11px] text-muted-foreground"
                          >
                            Price (IDR)
                          </label>
                          <input
                            id="orderItemCustomPrice"
                            type="text"
                            inputMode="numeric"
                            value={values.orderItemCustomPrice}
                            onChange={(event) => {
                              const formatted = formatIdrInput(event.target.value)
                              setValues((prev) => ({
                                ...prev,
                                orderItemCustomPrice: formatted,
                              }))
                              setErrors((prev) => ({
                                ...prev,
                                orderItemCustomPrice: undefined,
                              }))
                            }}
                            className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                            placeholder="e.g. 350000"
                          />
                          {errors.orderItemCustomPrice && (
                            <p className="text-[11px] text-destructive">
                              {errors.orderItemCustomPrice}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
              </div>

              <div className="space-y-4">
              {/* SECONDARY SECTION: Order structure (source & fulfillment) */}
              <section className="space-y-3">
                <div className="space-y-1.5">
                  <span className="text-[13px] font-semibold text-foreground">
                    Order source
                  </span>
                  <div className="inline-flex rounded-full bg-muted p-0.5 text-[13px]">
                    <button
                      type="button"
                      onClick={() =>
                        setValues((prev) => ({
                          ...prev,
                          orderType: 'admin_created',
                        }))
                      }
                      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                        values.orderType === 'admin_created'
                          ? 'bg-card text-foreground shadow-ios-sm'
                          : 'text-muted-foreground hover:text-foreground/90'
                      }`}
                    >
                      Whatsapp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setValues((prev) => ({
                          ...prev,
                          orderType: 'walk_in',
                        }))
                      }
                      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                        values.orderType === 'walk_in'
                          ? 'bg-card text-foreground shadow-ios-sm'
                          : 'text-muted-foreground hover:text-foreground/90'
                      }`}
                    >
                      Walk-in
                    </button>
                  </div>
                  {errors.orderType && (
                    <p className="text-[12px] text-destructive">
                      {errors.orderType}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Fulfillment
                  </span>
                  <div className="inline-flex rounded-full bg-muted p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleFulfillmentChange('pickup')}
                      className={`flex-1 whitespace-nowrap rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                        values.fulfillmentType === 'pickup'
                          ? 'bg-card text-foreground shadow-ios-sm'
                          : 'text-muted-foreground hover:text-foreground/90'
                      }`}
                    >
                      Pickup
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFulfillmentChange('delivery')}
                      className={`flex-1 whitespace-nowrap rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                        values.fulfillmentType === 'delivery'
                          ? 'bg-card text-foreground shadow-ios-sm'
                          : 'text-muted-foreground hover:text-foreground/90'
                      }`}
                    >
                      Delivery
                    </button>
                  </div>
                  {errors.fulfillmentType && (
                    <p className="text-[11px] text-destructive">
                      {errors.fulfillmentType}
                    </p>
                  )}
                </div>

                {/* Conditional delivery details */}
                {values.fulfillmentType === 'delivery' && (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="deliveryAddress"
                        className="text-xs font-semibold text-foreground"
                      >
                        Delivery address
                      </label>
                      <textarea
                        id="deliveryAddress"
                        value={values.deliveryAddress}
                        onChange={handleChange('deliveryAddress')}
                        className="min-h-[56px] w-full rounded-2xl border border-border bg-muted px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15"
                        placeholder="Street, area, and any key landmark."
                      />
                      {errors.deliveryAddress && (
                        <p className="text-[11px] text-destructive">
                          {errors.deliveryAddress}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryDate"
                          className="text-xs font-semibold text-foreground"
                        >
                          Delivery date
                        </label>
                        <DatePickerField
                          id="deliveryDate"
                          value={values.deliveryDate}
                          onChange={(value) =>
                            setValues((prev) => ({
                              ...prev,
                              deliveryDate: value,
                            }))
                          }
                          placeholder="Pick date"
                          className="h-9 border-transparent text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryTime"
                          className="text-xs font-semibold text-foreground"
                        >
                          Delivery time
                        </label>
                        <TimeSelectField
                          id="deliveryTime"
                          value={values.deliveryTime}
                          onChange={(value) =>
                            setValues((prev) => ({
                              ...prev,
                              deliveryTime: value,
                            }))
                          }
                          placeholder="Pick time"
                          className="h-9 border-transparent text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryFee"
                          className="text-xs font-semibold text-foreground"
                        >
                          Delivery fee (IDR)
                        </label>
                        <input
                          id="deliveryFee"
                          type="text"
                          inputMode="numeric"
                          value={values.deliveryFee}
                          onChange={(event) => {
                            const formatted = formatIdrInput(event.target.value)
                            setValues((prev) => ({
                              ...prev,
                              deliveryFee: formatted,
                            }))
                            setErrors((prev) => ({
                              ...prev,
                              deliveryFee: undefined,
                            }))
                          }}
                          className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                          placeholder="e.g. 15000"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryInstructions"
                          className="text-xs font-semibold text-foreground"
                        >
                          Delivery instructions
                        </label>
                        <input
                          id="deliveryInstructions"
                          type="text"
                          value={values.deliveryInstructions}
                          onChange={handleChange('deliveryInstructions')}
                          className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                          placeholder="e.g. Call on arrival, gate on the left."
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Conditional pickup details */}
                {values.fulfillmentType === 'pickup' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="pickupDate"
                        className="text-xs font-semibold text-foreground"
                      >
                        Pickup date
                      </label>
                      <DatePickerField
                        id="pickupDate"
                        value={values.pickupDate}
                        onChange={(value) =>
                          setValues((prev) => ({
                            ...prev,
                            pickupDate: value,
                          }))
                        }
                        placeholder="Pick date"
                        className="h-9 border-transparent text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="pickupTime"
                        className="text-xs font-semibold text-foreground"
                      >
                        Pickup time
                      </label>
                      <TimeSelectField
                        id="pickupTime"
                        value={values.pickupTime}
                        onChange={(value) =>
                          setValues((prev) => ({
                            ...prev,
                            pickupTime: value,
                          }))
                        }
                        placeholder="Pick time"
                        className="h-9 border-transparent text-xs"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* LOWER PRIORITY: Gift, payment, and internal notes */}
              <section className="space-y-3">
                {/* Gift message */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="giftMessage"
                    className="text-xs font-semibold text-foreground"
                  >
                    Gift message
                  </label>
                  <textarea
                    id="giftMessage"
                    value={values.giftMessage}
                    onChange={handleChange('giftMessage')}
                    className="min-h-[56px] w-full rounded-2xl border border-border bg-muted px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15"
                    placeholder="Write the message on the card."
                  />
                </div>

                {/* Payment */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Payment
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {/* Payment method */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="paymentMethod"
                        className="text-xs font-semibold text-foreground"
                      >
                        Payment method
                      </label>
                      <Select
                        value={values.paymentMethod}
                        onValueChange={(value) => {
                          setValues((prev) => ({
                            ...prev,
                            paymentMethod: value as NewOrderFormValues['paymentMethod'],
                          }))
                          setErrors((prev) => ({
                            ...prev,
                            paymentMethod: undefined,
                          }))
                        }}
                      >
                        <SelectTrigger id="paymentMethod" className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs shadow-none">
                          <SelectValue placeholder="Choose method" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="transfer">Transfer</SelectItem>
                          <SelectItem value="qris">QRIS</SelectItem>
                        </SelectContent>
                      </Select>
                      {errors.paymentMethod && (
                        <p className="text-[11px] text-destructive">
                          {errors.paymentMethod}
                        </p>
                      )}
                    </div>

                    {/* Payment status */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="paymentStatus"
                        className="text-xs font-semibold text-foreground"
                      >
                        Payment status
                      </label>
                      <Select
                        value={values.paymentStatus}
                        onValueChange={(value) =>
                          setValues((prev) => ({
                            ...prev,
                            paymentStatus: value as 'unpaid' | 'partial' | 'paid',
                            // Clear deposit when not partial to avoid stale values.
                            depositAmount:
                              value === 'partial'
                                ? prev.depositAmount
                                : '',
                          }))
                        }
                      >
                        <SelectTrigger id="paymentStatus" className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs shadow-none">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unpaid">Unpaid</SelectItem>
                          <SelectItem value="partial">Partial</SelectItem>
                          <SelectItem value="paid">Paid</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground">
                        Unpaid = no payment received yet · Partial = deposit has
                        been received · Paid = full payment completed (manual
                        verification).
                      </p>
                    </div>
                  </div>

                  {/* Deposit shown only when status is Partial */}
                  {values.paymentStatus === 'partial' && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="depositAmount"
                        className="text-xs font-semibold text-foreground"
                      >
                        Deposit amount (IDR)
                      </label>
                      <input
                        id="depositAmount"
                        type="text"
                        inputMode="numeric"
                        value={values.depositAmount}
                        onChange={(event) => {
                          const formatted = formatIdrInput(event.target.value)
                          setValues((prev) => ({
                            ...prev,
                            depositAmount: formatted,
                          }))
                          setErrors((prev) => ({
                            ...prev,
                            depositAmount: undefined,
                          }))
                        }}
                        className="h-9 w-full rounded-[10px] border border-transparent bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 transition-colors focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                        placeholder="e.g. 200000"
                      />
                      {errors.depositAmount && (
                        <p className="text-[11px] text-destructive">
                          {errors.depositAmount}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Internal notes */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="notes"
                    className="text-xs font-semibold text-foreground"
                  >
                    Internal notes
                  </label>
                  <textarea
                    id="notes"
                    value={values.notes}
                    onChange={handleChange('notes')}
                    className="min-h-[56px] w-full rounded-2xl border border-border bg-muted px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:bg-card focus:ring-2 focus:ring-primary/15"
                    placeholder="Florist instructions, special handling, etc."
                  />
                </div>
              </section>
              </div>
              </div>
            </>
          )}

          {step === 'review' && (
            <section className="space-y-3">
              <header className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Order review & confirmation
                </h3>
                <p className="text-xs text-muted-foreground">
                  Confirm details before creating the order. Payment verification
                  remains manual by Admin/Finance.
                </p>
              </header>

              {/* Business-critical summary: total, payment status, fulfillment */}
              <div className="flex flex-col gap-3 rounded-2xl bg-foreground px-3 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground/70">
                    Estimated order value
                  </p>
                  <p className="text-xl font-semibold">
                    Rp {catalogPriceFormatter.format(estimatedOrderTotalIdr)}
                  </p>
                  <p className="text-[11px] text-muted-foreground/50">
                    Includes main item and delivery fee (if any). Final total will
                    be confirmed in POS / backend.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="inline-flex items-center rounded-full bg-muted/10 px-2.5 py-1 font-medium text-white ring-1 ring-white/15">
                    Payment: {paymentStatusLabelForReview}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-muted/10 px-2.5 py-1 font-medium text-white ring-1 ring-white/15">
                    Fulfillment: {fulfillmentLabelForReview}
                  </span>
                </div>
              </div>

              {/* Customer & CRM-ready identity */}
              <div className="space-y-1.5 rounded-2xl bg-muted px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Customer profile (CRM-ready)
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Edit customer & items
                  </button>
                </div>
                <div className="mt-1 text-xs text-foreground/90">
                  <p className="font-semibold">{values.customerName || '—'}</p>
                  <p className="text-muted-foreground">
                    {values.customerPhone || 'No phone provided'}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Phone will be used as the primary lookup key to link this
                    order with the customer record.
                  </p>
                </div>
              </div>

              {/* Order items summary */}
              <div className="space-y-1.5 rounded-2xl bg-card px-3 py-2 ring-1 ring-border">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Order items
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Edit items
                  </button>
                </div>
                <div className="mt-1 text-xs text-foreground/90">
                  {values.orderItemMode === 'catalog' && selectedCatalogProduct ? (
                    <>
                      <p className="font-semibold">
                        {selectedCatalogProduct.name}
                      </p>
                      <p className="text-muted-foreground">
                        Rp{' '}
                        {catalogPriceFormatter.format(
                          selectedCatalogProduct.priceIdr,
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">
                        {values.orderItemCustomName || 'Custom item'}
                      </p>
                      <p className="text-muted-foreground">
                        {values.orderItemCustomPrice
                          ? `Rp ${values.orderItemCustomPrice}`
                          : 'Price not set'}
                      </p>
                    </>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Detailed line items and discounts will be handled in the POS /
                    backend.
                  </p>
                </div>
              </div>

              {/* Fulfillment & delivery summary */}
              <div className="space-y-1.5 rounded-2xl bg-muted px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Fulfillment & delivery
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Edit fulfillment
                  </button>
                </div>
                <div className="mt-1 space-y-0.5 text-xs text-foreground/90">
                  <p>
                    <span className="font-semibold">Type:</span>{' '}
                    {fulfillmentLabelForReview}
                  </p>
                  {values.fulfillmentType === 'delivery' && (
                    <>
                      <p>
                        <span className="font-semibold">Address:</span>{' '}
                        {values.deliveryAddress || '—'}
                      </p>
                      <p>
                        <span className="font-semibold">Date & time:</span>{' '}
                        {values.deliveryDate || '—'}{' '}
                        {values.deliveryTime ? `· ${values.deliveryTime}` : ''}
                      </p>
                      <p>
                        <span className="font-semibold">Instructions:</span>{' '}
                        {values.deliveryInstructions || '—'}
                      </p>
                      <p>
                        <span className="font-semibold">Delivery fee:</span>{' '}
                        {values.deliveryFee
                          ? `Rp ${values.deliveryFee}`
                          : '—'}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Gift & notes summary */}
              <div className="space-y-1.5 rounded-2xl bg-card px-3 py-2 ring-1 ring-border">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Gift & internal notes
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Edit notes
                  </button>
                </div>
                <div className="mt-1 space-y-1 text-xs text-foreground/90">
                  <div>
                    <p className="font-semibold">Gift message</p>
                    <p className="text-muted-foreground">
                      {values.giftMessage || 'No gift message.'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold">Internal notes</p>
                    <p className="text-muted-foreground">
                      {values.notes || 'No internal notes yet.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment summary */}
              <div className="space-y-1.5 rounded-2xl bg-muted px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    Payment
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Edit payment
                  </button>
                </div>
                <div className="mt-1 space-y-0.5 text-xs text-foreground/90">
                  <p>
                    <span className="font-semibold">Method:</span>{' '}
                    {paymentMethodLabelForReview}
                  </p>
                  <p>
                    <span className="font-semibold">Status:</span>{' '}
                    {paymentStatusLabelForReview}
                  </p>
                  {values.paymentStatus === 'partial' && (
                    <p>
                      <span className="font-semibold">Deposit:</span>{' '}
                      {depositValueForReview > 0
                        ? `Rp ${catalogPriceFormatter.format(
                            depositValueForReview,
                          )}`
                        : '—'}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Payment verification is manual. Admin/Finance will confirm
                    transfers and update final status in the system.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Footer actions */}
          <div className="mt-1 flex items-center justify-between border-t border-border/70 pt-3">
            {step === 'edit' ? (
              <>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition cursor-pointer hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-white shadow-ios-sm transition cursor-pointer hover:bg-primary"
                >
                  Review order
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep('edit')}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition cursor-pointer hover:bg-muted"
                >
                  Back to edit
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-white shadow-ios-sm transition cursor-pointer hover:bg-primary"
                >
                  Confirm & create order
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
