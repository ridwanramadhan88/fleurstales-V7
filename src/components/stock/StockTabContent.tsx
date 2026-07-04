/**
 * @file StockTabContent.tsx
 * @description Main Stock tab content for the Home dashboard.
 * Transforms Stock into an operational inventory control system:
 * - Summary of availability, low stock, expiry risk, and transfers.
 * - Operational filters for status and category.
 * - Per-item cards with freshness, transfers, loss/write-off controls.
 * - Ability to add new items and edit existing items.
 *
 * Data flow: stockStore (data) → stockDomain (logic) → UI (this file).
 */

import type { FC, FormEvent, ChangeEvent } from 'react'
import { useMemo, useState } from 'react'
import type { BranchId } from '../../types/orders'
import { useStockStore } from '../../store/stockStore'
import type { StockCategory } from '../../store/stockStore'
import { useUserStore } from '../../store/userStore'
import { StockSummaryCards } from './StockSummaryCards'
import {
  StockFiltersBar,
  type StockStatusFilter,
  type StockCategoryFilter,
} from './StockFiltersBar'
import { StockItemCard } from './StockItemCard'
import { getBranchStockContext } from '../../domain/stockDomain'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { DatePickerField } from '../ui/date-time-field'

/**
 * @description Props for the StockTabContent component.
 */
export interface StockTabContentProps {
  /** Active branch context from the main layout. */
  activeBranch: BranchId
}

/**
 * @description Local form state for creating a new stock item.
 */
interface NewStockItemFormState {
  name: string
  category: StockCategory
  availableQty: string
  reservedQty: string
  unit: string
  lowStockThreshold: string
  isPerishable: 'yes' | 'no'
  expiryDate: string
}

/**
 * @description Main Stock tab content wired to the stock store, with add &amp; edit.
 */
export const StockTabContent: FC<StockTabContentProps> = ({ activeBranch }) => {
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>('all')
  const [categoryFilter, setCategoryFilter] =
    useState<StockCategoryFilter>('all')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [newItemValues, setNewItemValues] = useState<NewStockItemFormState>({
    name: '',
    category: 'Flowers',
    availableQty: '',
    reservedQty: '',
    unit: 'stems',
    lowStockThreshold: '',
    isPerishable: 'yes',
    expiryDate: '',
  })

  const actorName = useUserStore((state) => state.name)

  const items = useStockStore((state) => state.items)
  const transfers = useStockStore((state) => state.transfers)
  const events = useStockStore((state) => state.events)
  const requestTransfer = useStockStore((state) => state.requestTransfer)
  const updateTransferStatus = useStockStore(
    (state) => state.updateTransferStatus,
  )
  const recordLossOrWriteOff = useStockStore(
    (state) => state.recordLossOrWriteOff,
  )
  const addItem = useStockStore((state) => state.addItem)
  const updateItem = useStockStore((state) => state.updateItem)

  /**
   * @description Branch-scoped stock context and filtered items from the domain layer.
   */
  const {
    branchItems,
    branchTransfers,
    branchEvents,
    availableCategories,
    filteredItems,
  } = useMemo(
    () =>
      getBranchStockContext({
        items,
        transfers,
        events,
        branch: activeBranch,
        statusFilter,
        categoryFilter,
      }),
    [items, transfers, events, activeBranch, statusFilter, categoryFilter],
  )

  const branchLabel = activeBranch

  /**
   * @description Handles changes in the new item form.
   */
  const handleNewItemChange =
    <K extends keyof NewStockItemFormState>(field: K) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = event.target
      setNewItemValues((previous) => ({
        ...previous,
        [field]: value as NewStockItemFormState[K],
      }))
    }

  /**
   * @description Submits the new stock item form and creates a record.
   */
  const handleCreateItem = (event: FormEvent) => {
    event.preventDefault()

    const availableQtyParsed = Number.parseInt(newItemValues.availableQty, 10)
    const reservedQtyParsed = Number.parseInt(newItemValues.reservedQty, 10)
    const lowThresholdParsed = Number.parseInt(
      newItemValues.lowStockThreshold,
      10,
    )

    if (!newItemValues.name.trim()) {
      return
    }

    if (!Number.isFinite(availableQtyParsed) || availableQtyParsed < 0) {
      return
    }

    const reservedSafe =
      Number.isFinite(reservedQtyParsed) && reservedQtyParsed >= 0
        ? reservedQtyParsed
        : 0

    const lowThresholdSafe =
      Number.isFinite(lowThresholdParsed) && lowThresholdParsed >= 0
        ? lowThresholdParsed
        : 0

    const isPerishableBool = newItemValues.isPerishable === 'yes'
    const expiry =
      isPerishableBool && newItemValues.expiryDate.trim().length > 0
        ? newItemValues.expiryDate.trim()
        : undefined

    addItem({
      name: newItemValues.name.trim(),
      branch: activeBranch,
      category: newItemValues.category,
      availableQty: availableQtyParsed,
      reservedQty: reservedSafe,
      unit: newItemValues.unit.trim() || 'units',
      lowStockThreshold: lowThresholdSafe,
      isPerishable: isPerishableBool,
      expiryDate: expiry,
    })

    setNewItemValues({
      name: '',
      category: newItemValues.category,
      availableQty: '',
      reservedQty: '',
      unit: newItemValues.unit,
      lowStockThreshold: '',
      isPerishable: newItemValues.isPerishable,
      expiryDate: '',
    })
    setIsAddOpen(false)
  }

  return (
    <section className="space-y-3">
      {/* Summary dashboard: availability, risk, transfers */}
      <StockSummaryCards items={branchItems} transfers={branchTransfers} />

      {/* Operational filters */}
      <StockFiltersBar
        branchLabel={branchLabel}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        availableCategories={availableCategories}
      />

      {/* Stock items list */}
      <section
        aria-label="Stock items"
        className="space-y-2 rounded-2xl bg-muted/60 p-3 ring-1 ring-border sm:p-4"
      >
        <header className="mb-1 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Stock items
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-[0.7rem] text-muted-foreground">
              Showing {filteredItems.length} of {branchItems.length} items
            </p>
            <button
              type="button"
              onClick={() => setIsAddOpen((previous) => !previous)}
              className="cursor-pointer rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-white shadow-ios-sm hover:bg-foreground/90"
            >
              {isAddOpen ? 'Close' : 'New item'}
            </button>
          </div>
        </header>

        {isAddOpen && (
          <section className="mb-2 rounded-[8px] bg-card px-3 py-3 text-[13px] text-foreground/90 ring-1 ring-border">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Add stock item
            </p>
            <form
              onSubmit={handleCreateItem}
              className="grid gap-1.5 sm:grid-cols-3"
            >
              <div className="space-y-0.5 sm:col-span-2">
                <label className="text-xs font-medium text-foreground/90">
                  Name
                </label>
                <input
                  type="text"
                  value={newItemValues.name}
                  onChange={handleNewItemChange('name')}
                  className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                  placeholder="e.g. White Rose"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Category
                </label>
                <Select
                  value={newItemValues.category}
                  onValueChange={(value) =>
                    setNewItemValues((previous) => ({
                      ...previous,
                      category: value as StockCategory,
                    }))
                  }
                >
                  <SelectTrigger className="h-9 rounded-[10px] border border-border bg-card px-3 text-[13px] shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Flowers">Flowers</SelectItem>
                    <SelectItem value="Supplies">Supplies</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Available qty
                </label>
                <input
                  type="number"
                  min={0}
                  value={newItemValues.availableQty}
                  onChange={handleNewItemChange('availableQty')}
                  className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                  placeholder="0"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Reserved qty
                </label>
                <input
                  type="number"
                  min={0}
                  value={newItemValues.reservedQty}
                  onChange={handleNewItemChange('reservedQty')}
                  className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                  placeholder="0"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Unit
                </label>
                <input
                  type="text"
                  value={newItemValues.unit}
                  onChange={handleNewItemChange('unit')}
                  className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                  placeholder="stems, rolls..."
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Low stock threshold
                </label>
                <input
                  type="number"
                  min={0}
                  value={newItemValues.lowStockThreshold}
                  onChange={handleNewItemChange('lowStockThreshold')}
                  className="h-9 w-full rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
                  placeholder="0"
                />
              </div>

              <div className="space-y-0.5">
                <label className="text-xs font-medium text-foreground/90">
                  Perishable
                </label>
                <Select
                  value={newItemValues.isPerishable}
                  onValueChange={(value) =>
                    setNewItemValues((previous) => ({
                      ...previous,
                      isPerishable: value as 'yes' | 'no',
                    }))
                  }
                >
                  <SelectTrigger className="h-9 rounded-[10px] border border-border bg-card px-3 text-[13px] shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {newItemValues.isPerishable === 'yes' && (
                <div className="space-y-0.5">
                  <label className="text-xs font-medium text-foreground/90">
                    Expiry date
                  </label>
                  <DatePickerField
                    value={newItemValues.expiryDate}
                    onChange={(value) =>
                      setNewItemValues((previous) => ({
                        ...previous,
                        expiryDate: value,
                      }))
                    }
                    className="h-9 rounded-[10px] bg-card text-[13px]"
                  />
                </div>
              )}

              <div className="mt-1 flex items-center justify-end gap-1.5 sm:col-span-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddOpen(false)
                  }}
                  className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium text-foreground/90 hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-foreground px-5 py-2 text-[13px] font-medium text-white hover:bg-foreground/90"
                >
                  Save item
                </button>
              </div>
            </form>
          </section>
        )}

        {filteredItems.length === 0 ? (
          <p className="rounded-2xl bg-card px-3 py-3 text-[0.75rem] text-muted-foreground">
            No stock items match these filters. Try changing status or category.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {filteredItems.map((item) => {
              const itemTransfers = branchTransfers.filter(
                (transfer) => transfer.itemId === item.id,
              )
              const itemEvents = branchEvents.filter(
                (event) => event.itemId === item.id,
              )

              return (
                <StockItemCard
                  key={item.id}
                  item={item}
                  transfers={itemTransfers}
                  events={itemEvents}
                  onRequestTransfer={({
                    itemId,
                    fromBranch,
                    toBranch,
                    quantity,
                  }) =>
                    requestTransfer({
                      itemId,
                      fromBranch,
                      toBranch,
                      quantity,
                      actor: actorName,
                    })
                  }
                  onAdvanceTransferStatus={(transferId) =>
                    updateTransferStatus({
                      transferId,
                      status: 'in_transit',
                      actor: actorName,
                    })
                  }
                  onRecordLoss={({ itemId, quantity, kind, reason }) =>
                    recordLossOrWriteOff({
                      itemId,
                      quantity,
                      kind,
                      reason,
                      actor: actorName,
                    })
                  }
                  onUpdateItem={({
                    itemId,
                    name,
                    availableQty,
                    reservedQty,
                    lowStockThreshold,
                    unit,
                    category,
                    isPerishable,
                    expiryDate,
                  }) =>
                    updateItem(itemId, {
                      name,
                      availableQty,
                      reservedQty,
                      lowStockThreshold,
                      unit,
                      category,
                      isPerishable,
                      expiryDate,
                    })
                  }
                />
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

export default StockTabContent
