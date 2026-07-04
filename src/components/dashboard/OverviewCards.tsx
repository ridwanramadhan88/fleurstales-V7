/**
 * @file OverviewCards.tsx
 * @description Dashboard overview statistic cards for orders, revenue, at-risk orders, and low stock alerts.
 *              Optimized for mobile with a clean 2x2 card grid that mirrors the provided design.
 */

import type { FC } from 'react'

/**
 * @description Props for an individual statistic card.
 */
interface StatCardProps {
  /** Upper label, typically section name in uppercase. */
  label: string
  /** Main numeric or monetary value. */
  value: string
  /** Supporting caption below the main value. */
  helper: string
  /** Tailwind classes applied to the helper text (e.g., success / danger). */
  helperClassName: string
  /** Optional additional classes for the value text to fine-tune hierarchy. */
  valueClassName?: string
}

/**
 * @description Reusable statistic card with soft container, clear hierarchy, and mobile-friendly spacing.
 */
const StatCard: FC<StatCardProps> = ({
  label,
  value,
  helper,
  helperClassName,
  valueClassName,
}) => {
  return (
    <article className="flex min-h-[132px] flex-col justify-between rounded-[8px] bg-card px-5 py-4 shadow-ios-sm ring-1 ring-border/70">
      <header className="mb-3">
        <p className="text-[0.66rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
          {label}
        </p>
      </header>
      <div className="space-y-1">
        <p
          className={
            valueClassName ??
            'font-display text-3xl font-semibold leading-tight text-foreground'
          }
        >
          {value}
        </p>
        <p className={helperClassName}>{helper}</p>
      </div>
    </article>
  )
}

/**
 * @description Grid of four key KPIs displayed at the top of the dashboard.
 *              On mobile this renders as a 2x2 grid closely matching the provided reference layout.
 */
export const OverviewCards: FC = () => {
  return (
    <section
      aria-label="Today dashboard overview"
      className="mt-1"
    >
      <div className="grid grid-cols-2 gap-3 min-[420px]:gap-4 lg:grid-cols-4">
        {/* Orders today */}
        <StatCard
          label="Orders today"
          value="7"
          helper="+3 vs yesterday"
          helperClassName="text-xs font-medium text-success"
        />

        {/* Revenue today */}
        <StatCard
          label="Revenue today"
          value="Rp 590.000"
          valueClassName="font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl"
          helper="+12%"
          helperClassName="text-xs font-medium text-success"
        />

        {/* At-risk / late */}
        <StatCard
          label="At-risk / late"
          value="2"
          helper="Needs attention"
          helperClassName="text-xs font-medium text-destructive"
        />

        {/* Low stock alerts */}
        <StatCard
          label="Low stock alerts"
          value="2"
          helper="Review inventory"
          helperClassName="text-xs font-medium text-destructive"
        />
      </div>
    </section>
  )
}

export default OverviewCards
