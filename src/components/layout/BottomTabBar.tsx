/**
 * @file BottomTabBar.tsx
 * @description iOS-style bottom tab bar with a centered New Order button.
 */

import type { FC } from 'react'
import { Boxes, Home, Plus, ReceiptText, Users } from 'lucide-react'
import type { AppTabId } from '../../pages/Home'
import { canAccessSection, canEditSection } from '../../config/permissions'
import { useUserStore } from '../../store/userStore'

/**
 * @description Available bottom tab identifiers.
 */
export type BottomTabId = 'dashboard' | 'orders' | 'stock' | 'customers'

/**
 * @description Props for the BottomTabBar component.
 */
export interface BottomTabBarProps {
  /**
   * Currently active section. Accepts the full AppTabId set (e.g. 'revenue')
   * since sections outside the four tab-bar slots can still be active when
   * reached via the desktop sidebar or an in-page shortcut; the bar simply
   * shows no tab as selected in that case.
   */
  activeTab: AppTabId
  /** Callback fired when user selects a different tab. */
  onTabChange: (tab: BottomTabId) => void
  /** Optional handler to open the New Order sheet from the center button. */
  onOpenNewOrder?: () => void
}

/**
 * @description Fixed bottom navigation bar with four primary tabs and a centered New Order button.
 */
export const BottomTabBar: FC<BottomTabBarProps> = ({
  activeTab,
  onTabChange,
  onOpenNewOrder,
}) => {
  const userRole = useUserStore((state) => state.role)
  const canCreateOrder = canEditSection(userRole, 'orders')
  const tabs: {
    id: BottomTabId
    label: string
    icon: FC<{ className?: string; strokeWidth?: number }>
  }[] = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'orders', label: 'Orders', icon: ReceiptText },
    { id: 'stock', label: 'Stock', icon: Boxes },
    { id: 'customers', label: 'Customers', icon: Users },
  ]
  const visibleTabs = tabs.filter((tab) => canAccessSection(userRole, tab.id))
  const beforeActionTabs = visibleTabs.filter(
    (tab) => tab.id === 'dashboard' || tab.id === 'orders',
  )
  const afterActionTabs = visibleTabs.filter(
    (tab) => tab.id === 'stock' || tab.id === 'customers',
  )

  /**
   * @description Renders a single tab button.
   */
  const renderTabButton = (tab: (typeof tabs)[number]) => {
    const Icon = tab.icon
    const isActive = tab.id === activeTab

    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onTabChange(tab.id)}
        className={`tap-scale flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[8px] px-1.5 text-[11px] font-semibold transition ${
          isActive
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground/72 hover:bg-muted hover:text-foreground'
        }`}
        aria-label={tab.label}
        aria-current={isActive ? 'page' : undefined}
      >
        <Icon
          className="h-[21px] w-[21px]"
          strokeWidth={isActive ? 2.35 : 2}
        />
        <span className="leading-none">{tab.label}</span>
      </button>
    )
  }

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border/70 bg-background/92 pb-[max(env(safe-area-inset-bottom),0px)] shadow-[0_-12px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:static sm:mt-3 sm:flex sm:justify-center sm:border-none sm:bg-transparent sm:pb-0 sm:shadow-none sm:backdrop-blur-none"
    >
      <div
        className="mx-auto grid w-full max-w-md items-center gap-1 px-3 py-2 sm:max-w-3xl sm:rounded-[12px] sm:bg-card sm:px-4 sm:py-2 sm:shadow-ios-sm sm:ring-1 sm:ring-border/70"
        style={{
          gridTemplateColumns: `repeat(${visibleTabs.length + (canCreateOrder ? 1 : 0)}, minmax(0, 1fr))`,
        }}
      >
        {beforeActionTabs.map(renderTabButton)}

        {canCreateOrder && (
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => onOpenNewOrder?.()}
              className="tap-scale flex h-[52px] w-[52px] items-center justify-center rounded-[16px] bg-primary text-primary-foreground shadow-[0_14px_26px_-12px_hsl(var(--primary)/0.85)] transition hover:bg-primary/92"
              aria-label="New order"
            >
              <Plus className="h-6 w-6" strokeWidth={2.4} />
            </button>
          </div>
        )}

        {afterActionTabs.map(renderTabButton)}
      </div>
    </nav>
  )
}
