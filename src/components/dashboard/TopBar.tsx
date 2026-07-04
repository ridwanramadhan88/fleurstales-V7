/**
 * @file TopBar.tsx
 * @description Top navigation bar for the Fleurstales dashboard with brand, branch selector,
 * online status, notifications, and user profile. Global search has been removed so that
 * page-level filters (e.g. Orders search) remain the primary search affordance.
 *
 * On small screens the header collapses into two rows:
 * - Row 1: Logo + Online pill + Profile
 * - Row 2: Branch selector + Notifications
 * This avoids horizontal overflow and keeps the layout stable.
 */

import type { FC } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Bell, ChevronDown, Flower2, LogOut } from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import type { BranchId } from '../../types/orders'

/**
 * @description Props for the TopBar component.
 */
export interface TopBarProps {
  /** Currently active branch label. */
  activeBranch?: BranchId
  /** Callback when branch is changed from the selector. */
  onBranchChange?: (branch: BranchId) => void
  /** Optional handler fired when the notifications bell is clicked. */
  onOpenNotifications?: () => void
  /**
   * @description Optional handler to sign out of the demo session and
   * return to the role-select login screen. Wired to the mobile profile pill.
   */
  onSignOut?: () => void
}

/**
 * @description Top navigation bar with brand, branch switcher, date, online status,
 * notifications, and user profile.
 *
 * Layout behavior:
 * - Mobile (<768px): two-row stacked header, no horizontal scroll.
 *   Row 1: Logo + "Online" pill + Profile.
 *   Row 2: Branch selector + Notifications.
 * - Desktop (≥768px): compact single-row layout, brand omitted (shown in sidebar instead).
 */
export const TopBar: FC<TopBarProps> = ({
  activeBranch = 'Kedamaian',
  onBranchChange,
  onOpenNotifications,
  onSignOut,
}) => {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

  const [branchMenuOpen, setBranchMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const userName = useUserStore((state) => state.name)
  const userRole = useUserStore((state) => state.role)
  const profileMenuRef = useRef<HTMLDivElement | null>(null)

  const roleLabel =
    userRole === 'owner'
      ? 'Owner'
      : userRole === 'admin'
        ? 'Admin'
        : userRole === 'finance'
          ? 'Finance'
          : userRole === 'hr'
            ? 'HR'
            : 'Employee'

  const initials = userName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  /**
   * @description Available branches for selection.
   */
  const branches: BranchId[] = ['Kedamaian', 'Pahoman']

  /** @description Ref for the branch menu container used for click-outside handling. */
  const branchMenuRef = useRef<HTMLDivElement | null>(null)

  /**
   * @description Handles branch selection from the dropdown.
   */
  const handleSelectBranch = (branch: BranchId) => {
    onBranchChange?.(branch)
    setBranchMenuOpen(false)
  }

  /**
   * @description Closes the branch menu when clicking outside its bounds or pressing Escape.
   */
  useEffect(() => {
    if (!branchMenuOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (
        branchMenuRef.current &&
        !branchMenuRef.current.contains(event.target as Node)
      ) {
        setBranchMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBranchMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [branchMenuOpen])

  /**
   * @description Closes the mobile profile menu when clicking outside its
   * bounds or pressing Escape.
   */
  useEffect(() => {
    if (!profileMenuOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [profileMenuOpen])

  return (
    <header className="sticky top-0 z-20 border-b border-border/60 glass-surface px-4 pb-3.5 pt-2.5 sm:px-6 sm:py-3 lg:px-8">
      <div className="flex max-w-full flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Row 1 (mobile): brand + online status + profile */}
        <div className="flex max-w-full items-center justify-between gap-2 sm:flex-1 sm:min-w-0 sm:justify-start sm:gap-3">
          {/* Brand + context (hidden on desktop — sidebar owns brand identity there) */}
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px] bg-foreground text-background shadow-ios-sm">
              <Flower2 className="h-4 w-4" strokeWidth={2.4} />
            </div>
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-display text-sm font-semibold tracking-[-0.02em] text-foreground">
                Fleurstales OS
              </span>
              <span className="text-[13px] text-muted-foreground">{today}</span>
            </div>
          </div>

          {/* Desktop-only date label */}
          <span className="hidden text-sm font-medium text-muted-foreground lg:block">
            {today}
          </span>

          {/* Online pill + profile (right side on mobile row 1) */}
          <div className="ml-auto flex flex-shrink-0 items-center gap-1.5 sm:ml-0 sm:gap-2">
            <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-card px-2.5 py-1 text-[13px] font-semibold text-success shadow-ios-sm ring-1 ring-border/70 sm:px-3 sm:py-1.5 sm:text-[13px]">
              <span className="inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-success" />
              <span className="truncate">Online</span>
            </span>

            <div className="relative lg:hidden" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                className="tap-scale flex items-center gap-1.5 rounded-full bg-card px-2 py-1 text-xs text-foreground shadow-ios-sm ring-1 ring-border/70 transition hover:bg-accent sm:px-2.5 sm:py-1.5"
              >
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">
                  {initials}
                </div>
                <span className="hidden sm:inline">{roleLabel}</span>
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              </button>

              {profileMenuOpen && (
                <div className="animate-pop-in absolute right-0 z-20 mt-1.5 w-44 max-w-[75vw] rounded-2xl border border-border/70 bg-popover/95 p-1.5 text-xs text-foreground shadow-ios-lg backdrop-blur-xl">
                  <div className="px-2.5 py-1.5">
                    <p className="truncate text-[13px] font-medium text-foreground">
                      {userName}
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      {roleLabel}
                    </p>
                  </div>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        onSignOut()
                      }}
                      className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Switch role / sign out
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2 (mobile): branch selector + notifications */}
        <div className="mt-1 flex max-w-full items-center justify-between gap-2 sm:mt-0 sm:w-auto sm:justify-end sm:gap-2.5">
          {/* Branch selector */}
          <div className="relative min-w-0 flex-1 sm:flex-none" ref={branchMenuRef}>
            <button
              type="button"
              onClick={() => setBranchMenuOpen((open) => !open)}
              className="tap-scale inline-flex w-full max-w-full items-center gap-1.5 truncate rounded-full bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-ios-sm ring-1 ring-border/70 transition hover:bg-accent sm:w-auto"
              aria-haspopup="listbox"
              aria-expanded={branchMenuOpen}
            >
              <span className="truncate">{activeBranch}</span>
              <ChevronDown className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            </button>

            {branchMenuOpen && (
              <div className="animate-pop-in absolute right-0 z-20 mt-1.5 w-40 max-w-[75vw] rounded-2xl border border-border/70 bg-popover/95 p-1.5 text-xs text-foreground shadow-ios-lg backdrop-blur-xl">
                {branches.map((branch) => (
                  <button
                    key={branch}
                    type="button"
                    onClick={() => handleSelectBranch(branch)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition hover:bg-accent ${
                      branch === activeBranch ? 'font-semibold text-primary' : ''
                    }`}
                  >
                    <span className="truncate">{branch}</span>
                    {branch === activeBranch && (
                      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notifications */}
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => onOpenNotifications?.()}
            className="tap-scale flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-card text-foreground shadow-ios-sm ring-1 ring-border/70 transition hover:bg-accent"
          >
            <span className="relative inline-flex">
              <Bell className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-2 w-2 rounded-full bg-primary ring-2 ring-[hsl(var(--card))]" />
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default TopBar
