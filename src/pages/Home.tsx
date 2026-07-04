/**
 * @file Home.tsx
 * @description Fleurstales Home shell with mobile-first layout and a desktop sidebar for the dashboard.
 */

import type { FC } from 'react'
import { useState } from 'react'
import { ArrowRight, BarChart3, CreditCard, Plus, Users } from 'lucide-react'
import { TopBar } from '../components/dashboard/TopBar'
import { OverviewCards } from '../components/dashboard/OverviewCards'
import { ActiveOrdersList } from '../components/dashboard/ActiveOrdersList'
import { PriorityActionsPanel } from '../components/dashboard/PriorityActionsPanel'
import { LiveOperationsStrip } from '../components/dashboard/LiveOperationsStrip'
import { ActivityTimeline } from '../components/dashboard/ActivityTimeline'
import { useUserStore } from '../store/userStore'
import {
  BottomTabBar,
  type BottomTabId,
} from '../components/layout/BottomTabBar'
import { NotificationCenter } from '../components/notifications/NotificationCenter'
import { NewOrderSheet } from '../components/orders/NewOrderSheet'
import {
  OrdersSubTabs,
  type OrdersSubTabId,
} from '../components/orders/OrdersSubTabs'
import { OrdersTableView } from '../components/orders/OrdersTableView'
import { DesktopSidebar } from '../components/layout/DesktopSidebar'
import { TvDashboard } from '../components/orders/TvDashboard'
import { StockTabContent } from '../components/stock/StockTabContent'
import { CustomersTabContent } from '../components/customers/CustomersTabContent'
import { RevenueDashboard } from '../components/dashboard/RevenueDashboard'
import { FinanceTabContent } from '../components/finance/FinanceTabContent'
import { HrTabContent } from '../components/hr/HrTabContent'
import { canAccessSection, canEditSection } from '../config/permissions'
import { useBranchOrderCounts } from '../hooks/useBranchOrders'
import { Button } from '../components/ui/button'
import { StatusChip } from '../components/ui/chip'
import type { DateRange } from 'react-day-picker'

/**
 * @description Full set of top-level sections the Home shell can render.
 * Extends BottomTabId (the 4 mobile tab-bar slots) with sections that are
 * only reachable via the desktop sidebar or an in-page shortcut, such as
 * the Owner-only Revenue dashboard.
 */
export type AppTabId = BottomTabId | 'revenue' | 'finance' | 'hr'

/**
 * @description Returns greeting text and formatted date for the dashboard header.
 */
const getDashboardHeaderMeta = () => {
  const now = new Date()
  const hours = now.getHours()

  const greeting =
    hours < 12 ? 'Good morning' : hours < 18 ? 'Good afternoon' : 'Good evening'

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  return { greeting, formattedDate }
}

/**
 * @description Main Home page for Fleurstales OS with dashboard + tabbed sections and a desktop sidebar layout.
 */
export interface HomePageProps {
  /** Signs the current demo user out, returning to the role-select login screen. */
  onSignOut?: () => void
}

const HomePage: FC<HomePageProps> = ({ onSignOut }) => {
  const [activeBranch, setActiveBranch] = useState<'Kedamaian' | 'Pahoman'>(
    'Kedamaian',
  )
  const [activeTab, setActiveTab] = useState<AppTabId>('dashboard')
  const [isNewOrderOpen, setIsNewOrderOpen] = useState<boolean>(false)
  const userRole = useUserStore((state) => state.role)
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] =
    useState<boolean>(false)
  /**
   * @description Controls visibility of the TV Dashboard overlay (desktop-only).
   */
  const [isTvDashboardOpen, setIsTvDashboardOpen] = useState<boolean>(false)
  const [activeOrdersSubTab, setActiveOrdersSubTab] =
    useState<OrdersSubTabId>('today')
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)

  const { greeting, formattedDate } = getDashboardHeaderMeta()

  /**
   * @description Real, branch-scoped order counts for the Orders tab header
   * chips — previously hardcoded literals that never matched the list below
   * them (bug 1.2). Derived from the same data source OrdersTableView uses,
   * via useBranchOrderCounts, so they can't drift apart again.
   */
  const orderCounts = useBranchOrderCounts(activeBranch)

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar (hidden on mobile) */}
      <DesktopSidebar
        activeBranch={activeBranch}
        onBranchChange={setActiveBranch}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenTvDashboard={() => setIsTvDashboardOpen(true)}
        onSignOut={onSignOut}
      />

      {/* Main vertical layout */}
      <div className="flex min-h-screen flex-1 flex-col">
        <TopBar
          activeBranch={activeBranch}
          onBranchChange={setActiveBranch}
          onOpenNotifications={() => setIsNotificationCenterOpen(true)}
          onSignOut={onSignOut}
        />

        <main className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-5 px-4 py-5 pb-24 sm:px-6 sm:py-7 sm:pb-8 lg:px-8">
          {activeTab === 'dashboard' && (
            <section className="space-y-4 sm:space-y-5 lg:space-y-6">
              <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1">
                  <p className="text-[13px] font-medium text-muted-foreground">
                    {activeBranch} · {formattedDate}
                  </p>
                  <h1 className="font-display text-[1.75rem] font-semibold leading-tight text-foreground sm:text-[2.15rem]">
                    {greeting},{' '}
                    {userRole === 'owner'
                      ? 'Owner'
                      : userRole === 'finance'
                        ? 'Finance'
                        : userRole === 'hr'
                          ? 'HR'
                          : 'Admin'}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('orders')
                    setActiveOrdersSubTab('today')
                  }}
                  className="tap-scale hidden items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground shadow-[0_10px_20px_-10px_hsl(var(--primary)/0.65)] transition hover:bg-primary/90 sm:inline-flex"
                >
                  <span>Open Orders control</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </header>

              {userRole === 'owner' && canAccessSection(userRole, 'revenue') && (
                <>
                  <RevenueDashboard activeBranch={activeBranch} />
                  <ActivityTimeline
                    onOpenCategory={(category) => {
                      if (category === 'Order') setActiveTab('orders')
                      if (category === 'Stock') setActiveTab('stock')
                      if (category === 'Finance') setActiveTab('finance')
                      if (category === 'HR') setActiveTab('hr')
                    }}
                  />
                </>
              )}

              {/* Owner-only shortcut to the Revenue dashboard (desktop has this in the sidebar) */}
              {userRole === 'owner' && canAccessSection(userRole, 'revenue') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('revenue')}
                  className="tap-scale flex min-h-12 items-center justify-between rounded-[8px] bg-foreground px-4 py-3 text-left text-background shadow-ios-sm lg:hidden"
                >
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    <p className="text-[0.85rem] font-semibold">
                      Revenue reports
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {/* Shortcut to the Finance module (visible for Owner view access and Finance edit access) */}
              {canAccessSection(userRole, 'finance') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('finance')}
                  className="tap-scale flex min-h-12 items-center justify-between rounded-[8px] bg-foreground px-4 py-3 text-left text-background shadow-ios-sm lg:hidden"
                >
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    <p className="text-[0.85rem] font-semibold">
                      Transactions &amp; payments
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {/* Shortcut to the HR module (visible for Owner view access and HRD edit access) */}
              {canAccessSection(userRole, 'hr') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('hr')}
                  className="tap-scale flex min-h-12 items-center justify-between rounded-[8px] bg-foreground px-4 py-3 text-left text-background shadow-ios-sm lg:hidden"
                >
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    <p className="text-[0.85rem] font-semibold">
                      Employees &amp; attendance
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {userRole === 'admin' && (
                <OverviewCards />
              )}

              {/* Priority actions: always first, role-aware */ }
              {userRole !== 'owner' && (
                <PriorityActionsPanel
                  activeBranch={activeBranch}
                  role={userRole}
                  onGoToOrders={() => {
                    setActiveTab('orders')
                    setActiveOrdersSubTab('today')
                  }}
                  onGoToStock={() => setActiveTab('stock')}
                />
              )}

              {/* Role-based live operations + KPIs */ }
              {(userRole === 'admin' || userRole === 'owner' || userRole === 'employee') && (
                <section className="space-y-3 rounded-[8px] bg-card p-3 shadow-ios-sm ring-1 ring-border/70 sm:p-4">
                  <LiveOperationsStrip activeBranch={activeBranch} />
                  <div className="mt-3">
                    <ActiveOrdersList activeBranch={activeBranch} />
                  </div>
                </section>
              )}

              {userRole !== 'owner' && (
                <ActivityTimeline
                  onOpenCategory={(category) => {
                    if (category === 'Order') setActiveTab('orders')
                    if (category === 'Stock') setActiveTab('stock')
                    if (category === 'Finance') setActiveTab('finance')
                    if (category === 'HR') setActiveTab('hr')
                  }}
                />
              )}

              {/* Finance-focused view: payment & verification alerts only */ }
              {userRole === 'finance' && (
                <p className="text-[0.7rem] text-muted-foreground">
                  This view is focused on payment, transaction, and verification
                  alerts. Operational controls are available to Admin/Owner.
                </p>
              )}

              {/* HR-focused view: HR alerts only (orders hidden) */ }
              {userRole === 'hr' && (
                <section className="space-y-3 rounded-[8px] bg-card p-4 shadow-ios-sm ring-1 ring-border/70">
                  <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                    HR focus
                  </h2>
                  <p className="text-[0.7rem] text-muted-foreground">
                    Attendance, staffing, and HR-related alerts are surfaced
                    here. Order-level controls remain in the Admin view.
                  </p>
                </section>
              )}
            </section>
          )}

          {activeTab === 'orders' && canAccessSection(userRole, 'orders') && (
            <section className="space-y-3 sm:space-y-4">
              <header className="flex items-center justify-between gap-3 pb-1 sm:pb-2">
                <div className="space-y-1">
                  <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
                    {activeOrdersSubTab === 'today'
                      ? "Today's Order"
                      : activeOrdersSubTab === 'tomorrow'
                        ? "Tomorrow's Order"
                        : "Custom Date's Order"}
                  </h1>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusChip tone="neutral" showDot={false}>
                      Active: {orderCounts.active}
                    </StatusChip>
                    <StatusChip tone="neutral" showDot={false}>
                      Completed: {orderCounts.completed}
                    </StatusChip>
                    <StatusChip
                      tone={orderCounts.needsAttention > 0 ? 'destructive' : 'neutral'}
                      showDot={orderCounts.needsAttention > 0}
                    >
                      Needs attention: {orderCounts.needsAttention}
                    </StatusChip>
                  </div>
                </div>

                {canEditSection(userRole, 'orders') && (
                  <Button type="button" size="lg" onClick={() => setIsNewOrderOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>New order</span>
                  </Button>
                )}
              </header>

              <OrdersSubTabs
                activeTab={activeOrdersSubTab}
                onTabChange={setActiveOrdersSubTab}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
              />

              <OrdersTableView
                activeScope={activeOrdersSubTab}
                activeBranch={activeBranch}
                dateRange={dateRange}
              />
            </section>
          )}

          {activeTab === 'revenue' && canAccessSection(userRole, 'revenue') && (
            <RevenueDashboard activeBranch={activeBranch} />
          )}

          {activeTab === 'finance' && canAccessSection(userRole, 'finance') && (
            <FinanceTabContent activeBranch={activeBranch} />
          )}

          {activeTab === 'hr' && canAccessSection(userRole, 'hr') && (
            <HrTabContent activeBranch={activeBranch} />
          )}

          {activeTab === 'stock' && canAccessSection(userRole, 'stock') && (
            <StockTabContent activeBranch={activeBranch} />
          )}

          {activeTab === 'customers' && canAccessSection(userRole, 'customers') && (
            <CustomersTabContent />
          )}
        </main>

        {/* Mobile bottom tab bar (hidden on desktop) */}
        <div className="lg:hidden">
          <BottomTabBar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onOpenNewOrder={() => setIsNewOrderOpen(true)}
          />
        </div>
      </div>

      {/* New Order sheet overlay, opened from the main button or bottom tab bar */}
      <NewOrderSheet
        open={isNewOrderOpen}
        onClose={() => setIsNewOrderOpen(false)}
        activeBranch={activeBranch}
      />

      <NotificationCenter
        open={isNotificationCenterOpen}
        onClose={() => setIsNotificationCenterOpen(false)}
      />

      {/* TV Dashboard overlay (desktop-only entry via sidebar; read-only) */}
      {isTvDashboardOpen && (
        <TvDashboard onClose={() => setIsTvDashboardOpen(false)} />
      )}
    </div>
  )
}

export default HomePage
