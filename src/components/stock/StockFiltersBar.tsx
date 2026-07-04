/**
 * @file StockFiltersBar.tsx
 * @description Operational filters for the Stock tab:
 * - Status (All, Low stock, Expired, In transit).
 * - Product category.
 *
 * Filtering semantics (status/category values) are defined in the stock domain
 * layer; this component only renders controls.
 */

import type { FC } from 'react'
import type { StockCategory } from '../../store/stockStore'
import type {
  StockCategoryFilter,
  StockStatusFilter,
} from '../../domain/stockDomain'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { FilterChip } from '../ui/chip'

/**
 * @description Props for the StockFiltersBar component.
 */
export interface StockFiltersBarProps {
  /** Currently active status filter. */
  statusFilter: StockStatusFilter
  /** Handler for changing status filter. */
  onStatusFilterChange: (value: StockStatusFilter) => void
  /** Currently active category filter. */
  categoryFilter: StockCategoryFilter
  /** Handler for changing category filter. */
  onCategoryFilterChange: (value: StockCategoryFilter) => void
  /** Categories present in the current data set. */
  availableCategories: StockCategory[]
  /** Label for the branch scope (for display only). */
  branchLabel: string
}

/**
 * @description Filter bar for Stock items with status + category filters.
 */
export const StockFiltersBar: FC<StockFiltersBarProps> = ({
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  availableCategories,
  branchLabel,
}) => {
  const statusOptions: { id: StockStatusFilter; label: string }[] = [
    { id: 'all', label: 'All items' },
    { id: 'low', label: 'Low stock' },
    { id: 'expired', label: 'Expired' },
    { id: 'in_transit', label: 'In transit' },
  ]

  const categoryOptions: { id: StockCategoryFilter; label: string }[] = [
    { id: 'all', label: 'All categories' },
    ...availableCategories.map((category) => ({
      id: category as StockCategoryFilter,
      label: category,
    })),
  ]

  return (
    <section
      aria-label="Stock filters"
      className="grid gap-3 rounded-[8px] bg-card p-3 shadow-ios-sm ring-1 ring-border/70 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
    >
      <div className="space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Filters
        </p>
        <p className="text-[13px] text-muted-foreground">
          {branchLabel}
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 gap-1 overflow-x-auto rounded-full bg-muted p-1">
          {statusOptions.map((option) => {
            const isActive = statusFilter === option.id
            return (
              <FilterChip
                key={option.id}
                onClick={() => onStatusFilterChange(option.id)}
                active={isActive}
                className="shrink-0"
              >
                {option.label}
              </FilterChip>
            )
          })}
        </div>

        <Select
          value={categoryFilter}
          onValueChange={(value) =>
            onCategoryFilterChange(value as StockCategoryFilter)
          }
        >
          <SelectTrigger className="h-9 min-w-[11rem] rounded-full border border-border bg-background px-3 py-1.5 text-[13px] shadow-ios-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {categoryOptions.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </section>
  )
}

export default StockFiltersBar

// Re-export domain filter types so other UI modules can depend on them via this file.
export type {
  StockStatusFilter,
  StockCategoryFilter,
} from '../../domain/stockDomain'
