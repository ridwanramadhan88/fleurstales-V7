/**
 * @file OrdersSubTabs.tsx
 * @description Primary date range scope control for the Orders view.
 * Exposes three scopes: Today, Tomorrow, and Custom Date Range.
 */

import type { FC } from 'react'
import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover'
import { Calendar } from '../ui/calendar'
import { Calendar as CalendarIcon } from 'lucide-react'
import { format } from 'date-fns'
import type { DateRange } from 'react-day-picker'

/**
 * @description Life cycle identifiers for the Orders tabs.
 */
export type OrdersSubTabId = 'today' | 'tomorrow' | 'custom'

/**
 * @description Props for the OrdersSubTabs segmented control.
 */
export interface OrdersSubTabsProps {
  /** Currently active lifecycle tab. */
  activeTab: OrdersSubTabId
  /** Handler fired when the user selects a different lifecycle tab. */
  onTabChange: (tab: OrdersSubTabId) => void
  /** The selected date range for Custom filter. */
  dateRange?: DateRange
  /** Handler fired when the custom date range is modified. */
  onDateRangeChange?: (range: DateRange | undefined) => void
}

export const OrdersSubTabs: FC<OrdersSubTabsProps> = ({
  activeTab,
  onTabChange,
  dateRange,
  onDateRangeChange,
}) => {
  const tabs: { id: OrdersSubTabId; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'tomorrow', label: 'Tomorrow' },
    { id: 'custom', label: 'Custom' },
  ]

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const addDays = (date: Date, days: number) => {
    const next = new Date(date)
    next.setDate(next.getDate() + days)
    return next
  }

  const presetOptions: { label: string; range: DateRange }[] = [
    { label: 'Today', range: { from: today, to: today } },
    {
      label: 'Tomorrow',
      range: { from: addDays(today, 1), to: addDays(today, 1) },
    },
    {
      label: 'Next week',
      range: { from: addDays(today, 1), to: addDays(today, 7) },
    },
    {
      label: 'Last week',
      range: { from: addDays(today, -7), to: addDays(today, -1) },
    },
    {
      label: 'Last 30 days',
      range: { from: addDays(today, -30), to: today },
    },
  ]

  return (
    <nav
      aria-label="Orders lifecycle view"
      className="w-full overflow-x-auto pb-1 [&>div]:min-w-fit"
    >
      <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted p-1">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab

          if (tab.id === 'custom') {
            return (
              <Popover key={tab.id}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onTabChange('custom')}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-card text-foreground shadow-ios-sm ring-1 ring-primary/25'
                        : 'text-muted-foreground hover:bg-card hover:text-foreground'
                    }`}
                    role="tab"
                    aria-selected={isActive}
                  >
                    <span>
                      {dateRange?.from ? (
                        <>
                          Custom:{' '}
                          {format(dateRange.from, 'dd MMM')}
                          {dateRange.to ? ` - ${format(dateRange.to, 'dd MMM')}` : ''}
                        </>
                      ) : (
                        'Custom'
                      )}
                    </span>
                    <CalendarIcon className="ml-1 h-3.5 w-3.5 opacity-60" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-[20rem] border border-border bg-popover p-2" align="start">
                  <div className="mb-2 grid grid-cols-2 gap-1.5">
                    {presetOptions.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onDateRangeChange?.(preset.range)
                          onTabChange('custom')
                        }}
                        className="rounded-[8px] bg-muted px-2.5 py-2 text-left text-[12px] font-medium text-foreground transition hover:bg-card"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange?.from}
                    selected={dateRange}
                    onSelect={(range) => {
                      if (onDateRangeChange) {
                        onDateRangeChange(range)
                      }
                      onTabChange('custom')
                    }}
                    numberOfMonths={1}
                  />
                </PopoverContent>
              </Popover>
            )
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                isActive
                  ? 'bg-card text-foreground shadow-ios-sm ring-1 ring-primary/25'
                  : 'text-muted-foreground hover:bg-card hover:text-foreground'
              }`}
              role="tab"
              aria-selected={isActive}
            >
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
