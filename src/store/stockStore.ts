/**
 * @file stockStore.ts
 * @description Lightweight in-memory stock store with:
 * - Per-branch stock items.
 * - Transfer records between branches.
 * - Loss / write-off events (audit trail).
 * - Creation and editing of stock items.
 *
 * This file is the data layer (single source of truth) and only contains:
 * - Raw state.
 * - CRUD-style mutations.
 *
 * All business / derived logic (freshness, operational status, filters, summaries)
 * lives in the domain layer (see src/domain/stockDomain.ts).
 */

import { create } from 'zustand'
import type { BranchId } from '../types/orders'
import type {
  StockItem,
  StockTransfer,
  StockEvent,
  StockEventKind,
  StockTransferStatus,
  StockCategory,
} from './stockStoreTypes'
import {
  emitStockTransferred,
  emitStockUpdated,
  processStockAlertsAndEmit,
} from '../core/events/eventService'

export type {
  StockItem,
  StockTransfer,
  StockEvent,
  StockEventKind,
  StockTransferStatus,
  StockCategory,
} from './stockStoreTypes'

/**
 * @description Internal state for the stock store (raw data + CRUD only).
 */
interface StockStoreState {
  items: StockItem[]
  transfers: StockTransfer[]
  events: StockEvent[]
  /**
   * @description Creates a new transfer request from one branch to another.
   */
  requestTransfer: (params: {
    itemId: string
    fromBranch: BranchId
    toBranch: BranchId
    quantity: number
    actor: string
  }) => void
  /**
   * @description Updates the status of an existing transfer and records an audit event.
   */
  updateTransferStatus: (params: {
    transferId: string
    status: StockTransferStatus
    actor: string
  }) => void
  /**
   * @description Records a loss / write-off event and adjusts available quantity.
   */
  recordLossOrWriteOff: (params: {
    itemId: string
    quantity: number
    kind: StockEventKind
    reason: string
    actor: string
  }) => void
  /**
   * @description Adds a new stock item for a branch.
   */
  addItem: (params: {
    name: string
    branch: BranchId
    category: StockCategory
    availableQty: number
    reservedQty: number
    unit: string
    lowStockThreshold: number
    isPerishable: boolean
    expiryDate?: string
  }) => void
  /**
   * @description Updates fields on an existing stock item.
   */
  updateItem: (
    itemId: string,
    patch: Partial<Omit<StockItem, 'id'>>,
  ) => void
}

/**
 * @description Initial demo stock items for both branches.
 */
const INITIAL_ITEMS: StockItem[] = [
  {
    id: 'white-rose-kdm',
    name: 'White Rose',
    branch: 'Kedamaian',
    category: 'Flowers',
    availableQty: 220,
    reservedQty: 40,
    unit: 'stems',
    lowStockThreshold: 150,
    isPerishable: true,
    expiryDate: '2026-07-06',
  },
  {
    id: 'white-rose-phm',
    name: 'White Rose',
    branch: 'Pahoman',
    category: 'Flowers',
    availableQty: 90,
    reservedQty: 20,
    unit: 'stems',
    lowStockThreshold: 120,
    isPerishable: true,
    expiryDate: '2026-07-04',
  },
  {
    id: 'baby-breath-kdm',
    name: 'Baby Breath',
    branch: 'Kedamaian',
    category: 'Flowers',
    availableQty: 60,
    reservedQty: 15,
    unit: 'stems',
    lowStockThreshold: 40,
    isPerishable: true,
    expiryDate: '2026-07-05',
  },
  {
    id: 'wrapping-kraft-all',
    name: 'Kraft wrapping paper',
    branch: 'Kedamaian',
    category: 'Supplies',
    availableQty: 35,
    reservedQty: 5,
    unit: 'rolls',
    lowStockThreshold: 20,
    isPerishable: false,
  },
  {
    id: 'floral-foam-phm',
    name: 'Floral foam blocks',
    branch: 'Pahoman',
    category: 'Supplies',
    availableQty: 18,
    reservedQty: 4,
    unit: 'blocks',
    lowStockThreshold: 10,
    isPerishable: false,
  },
]

/**
 * @description Returns a compact ISO timestamp string for "now".
 */
const nowIso = (): string => new Date().toISOString()

/**
 * @description Shared stock store for items, transfers, audit events, and item management.
 * Emits stock-related events after each mutation.
 */
export const useStockStore = create<StockStoreState>((set, get) => ({
  items: INITIAL_ITEMS,
  transfers: [],
  events: [],

  requestTransfer: ({ itemId, fromBranch, toBranch, quantity, actor }) => {
    const id = `tr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const timestamp = nowIso()

    const newTransfer: StockTransfer = {
      id,
      itemId,
      fromBranch,
      toBranch,
      quantity,
      status: 'requested',
      createdAt: timestamp,
      updatedAt: timestamp,
      actor,
    }

    set((state) => ({
      transfers: [newTransfer, ...state.transfers],
    }))

    // Emit transfer event after state mutation.
    emitStockTransferred(newTransfer)
  },

  updateTransferStatus: ({ transferId, status, actor }) => {
    const timestamp = nowIso()
    let updatedTransfer: StockTransfer | null = null

    set((state) => {
      const transfers = state.transfers.map((transfer) => {
        if (transfer.id !== transferId) return transfer
        const nextTransfer: StockTransfer = {
          ...transfer,
          status,
          updatedAt: timestamp,
          actor,
        }
        updatedTransfer = nextTransfer
        return nextTransfer
      })

      const transferForEvent =
        updatedTransfer ??
        state.transfers.find((transfer) => transfer.id === transferId)

      const newEvent: StockEvent | null = transferForEvent
        ? {
            id: `ev-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 7)}`,
            itemId: transferForEvent.itemId,
            kind: 'loss',
            // Quantity not strictly a loss here, but kept for audit consistency.
            quantity: 0,
            reason: `Transfer status updated to ${transferForEvent.status}`,
            actor,
            createdAt: timestamp,
          }
        : null

      return {
        transfers,
        events: newEvent ? [newEvent, ...state.events] : state.events,
      }
    })

    if (updatedTransfer) {
      emitStockTransferred(updatedTransfer)
    }
  },

  recordLossOrWriteOff: ({ itemId, quantity, kind, reason, actor }) => {
    const timestamp = nowIso()

    set((state) => {
      const items = state.items.map((item) => {
        if (item.id !== itemId) return item
        const nextAvailable = Math.max(0, item.availableQty - quantity)
        return { ...item, availableQty: nextAvailable }
      })

      const newEvent: StockEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        itemId,
        kind,
        quantity,
        reason,
        actor,
        createdAt: timestamp,
      }

      return {
        items,
        events: [newEvent, ...state.events],
      }
    })

    const updatedItem = get().items.find((item) => item.id === itemId)
    if (updatedItem) {
      emitStockUpdated(updatedItem, reason)
      processStockAlertsAndEmit(get().items)
    }
  },

  addItem: ({
    name,
    branch,
    category,
    availableQty,
    reservedQty,
    unit,
    lowStockThreshold,
    isPerishable,
    expiryDate,
  }) => {
    const id = `item-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`
    const newItem: StockItem = {
      id,
      name,
      branch,
      category,
      availableQty,
      reservedQty,
      unit,
      lowStockThreshold,
      isPerishable,
      expiryDate: isPerishable && expiryDate ? expiryDate : undefined,
    }

    set((state) => ({
      items: [newItem, ...state.items],
    }))

    emitStockUpdated(newItem, 'Item created')
    processStockAlertsAndEmit(get().items)
  },

  updateItem: (itemId, patch) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, ...patch, id: item.id } : item,
      ),
    }))

    const updatedItem = get().items.find((item) => item.id === itemId)
    if (updatedItem) {
      emitStockUpdated(updatedItem, 'Item updated')
      processStockAlertsAndEmit(get().items)
    }
  },
}))
