/**
 * @file CustomerFiltersBar.tsx
 * @description Filter + search bar for the Customers CRM tab:
 * - Global search (name, phone, email).
 * - Segment filter (New / Regular / VIP).
 * - Sort by recency, highest spend, most orders, or name.
 *
 * Semantics for filters and sort options are defined in customerDomain.ts.
 */

import type { FC, ChangeEvent } from 'react'
import { Search } from 'lucide-react'
import type {
  CustomerSegmentFilter,
  CustomerSortOption,
} from '../../domain/customerDomain'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { FilterChip } from '../ui/chip'

/**
 * @description Props for the CustomerFiltersBar component.
 */
export interface CustomerFiltersBarProps {
  /** Current search query across name, phone, email. */
  searchQuery: string
  /** Handler fired when the search query changes. */
  onSearchQueryChange: (value: string) => void
  /** Currently active segment filter. */
  segmentFilter: CustomerSegmentFilter
  /** Handler fired when the segment filter changes. */
  onSegmentFilterChange: (value: CustomerSegmentFilter) => void
  /** Currently selected sort option. */
  sortOption: CustomerSortOption
  /** Handler fired when the sort option changes. */
  onSortOptionChange: (value: CustomerSortOption) => void
}

/**
 * @description Filter bar for the CRM Customers tab.
 */
export const CustomerFiltersBar: FC<CustomerFiltersBarProps> = ({
  searchQuery,
  onSearchQueryChange,
  segmentFilter,
  onSegmentFilterChange,
  sortOption,
  onSortOptionChange,
}) => {
  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSearchQueryChange(event.target.value)
  }

  const segmentOptions: { id: CustomerSegmentFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'new', label: 'New' },
    { id: 'regular', label: 'Regular' },
    { id: 'vip', label: 'VIP' },
  ]

  const sortOptions: { id: CustomerSortOption; label: string }[] = [
    { id: 'most_recent', label: 'Most recent activity' },
    { id: 'highest_spend', label: 'Highest spending' },
    { id: 'most_orders', label: 'Most orders' },
    { id: 'name_az', label: 'Name A–Z' },
  ]

  return (
    <section
      aria-label="Customer filters"
      className="grid gap-3 rounded-[8px] bg-card p-3 shadow-ios-sm ring-1 ring-border/70 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Customers
        </p>
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground shadow-ios-sm">
          <Search className="h-3.5 w-3.5 text-muted-foreground/70" />
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search name, phone, or email"
            className="h-6 min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
          />
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 gap-1 overflow-x-auto rounded-full bg-muted p-1">
          {segmentOptions.map((option) => {
            const isActive = segmentFilter === option.id
            return (
              <FilterChip
                key={option.id}
                onClick={() => onSegmentFilterChange(option.id)}
                active={isActive}
                className="shrink-0"
              >
                {option.label}
              </FilterChip>
            )
          })}
        </div>

        <Select
          value={sortOption}
          onValueChange={(value) =>
            onSortOptionChange(value as CustomerSortOption)
          }
        >
          <SelectTrigger className="h-9 min-w-[11rem] rounded-full border border-border bg-background px-3 py-1.5 text-[13px] shadow-ios-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {sortOptions.map((option) => (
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

export default CustomerFiltersBar

// Re-export domain types so other UI modules can import via this file.
export type {
  CustomerSegmentFilter,
  CustomerSortOption,
} from '../../domain/customerDomain'
