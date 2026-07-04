/**
 * @file customerStoreTypes.ts
 * @description Shared type definitions for the customer store and domain/events.
 * Store modules only hold raw state and CRUD logic; types live here to avoid
 * circular dependencies.
 */

import type { BranchId } from '../types/orders'

/**
 * @description Core customer profile stored in the CRM.
 * Orders are linked by display name (v1), while phone is the primary identifier
 * for search and future backend lookups.
 */
export interface CustomerProfile {
  /** Stable internal id. */
  id: string
  /** Display name, aligned with order rows. */
  name: string
  /** Primary phone / WhatsApp, used for search and CRM identification. */
  phone: string
  /** Optional email for promotions and receipts. */
  email?: string
  /** Optional birthday in YYYY-MM-DD, used for birthday promos. */
  birthday?: string
  /** Preferred branch for this customer, if any. */
  preferredBranch?: BranchId
  /** Free-form tags (e.g. "VIP", "Corporate"). */
  tags?: string[]
  /** Internal notes for staff context (not shown to customer). */
  notes?: string
}
