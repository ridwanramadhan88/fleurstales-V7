/**
 * @file StockItemCard.tsx
 * @description Presentational card for a single stock item.
 * All business meaning (status, freshness, risk, transfer state) is
 * computed via the stock domain layer. This component only renders
 * domain outputs and wires user actions back via callbacks.
 */

import type { FC, FormEvent } from 'react'
import { useState } from 'react'
import {
  ArrowRightLeft,
  AlertTriangle,
  PackageOpen,
  ThermometerSun,
} from 'lucide-react'
import type {
  StockItem,
  StockTransfer,
  StockEvent,
  StockEventKind,
  StockTransferStatus,
} from '../../store/stockStore'
import {
  getActiveTransferForItem,
  getFreshnessStateForItem,
  getStockRiskLevel,
  getStockStatusGroup,
} from '../../domain/stockDomain'
import { DatePickerField } from '../ui/date-time-field'

/**
 * @description Props for the StockItemCard component.
 */
export interface StockItemCardProps {
  /** Raw stock item data from the store. */
  item: StockItem
  /** Transfers related to this item (pre-filtered by branch in parent). */
  transfers: StockTransfer[]
  /** Audit events related to this item (pre-filtered by branch in parent). */
  events: StockEvent[]
  /** Request a new transfer between branches. */
  onRequestTransfer: (params: {
    itemId: string
    fromBranch: StockItem['branch']
    toBranch: StockItem['branch']
    quantity: number
  }) => void
  /** Advance status of an existing transfer. */
  onAdvanceTransferStatus: (transferId: string) => void
  /** Record a loss / write-off event. */
  onRecordLoss: (params: {
    itemId: string
    quantity: number
    kind: StockEventKind
    reason: string
  }) => void
  /** Update editable item fields. */
  onUpdateItem: (params: {
    itemId: string
    name: string
    availableQty: number
    reservedQty: number
    lowStockThreshold: number
    unit: string
    category: StockItem['category']
    isPerishable: boolean
    expiryDate?: string
  }) => void
}

/**
 * @description Lightweight local form state for quick adjustments.
 */
interface EditDraft {
  name: string
  availableQty: string
  reservedQty: string
  lowStockThreshold: string
  unit: string
  expiryDate: string
}

/**
 * @description Presentational stock item card using stockDomain for all logic.
 */
export const StockItemCard: FC<StockItemCardProps> = ({
  item,
  transfers,
  events,
  onRequestTransfer,
  onAdvanceTransferStatus,
  onRecordLoss,
  onUpdateItem,
}) => {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState<EditDraft>({
    name: item.name,
    availableQty: item.availableQty.toString(),
    reservedQty: item.reservedQty.toString(),
    lowStockThreshold: item.lowStockThreshold.toString(),
    unit: item.unit,
    expiryDate: item.expiryDate ?? '',
  })

  const [lossQty, setLossQty] = useState('0')
  const [lossReason, setLossReason] = useState('')

  const freshness = getFreshnessStateForItem(item)
  const statusGroup = getStockStatusGroup(item, transfers)
  const riskLevel = getStockRiskLevel(item, transfers)
  const activeTransfer = getActiveTransferForItem(item.id, transfers)

  /**
   * @description Color classes based purely on domain risk level.
   */
  const riskBadgeClass =
    riskLevel === 'red'
      ? 'bg-destructive/10 text-destructive ring-destructive/15'
      : riskLevel === 'yellow'
        ? 'bg-warning/10 text-warning ring-warning/15'
        : 'bg-success/10 text-success ring-success/15'

  const statusLabelMap: Record<typeof statusGroup, string> = {
    active: 'Active',
    low: 'Low stock',
    expired: 'Expired',
    in_transit: 'In transit',
  }

  const freshnessLabelMap: Record<typeof freshness, string> = {
    fresh: 'Fresh',
    near_expiry: 'Near expiry',
    expired: 'Expired',
  }

  const transferStatusLabelMap: Record<StockTransferStatus, string> = {
    requested: 'Requested',
    in_transit: 'In transit',
    received: 'Received',
    cancelled: 'Cancelled',
  }

  /**
   * @description Handles draft field changes.
   */
  const handleDraftChange = <K extends keyof EditDraft>(
    field: K,
    value: EditDraft[K],
  ) => {
    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  /**
   * @description Parses a numeric string with safe fallback.
   */
  const parseNumber = (value: string, fallback: number): number => {
    const trimmed = value.trim()
    if (!trimmed) return fallback
    const parsed = Number.parseInt(trimmed, 10)
    return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed
  }

  /**
   * @description Saves local edits back via onUpdateItem.
   */
  const handleSaveEdit = () => {
    const available = parseNumber(draft.availableQty, item.availableQty)
    const reserved = parseNumber(draft.reservedQty, item.reservedQty)
    const threshold = parseNumber(
      draft.lowStockThreshold,
      item.lowStockThreshold,
    )

    onUpdateItem({
      itemId: item.id,
      name: draft.name.trim() || item.name,
      availableQty: available,
      reservedQty: reserved,
      lowStockThreshold: threshold,
      unit: draft.unit.trim() || item.unit,
      category: item.category,
      isPerishable: item.isPerishable,
      expiryDate: item.isPerishable
        ? draft.expiryDate.trim() || undefined
        : undefined,
    })

    setIsEditing(false)
  }

  /**
   * @description Submits a loss / write-off record using domain-free raw values.
   */
  const handleSubmitLoss = (event: FormEvent) => {
    event.preventDefault()
    const qty = parseNumber(lossQty, 0)
    if (qty <= 0) return

    onRecordLoss({
      itemId: item.id,
      quantity: qty,
      kind: 'loss',
      reason: lossReason.trim() || 'Adjustment',
    })

    setLossQty('0')
    setLossReason('')
  }

  const availableLabel = `${item.availableQty} ${item.unit}`
  const reservedLabel =
    item.reservedQty > 0 ? `${item.reservedQty} reserved` : 'No reservations'

  return (
    <article className="flex flex-col justify-between rounded-[8px] border border-border/70 bg-card px-4 py-4 text-[13px] text-foreground/90 shadow-ios-sm">
      {/* Header: name + status + risk */}
      <header className="mb-1.5 flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-foreground">
            {item.name}
          </h3>
          <p className="text-[0.65rem] text-muted-foreground">
            {item.category} · {item.branch}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[0.6rem] font-medium ${riskBadgeClass} ring-1`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {statusLabelMap[statusGroup]}
          </span>
          <span className="text-[0.6rem] text-muted-foreground">
            Freshness: {freshnessLabelMap[freshness]}
          </span>
        </div>
      </header>

      {/* Quantities */}
      <section className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-[8px] bg-muted px-3 py-2">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Available
          </p>
          <p className="text-[0.8rem] font-semibold text-foreground">
            {availableLabel}
          </p>
          <p className="text-[0.62rem] text-muted-foreground">{reservedLabel}</p>
        </div>
        <div className="rounded-[8px] bg-muted px-3 py-2">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Threshold
          </p>
          <p className="text-[0.8rem] font-semibold text-foreground">
            {item.lowStockThreshold} {item.unit}
          </p>
          {item.isPerishable && item.expiryDate && (
            <p className="text-[0.62rem] text-muted-foreground">
              Expiry: {item.expiryDate}
            </p>
          )}
        </div>
      </section>

      {/* Transfer and loss controls */}
      <section className="mb-3 space-y-2 rounded-[8px] bg-muted px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-white">
              <ArrowRightLeft className="h-3 w-3" />
            </span>
            <p className="text-[0.65rem] font-semibold text-foreground/90">
              Transfers
            </p>
          </div>
          {activeTransfer ? (
            <span className="text-[0.6rem] text-muted-foreground">
              {transferStatusLabelMap[activeTransfer.status]} ·{' '}
              {activeTransfer.quantity} {item.unit}
            </span>
          ) : (
            <span className="text-[0.6rem] text-muted-foreground/70">
              No active transfer
            </span>
          )}
        </div>

        {activeTransfer ? (
          <button
            type="button"
            onClick={() => onAdvanceTransferStatus(activeTransfer.id)}
            className="w-full cursor-pointer rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-white hover:bg-foreground/90"
          >
            Advance transfer status
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onRequestTransfer({
                itemId: item.id,
                fromBranch: item.branch,
                toBranch: item.branch === 'Kedamaian' ? 'Pahoman' : 'Kedamaian',
                quantity: Math.min(item.availableQty, 10),
              })
            }
            className="w-full cursor-pointer rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-white hover:bg-foreground/90"
          >
            Request transfer suggestion
          </button>
        )}

        <form
          className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.9fr)]"
          onSubmit={handleSubmitLoss}
        >
          <div className="space-y-0.5">
            <label className="text-xs font-medium text-muted-foreground">
              Loss / write-off
            </label>
            <input
              type="number"
              min={0}
              value={lossQty}
              onChange={(event) => setLossQty(event.target.value)}
              className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="space-y-0.5">
            <label className="text-xs font-medium text-muted-foreground">
              Reason
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={lossReason}
                onChange={(event) => setLossReason(event.target.value)}
                className="h-9 flex-1 rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                placeholder="Damaged, expired…"
              />
              <button
                type="submit"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] bg-destructive/10 text-destructive ring-1 ring-destructive/15 hover:bg-destructive/15"
                aria-label="Record loss"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Footer: edit toggle and audit info */}
      <footer className="mt-1 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
        <button
          type="button"
          onClick={() => {
            setIsEditing((prev) => !prev)
            setDraft({
              name: item.name,
              availableQty: item.availableQty.toString(),
              reservedQty: item.reservedQty.toString(),
              lowStockThreshold: item.lowStockThreshold.toString(),
              unit: item.unit,
              expiryDate: item.expiryDate ?? '',
            })
          }}
          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ThermometerSun className="h-3.5 w-3.5 text-muted-foreground/70" />
          {isEditing ? 'Cancel edit' : 'Edit item'}
        </button>
        <span className="inline-flex items-center gap-1 text-[0.6rem] text-muted-foreground/70">
          <PackageOpen className="h-3 w-3" />
          {events.length} events
        </span>
      </footer>

      {isEditing && (
        <section className="mt-3 space-y-2 rounded-[8px] bg-muted px-3 py-3">
          <div className="space-y-0.5">
            <label className="text-xs font-medium text-muted-foreground">
              Name
            </label>
            <input
              type="text"
              value={draft.name}
              onChange={(event) =>
                handleDraftChange('name', event.target.value)
              }
              className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="space-y-0.5">
              <label className="text-xs font-medium text-muted-foreground">
                Available
              </label>
              <input
                type="number"
                min={0}
                value={draft.availableQty}
                onChange={(event) =>
                  handleDraftChange('availableQty', event.target.value)
                }
                className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-xs font-medium text-muted-foreground">
                Reserved
              </label>
              <input
                type="number"
                min={0}
                value={draft.reservedQty}
                onChange={(event) =>
                  handleDraftChange('reservedQty', event.target.value)
                }
                className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-xs font-medium text-muted-foreground">
                Threshold
              </label>
              <input
                type="number"
                min={0}
                value={draft.lowStockThreshold}
                onChange={(event) =>
                  handleDraftChange(
                    'lowStockThreshold',
                    event.target.value,
                  )
                }
                className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="space-y-0.5">
              <label className="text-xs font-medium text-muted-foreground">
                Unit
              </label>
              <input
                type="text"
                value={draft.unit}
                onChange={(event) =>
                  handleDraftChange('unit', event.target.value)
                }
                className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>
            {item.isPerishable && (
              <div className="space-y-0.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Expiry date
                </label>
                <DatePickerField
                  value={draft.expiryDate}
                  onChange={(value) =>
                    handleDraftChange('expiryDate', value)
                  }
                  className="h-9 rounded-[10px] bg-card text-[13px]"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium text-muted-foreground hover:bg-card"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="cursor-pointer rounded-full bg-foreground px-5 py-2 text-[13px] font-medium text-white hover:bg-foreground/90"
            >
              Save
            </button>
          </div>
        </section>
      )}
    </article>
  )
}

export default StockItemCard
