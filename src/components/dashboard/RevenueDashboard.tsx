/**
 * @file RevenueDashboard.tsx
 * @description Owner-only Revenue Dashboard. Presentational component that
 * renders numbers computed entirely by revenueDomain — no business logic
 * lives here. Data is derived from the same combined order set used by
 * Orders + TV Dashboard (live store orders + seeded mock orders), so figures
 * stay consistent across the app.
 */

import type { FC } from 'react'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { useOrdersStore } from '../../store/ordersStore'
import { MOCK_ORDERS_TABLE } from '../orders/OrdersTableView'
import type { BranchId, OrderTableRow } from '../../types/orders'
import {
  getPaymentStatusBreakdown,
  getRevenueByBranch,
  getRevenueSummary,
  getRevenueTrend,
  getSourceBreakdown,
  getTopCustomers,
} from '../../domain/revenueDomain'

/** @description Props for the RevenueDashboard component. */
export interface RevenueDashboardProps {
  /** Active branch selected in the app shell (used as the default scope). */
  activeBranch: BranchId
}

/** @description Shared IDR formatter, following the convention used elsewhere in the app. */
const idrFormatter = new Intl.NumberFormat('id-ID')

/** @description Formats a raw IDR number as "Rp 1.234.000". */
const formatIdr = (value: number): string => `Rp ${idrFormatter.format(Math.round(value))}`

/** @description Human-friendly labels for payment status badges. */
const PAYMENT_STATUS_LABEL: Record<string, string> = {
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
}

/** @description Human-friendly labels for order source badges. */
const SOURCE_LABEL: Record<string, string> = {
  whatsapp: 'WhatsApp',
  walk_in: 'Walk-in',
  customer_app: 'Customer app',
}

/** @description Converts a list of orders into a downloadable CSV string. */
const buildCsv = (orders: OrderTableRow[]): string => {
  const header = [
    'Order number',
    'Customer',
    'Branch',
    'Status',
    'Payment status',
    'Source',
    'Total (IDR)',
    'Created at',
  ]
  const rows = orders.map((order) => [
    order.orderNumber,
    order.customerName,
    order.branch,
    order.status,
    order.paymentStatus,
    order.source,
    String(order.totalIdr),
    order.createdAtLabel,
  ])
  return [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')
}

/** @description Triggers a browser download of a CSV string. */
const downloadCsv = (filename: string, csv: string) => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** @description Small labeled stat card, matching the OverviewCards visual language. */
const RevenueStatCard: FC<{
  label: string
  value: string
  helper?: string
  helperTone?: 'success' | 'destructive' | 'muted'
}> = ({ label, value, helper, helperTone = 'muted' }) => {
  const helperClass =
    helperTone === 'success'
      ? 'text-success'
      : helperTone === 'destructive'
        ? 'text-destructive'
        : 'text-muted-foreground'

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-border/70 bg-card px-5 py-4 shadow-ios">
      <p className="text-[0.66rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
        {label}
      </p>
      <div className="mt-3 space-y-1">
        <p className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          {value}
        </p>
        {helper && (
          <p className={`flex items-center gap-1 text-xs font-medium ${helperClass}`}>
            {helper}
          </p>
        )}
      </div>
    </article>
  )
}

/**
 * @description Owner Revenue Dashboard: totals, trend, branch comparison,
 * top customers, and payment/source breakdowns, with a CSV export action.
 */
export const RevenueDashboard: FC<RevenueDashboardProps> = ({ activeBranch }) => {
  const localOrders = useOrdersStore((state) => state.orders)
  const [branchScope, setBranchScope] = useState<BranchId | 'all'>('all')
  const [trendDays, setTrendDays] = useState<7 | 14 | 30>(14)

  const allOrders = useMemo(
    () => [...localOrders, ...MOCK_ORDERS_TABLE],
    [localOrders],
  )

  const summary = useMemo(
    () => getRevenueSummary(allOrders, { branch: branchScope, windowDays: 30 }),
    [allOrders, branchScope],
  )

  const trend = useMemo(
    () => getRevenueTrend(allOrders, { branch: branchScope, days: trendDays }),
    [allOrders, branchScope, trendDays],
  )

  const branchRevenue = useMemo(() => getRevenueByBranch(allOrders), [allOrders])
  const topCustomers = useMemo(() => getTopCustomers(allOrders, 5), [allOrders])
  const paymentBreakdown = useMemo(() => getPaymentStatusBreakdown(allOrders), [allOrders])
  const sourceBreakdown = useMemo(() => getSourceBreakdown(allOrders), [allOrders])

  const scopedOrdersForExport = useMemo(
    () =>
      branchScope === 'all'
        ? allOrders
        : allOrders.filter((order) => order.branch === branchScope),
    [allOrders, branchScope],
  )

  const handleExport = () => {
    const csv = buildCsv(scopedOrdersForExport)
    const scopeLabel = branchScope === 'all' ? 'all-branches' : branchScope.toLowerCase()
    downloadCsv(`fleurstales-revenue-${scopeLabel}.csv`, csv)
  }

  const maxBranchRevenue = Math.max(1, ...branchRevenue.map((entry) => entry.totalIdr))
  const totalPaymentIdr = Math.max(
    1,
    paymentBreakdown.reduce((sum, entry) => sum + entry.totalIdr, 0),
  )
  const totalSourceIdr = Math.max(
    1,
    sourceBreakdown.reduce((sum, entry) => sum + entry.totalIdr, 0),
  )

  return (
    <section className="space-y-4">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
            Revenue
          </h1>
          <p className="text-[0.78rem] text-muted-foreground">
            Business-wide revenue reporting, Owner-only. Default branch: {activeBranch}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Branch scope selector */}
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted p-1 text-[0.7rem]">
            {(['all', 'Kedamaian', 'Pahoman'] as const).map((option) => {
              const isActive = branchScope === option
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setBranchScope(option)}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    isActive
                      ? 'bg-card text-foreground shadow-ios-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {option === 'all' ? 'All branches' : option}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="tap-scale inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-[0.72rem] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06),0_6px_16px_-4px_hsl(var(--primary)/0.45)] transition hover:brightness-[1.04]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <RevenueStatCard
          label="Revenue (30d)"
          value={formatIdr(summary.totalRevenueIdr)}
          helper={
            summary.growthPercent === null
              ? 'No prior period data'
              : `${summary.growthPercent >= 0 ? '+' : ''}${summary.growthPercent.toFixed(1)}% vs previous 30d`
          }
          helperTone={
            summary.growthPercent === null
              ? 'muted'
              : summary.growthPercent >= 0
                ? 'success'
                : 'destructive'
          }
        />
        <RevenueStatCard
          label="Orders (30d)"
          value={String(summary.orderCount)}
          helper="Excludes cancelled / failed"
          helperTone="muted"
        />
        <RevenueStatCard
          label="Avg. order value"
          value={formatIdr(summary.averageOrderValueIdr)}
          helper="Per completed order"
          helperTone="muted"
        />
        <RevenueStatCard
          label="Branches reporting"
          value={String(branchRevenue.length)}
          helper={branchRevenue.map((entry) => entry.branch).join(' · ') || 'No data yet'}
          helperTone="muted"
        />
      </div>

      {/* Revenue trend */}
      <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-ios sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
              Revenue trend
            </h2>
            <p className="text-[0.72rem] text-muted-foreground">
              Daily revenue, most recent {trendDays} days
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted p-1 text-[0.68rem]">
            {([7, 14, 30] as const).map((option) => {
              const isActive = trendDays === option
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTrendDays(option)}
                  className={`rounded-full px-2.5 py-1 font-medium transition ${
                    isActive
                      ? 'bg-card text-foreground shadow-ios-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {option}d
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-3 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
                interval={trendDays > 14 ? 3 : 1}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) =>
                  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}jt` : `${value / 1000}rb`
                }
                width={40}
              />
              <Tooltip
                cursor={{ stroke: 'hsl(var(--primary))', strokeWidth: 1 }}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid hsl(var(--border))',
                  background: 'hsl(var(--popover))',
                  fontSize: 12,
                }}
                formatter={(value: number) => [formatIdr(value), 'Revenue']}
              />
              <Area
                type="monotone"
                dataKey="totalIdr"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#revenueFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Branch comparison */}
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-ios sm:p-5">
          <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            Branch comparison
          </h2>
          <div className="mt-3 space-y-3">
            {branchRevenue.length === 0 && (
              <p className="text-[0.72rem] text-muted-foreground">No revenue recorded yet.</p>
            )}
            {branchRevenue.map((entry) => (
              <div key={entry.branch}>
                <div className="flex items-center justify-between text-[0.76rem]">
                  <span className="font-medium text-foreground">{entry.branch}</span>
                  <span className="text-muted-foreground">
                    {formatIdr(entry.totalIdr)} · {entry.orderCount} orders
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(entry.totalIdr / maxBranchRevenue) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top customers */}
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-ios sm:p-5">
          <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            Top customers
          </h2>
          <div className="mt-3 space-y-2">
            {topCustomers.length === 0 && (
              <p className="text-[0.72rem] text-muted-foreground">No customer revenue yet.</p>
            )}
            {topCustomers.map((entry, index) => (
              <div
                key={entry.customerName}
                className="flex items-center justify-between rounded-xl bg-muted px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[0.68rem] font-semibold text-primary">
                    {index + 1}
                  </span>
                  <div className="leading-tight">
                    <p className="text-[0.76rem] font-medium text-foreground">
                      {entry.customerName}
                    </p>
                    <p className="text-[0.68rem] text-muted-foreground">
                      {entry.orderCount} order{entry.orderCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <span className="text-[0.76rem] font-semibold text-foreground">
                  {formatIdr(entry.totalIdr)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Payment status breakdown */}
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-ios sm:p-5">
          <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            Payment status
          </h2>
          <div className="mt-3 space-y-2.5">
            {paymentBreakdown.map((entry) => (
              <div key={entry.status}>
                <div className="flex items-center justify-between text-[0.74rem]">
                  <span className="font-medium text-foreground">
                    {PAYMENT_STATUS_LABEL[entry.status] ?? entry.status}
                  </span>
                  <span className="text-muted-foreground">
                    {formatIdr(entry.totalIdr)} · {entry.count}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${
                      entry.status === 'paid'
                        ? 'bg-success'
                        : entry.status === 'partial'
                          ? 'bg-warning'
                          : entry.status === 'unpaid'
                            ? 'bg-destructive'
                            : 'bg-info'
                    }`}
                    style={{ width: `${(entry.totalIdr / totalPaymentIdr) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Source breakdown */}
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-ios sm:p-5">
          <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            Revenue by source
          </h2>
          <div className="mt-3 space-y-2.5">
            {sourceBreakdown.map((entry) => (
              <div key={entry.source}>
                <div className="flex items-center justify-between text-[0.74rem]">
                  <span className="font-medium text-foreground">
                    {SOURCE_LABEL[entry.source] ?? entry.source}
                  </span>
                  <span className="text-muted-foreground">
                    {formatIdr(entry.totalIdr)} · {entry.count}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-info"
                    style={{ width: `${(entry.totalIdr / totalSourceIdr) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default RevenueDashboard
