/**
 * @file StockSummaryCards.tsx
 * @description Top-level summary cards for the Stock tab:
 * - Total available units.
 * - Low stock item count.
 * - Expired / near-expiry items.
 * - In-transit transfers.
 *
 * UI here only renders values derived by the stock domain layer.
 */

import type { FC } from 'react'
import type { StockItem, StockTransfer } from '../../store/stockStore'
import { getStockSummary } from '../../domain/stockDomain'

/**
 * @description Props for the StockSummaryCards component.
 */
export interface StockSummaryCardsProps {
  /** Stock items currently in scope (usually for one branch). */
  items: StockItem[]
  /** All transfer records for the current branch scope. */
  transfers: StockTransfer[]
}

/**
 * @description Internal reusable summary card component.
 */
const SummaryCard: FC<{
  label: string
  value: string
  helper: string
  tone?: 'default' | 'danger' | 'warning' | 'success'
}> = ({ label, value, helper, tone = 'default' }) => {
  const toneClasses =
    tone === 'danger'
      ? 'bg-destructive/10 text-destructive'
      : tone === 'warning'
        ? 'bg-warning/10 text-warning'
        : tone === 'success'
          ? 'bg-success/10 text-success'
          : 'bg-muted text-foreground'

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-[0_18px_40px_rgba(15,23,42,0.04)]">
      <header className="mb-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          {label}
        </p>
      </header>
      <div className="space-y-0.5">
        <p className="text-2xl font-semibold leading-tight tracking-tight text-foreground">
          {value}
        </p>
        <p
          className={`inline-flex rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${toneClasses}`}
        >
          {helper}
        </p>
      </div>
    </article>
  )
}

/**
 * @description Summary cards for the Stock operational dashboard.
 */
export const StockSummaryCards: FC<StockSummaryCardsProps> = ({
  items,
  transfers,
}) => {
  const summary = getStockSummary(items, transfers)

  return (
    <section
      aria-label="Stock overview summary"
      className="rounded-2xl bg-card px-3 py-3 shadow-ios-sm ring-1 ring-border/60 sm:px-4"
    >
      <header className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Stock overview
          </h2>
          <p className="text-[0.7rem] text-muted-foreground">
            Availability, freshness, and branch transfers.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 min-[420px]:gap-4 sm:grid-cols-4">
        <SummaryCard
          label="Total available"
          value={summary.totalAvailable.toString()}
          helper="Units available for orders"
          tone="success"
        />
        <SummaryCard
          label="Low stock items"
          value={summary.lowStockCount.toString()}
          helper="Review and restock soon"
          tone={summary.lowStockCount > 0 ? 'warning' : 'default'}
        />
        <SummaryCard
          label="Expiry risk"
          value={summary.expiredOrNearCount.toString()}
          helper="Expired / near expiry items"
          tone={summary.expiredOrNearCount > 0 ? 'danger' : 'default'}
        />
        <SummaryCard
          label="In-transit stock"
          value={summary.activeTransferCount.toString()}
          helper="Branch transfers in motion"
          tone={summary.activeTransferCount > 0 ? 'warning' : 'default'}
        />
      </div>
    </section>
  )
}

export default StockSummaryCards