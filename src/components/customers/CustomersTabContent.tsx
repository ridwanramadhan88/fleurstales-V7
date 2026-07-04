/**
 * @file CustomersTabContent.tsx
 * @description CRM Customers tab:
 * - Uses customerStore for base profiles (name, phone, email, birthday, branch).
 * - Joins with Orders data from ordersStore via customerDomain to compute:
 *   - Lifetime spend
 *   - Order count and recency
 *   - Average order value
 *   - Most used branch
 *   - Segment (New / Regular / VIP)
 * - Provides search (name / phone / email), segment filters, and sort options.
 * - Shows per-customer CRM cards and a full profile drawer with order history.
 *
 * Data flow: customerStore + ordersStore (data) → customerDomain (logic) → UI.
 */

import type { FC } from 'react'
import { useMemo, useState } from 'react'
import type { OrderTableRow } from '../../types/orders'
import { useOrdersStore } from '../../store/ordersStore'
import { useCustomerStore } from '../../store/customerStore'
import {
  CustomerFiltersBar,
  type CustomerSegmentFilter,
  type CustomerSortOption,
} from './CustomerFiltersBar'
import { CustomerListItem } from './CustomerListItem'
import { CustomerProfileDrawer } from './CustomerProfileDrawer'
import {
  buildEnrichedCustomers,
  filterAndSortCustomers,
  computeCustomersOverview,
  getOrdersForCustomer,
  type EnrichedCustomer,
} from '../../domain/customerDomain'

/**
 * @description Customers CRM tab content.
 */
export const CustomersTabContent: FC = () => {
  const { customers } = useCustomerStore()
  const allOrders = useOrdersStore((state) => state.orders)

  const [searchQuery, setSearchQuery] = useState('')
  const [segmentFilter, setSegmentFilter] =
    useState<CustomerSegmentFilter>('all')
  const [sortOption, setSortOption] =
    useState<CustomerSortOption>('most_recent')
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  )

  /**
   * @description Enriched customers with metrics and search haystack.
   */
  const enrichedCustomers: EnrichedCustomer[] = useMemo(
    () => buildEnrichedCustomers(customers, allOrders),
    [customers, allOrders],
  )

  /**
   * @description List after applying search, segment, and sort rules.
   */
  const displayed: EnrichedCustomer[] = useMemo(
    () =>
      filterAndSortCustomers(
        enrichedCustomers,
        searchQuery,
        segmentFilter,
        sortOption,
      ),
    [enrichedCustomers, searchQuery, segmentFilter, sortOption],
  )

  /**
   * @description Overall CRM overview stats.
   */
  const overview = useMemo(
    () => computeCustomersOverview(enrichedCustomers),
    [enrichedCustomers],
  )

  const formatter = new Intl.NumberFormat('id-ID')
  const avgOrdersPerCustomerLabel = overview.avgOrdersPerCustomer.toFixed(1)

  const selectedEnriched =
    selectedCustomerId != null
      ? enrichedCustomers.find(
          (item) => item.profile.id === selectedCustomerId,
        ) ?? null
      : null

  const selectedCustomerOrders: OrderTableRow[] =
    selectedEnriched != null
      ? getOrdersForCustomer(selectedEnriched.profile, allOrders)
      : []

  return (
    <section className="space-y-3">
      {/* Top CRM summary */}
      <section
        aria-label="Customer CRM overview"
        className="rounded-2xl bg-card px-3 py-3 shadow-ios-sm ring-1 ring-border/60 sm:px-4"
      >
        <header className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Customers
            </h1>
            <p className="text-[0.7rem] text-muted-foreground">
              Understand customer value, behavior, and history in seconds.
            </p>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 min-[420px]:gap-4 sm:grid-cols-4">
          <div className="rounded-2xl bg-muted px-3 py-2">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
              Total customers
            </p>
            <p className="text-xl font-semibold text-foreground">
              {overview.totalCustomers}
            </p>
          </div>
          <div className="rounded-2xl bg-warning/10 px-3 py-2">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-warning">
              VIP customers
            </p>
            <p className="text-xl font-semibold text-warning">
              {overview.vipCount}
            </p>
          </div>
          <div className="rounded-2xl bg-success/10 px-3 py-2">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-success">
              Lifetime revenue
            </p>
            <p className="text-xl font-semibold text-success">
              Rp {formatter.format(overview.totalLifetimeRevenue)}
            </p>
          </div>
          <div className="rounded-2xl bg-foreground px-3 py-2">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-white/80">
              Avg orders / customer
            </p>
            <p className="text-xl font-semibold text-white">
              {avgOrdersPerCustomerLabel}
            </p>
          </div>
        </div>
      </section>

      {/* Filters */}
      <CustomerFiltersBar
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        segmentFilter={segmentFilter}
        onSegmentFilterChange={setSegmentFilter}
        sortOption={sortOption}
        onSortOptionChange={setSortOption}
      />

      {/* Customer list */}
      <section
        aria-label="Customer list"
        className="space-y-2 rounded-2xl bg-muted/60 px-3 py-3 ring-1 ring-border/60 sm:px-4"
      >
        {displayed.length === 0 ? (
          <p className="rounded-2xl bg-card px-3 py-3 text-[0.75rem] text-muted-foreground">
            No customers match this filter. Try adjusting the search or segment
            filters.
          </p>
        ) : (
          <div className="space-y-2">
            {displayed.map((item) => (
              <CustomerListItem
                key={item.profile.id}
                customer={item.profile}
                metrics={item.metrics}
                onOpenProfile={() => setSelectedCustomerId(item.profile.id)}
              />
            ))}
          </div>
        )}
      </section>

      {selectedEnriched && (
        <CustomerProfileDrawer
          customer={selectedEnriched.profile}
          metrics={selectedEnriched.metrics}
          orders={selectedCustomerOrders}
          onClose={() => setSelectedCustomerId(null)}
        />
      )}
    </section>
  )
}

export default CustomersTabContent