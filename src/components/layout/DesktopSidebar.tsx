/**
 * @file DesktopSidebar.tsx
 * @description Responsive left sidebar navigation for the Fleurstales dashboard on desktop screens.
 * Includes brand, branch selector, primary navigation, and an admin-only TV Dashboard entry.
 */

import type { FC, ReactNode } from 'react'
import {
  LayoutDashboard,
  ShoppingBag,
  Boxes,
  Users2,
  MonitorPlay,
  Receipt,
  Clock3,
  Flower2,
  BarChart3,
  LogOut,
} from 'lucide-react'
import type { AppTabId } from '../../pages/Home'
import { useUserStore } from '../../store/userStore'
import { canAccessSection } from '../../config/permissions'

/**
 * @description Props for the desktop sidebar navigation.
 */
export interface DesktopSidebarProps {
  /** Currently active section. */
  activeTab: AppTabId
  /** Change the active section (kept in sync with Home + bottom tab bar). */
  onTabChange: (tab: AppTabId) => void
  /** Active branch filter. */
  activeBranch: 'Kedamaian' | 'Pahoman'
  /** Handler to switch active branch. */
  onBranchChange: (branch: 'Kedamaian' | 'Pahoman') => void
  /**
   * @description Optional handler to open the TV Dashboard overlay.
   * Only rendered for Admin/Owner roles on desktop.
   */
  onOpenTvDashboard?: () => void
  /**
   * @description Optional handler to sign out of the demo session and
   * return to the role-select login screen.
   */
  onSignOut?: () => void
}

/**
 * @description Internal button component for navigation items in the sidebar, macOS source-list style.
 */
const SidebarNavButton: FC<{
  label: string
  icon: ReactNode
  active?: boolean
  disabled?: boolean
  onClick?: () => void
}> = ({ label, icon, active = false, disabled = false, onClick }) => {
  const clickable = Boolean(onClick) && !disabled

  return (
    <button
      type="button"
      className={`group flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[0.82rem] font-medium transition-all duration-150 ${
        active
          ? 'bg-card text-foreground shadow-ios-sm ring-1 ring-border/80'
          : disabled
            ? 'cursor-not-allowed text-muted-foreground/40'
            : 'text-foreground/68 hover:bg-card/70 hover:text-foreground'
      }`}
      onClick={clickable ? onClick : undefined}
      disabled={disabled}
      aria-current={active ? 'page' : undefined}
    >
      <span
        className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center ${
          active ? 'text-primary' : 'text-muted-foreground/70 group-hover:text-foreground/80'
        }`}
      >
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </button>
  )
}

/**
 * @description Desktop-only left sidebar shell with brand, branch selector, and section navigation.
 * Includes an admin/owner-only "Open TV Dashboard" control that is hidden for other roles.
 */
export const DesktopSidebar: FC<DesktopSidebarProps> = ({
  activeTab,
  onTabChange,
  activeBranch,
  onBranchChange,
  onOpenTvDashboard,
  onSignOut,
}) => {
  const branches: Array<'Kedamaian' | 'Pahoman'> = ['Kedamaian', 'Pahoman']
  const userRole = useUserStore((state) => state.role)
  const userName = useUserStore((state) => state.name)

  const canOpenTvDashboard =
    Boolean(onOpenTvDashboard) && canAccessSection(userRole, 'tv_dashboard')

  const initials = userName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <aside className="hidden min-h-screen w-[248px] flex-col border-r border-border/70 bg-sidebar/95 px-3 py-4 text-sidebar-foreground lg:flex xl:w-[264px]">
      {/* Brand block */}
      <header className="mb-5 flex items-center gap-2 px-1.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-foreground text-background shadow-ios-sm">
          <Flower2 className="h-4 w-4" strokeWidth={2.4} />
        </div>
        <div className="leading-tight">
          <p className="font-display text-[0.86rem] font-semibold tracking-[-0.02em] text-foreground">
            Fleurstales
          </p>
          <p className="text-[0.66rem] text-muted-foreground">Business OS</p>
        </div>
      </header>

      {/* Branch selector */}
      <section className="mb-5 rounded-[14px] bg-card/70 p-1 shadow-ios-sm ring-1 ring-border/70">
        <p className="px-1.5 pt-1 text-[0.62rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground/80">
          Branch
        </p>
        <div className="mt-1.5 flex gap-1">
          {branches.map((branch) => {
            const isActive = branch === activeBranch
            return (
              <button
                key={branch}
                type="button"
                onClick={() => onBranchChange(branch)}
                className={`inline-flex flex-1 items-center justify-center rounded-[9px] px-2 py-1.5 text-[0.72rem] font-semibold tracking-[-0.01em] transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-ios-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                aria-pressed={isActive}
              >
                {branch}
              </button>
            )
          })}
        </div>
      </section>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto" aria-label="Primary">
        <section>
          <p className="mb-1.5 px-2.5 text-[0.62rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground/80">
            Overview
          </p>
          <div className="space-y-0.5">
            <SidebarNavButton
              label="Dashboard"
              icon={<LayoutDashboard className="h-[17px] w-[17px]" aria-hidden="true" />}
              active={activeTab === 'dashboard'}
              onClick={() => onTabChange('dashboard')}
            />
            {canAccessSection(userRole, 'revenue') && (
              <SidebarNavButton
                label="Revenue"
                icon={<BarChart3 className="h-[17px] w-[17px]" aria-hidden="true" />}
                active={activeTab === 'revenue'}
                onClick={() => onTabChange('revenue')}
              />
            )}
            {canAccessSection(userRole, 'orders') && (
              <SidebarNavButton
                label="Orders"
                icon={<ShoppingBag className="h-[17px] w-[17px]" aria-hidden="true" />}
                active={activeTab === 'orders'}
                onClick={() => onTabChange('orders')}
              />
            )}
            {canAccessSection(userRole, 'stock') && (
              <SidebarNavButton
                label="Stock"
                icon={<Boxes className="h-[17px] w-[17px]" aria-hidden="true" />}
                active={activeTab === 'stock'}
                onClick={() => onTabChange('stock')}
              />
            )}
            {canAccessSection(userRole, 'customers') && (
              <SidebarNavButton
                label="Customers"
                icon={<Users2 className="h-[17px] w-[17px]" aria-hidden="true" />}
                active={activeTab === 'customers'}
                onClick={() => onTabChange('customers')}
              />
            )}
            {/* TV Dashboard: admin/owner-only, desktop-only */}
            {canOpenTvDashboard && (
              <SidebarNavButton
                label="Open TV Dashboard"
                icon={<MonitorPlay className="h-[17px] w-[17px]" aria-hidden="true" />}
                onClick={onOpenTvDashboard}
              />
            )}
          </div>
        </section>

        {(canAccessSection(userRole, 'finance') || canAccessSection(userRole, 'hr')) && (
          <section>
            <p className="mb-1.5 px-2.5 text-[0.62rem] font-semibold uppercase tracking-[0.09em] text-muted-foreground/80">
              Finance &amp; HR
            </p>
            <div className="space-y-0.5">
              {canAccessSection(userRole, 'finance') && (
                <SidebarNavButton
                  label="Finance"
                  icon={<Receipt className="h-[17px] w-[17px]" aria-hidden="true" />}
                  active={activeTab === 'finance'}
                  onClick={() => onTabChange('finance')}
                />
              )}
              {canAccessSection(userRole, 'hr') && (
                <SidebarNavButton
                  label="HR"
                  icon={<Clock3 className="h-[17px] w-[17px]" aria-hidden="true" />}
                  active={activeTab === 'hr'}
                  onClick={() => onTabChange('hr')}
                />
              )}
            </div>
          </section>
        )}
      </nav>

      {/* User summary */}
      <footer className="mt-4 rounded-[14px] bg-card/70 px-2.5 py-2 shadow-ios-sm ring-1 ring-border/70">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-[0.66rem] font-semibold text-background">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[0.76rem] font-medium text-foreground">
              {userName}
            </p>
            <p className="text-[0.65rem] text-muted-foreground">
              {userRole === 'owner'
                ? 'Owner'
                : userRole === 'admin'
                  ? 'Admin'
                  : userRole === 'finance'
                    ? 'Finance'
                    : userRole === 'hr'
                      ? 'HR'
                      : 'Employee'}
            </p>
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Switch role / sign out"
              title="Switch role / sign out"
              className="tap-scale flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-black/[0.06] hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </footer>
    </aside>
  )
}
