/**
 * @file permissions.ts
 * @description Single source of truth for role-based access to app sections.
 * Navigation (sidebar, bottom tab bar) and page-level guards should all read
 * from this file instead of re-implementing role checks locally.
 *
 * Roles remain simulated (no real auth/backend) per current project scope —
 * this config only controls what a role can *see* and *edit* within the app.
 *
 * Phase 2 (current): the model now expresses a graded access level per
 * section ('none' | 'view' | 'edit') instead of a plain yes/no, so roles
 * like Owner (view-only on Finance/HR) and Finance (view-only on ops) can be
 * expressed correctly. Sections not yet built (finance, hr) are included now
 * so the model doesn't need to change shape when those portals ship in the
 * next phases.
 *
 * Known follow-up (Phase 4, tracked separately): Employee's 'edit' level on
 * orders/stock/customers is scope-limited in the product spec ("limited ops"
 * — e.g. own orders only, no customer PII, no stock edits). This file only
 * models section-level access; sub-scoping within a section is handled by
 * the components themselves and is not yet implemented.
 */

import type { UserRole } from '../store/userStore'

/**
 * @description Identifiers for every distinct section/portal in the app.
 * Sections not yet built (finance, hr) are included now so the access model
 * doesn't need to change shape when those portals ship.
 */
export type AppSection =
  | 'dashboard'
  | 'orders'
  | 'stock'
  | 'customers'
  | 'revenue'
  | 'finance'
  | 'hr'
  | 'tv_dashboard'

/**
 * @description Graded access a role can have to a given section.
 * - 'none': section is hidden entirely (no nav entry, no route).
 * - 'view': section is visible/readable, but all mutating actions
 *   (create/edit/delete, approve, etc.) must be disabled in the UI.
 * - 'edit': full read/write access.
 */
export type AccessLevel = 'none' | 'view' | 'edit'

/**
 * @description Access level each role has for every section, matching the
 * product access matrix (Owner / Finance / HRD / Admin / Employee columns).
 * Every role must define every section explicitly — no implicit fallback —
 * so adding a new section forces a conscious decision for each role.
 */
const ROLE_SECTION_ACCESS: Record<UserRole, Record<AppSection, AccessLevel>> = {
  owner: {
    dashboard: 'edit',
    orders: 'edit',
    stock: 'edit',
    customers: 'edit',
    revenue: 'edit',
    finance: 'view',
    hr: 'view',
    tv_dashboard: 'edit',
  },
  admin: {
    dashboard: 'edit',
    orders: 'edit',
    stock: 'edit',
    customers: 'edit',
    revenue: 'none',
    finance: 'none',
    hr: 'none',
    tv_dashboard: 'edit',
  },
  finance: {
    dashboard: 'edit',
    orders: 'view',
    stock: 'view',
    customers: 'view',
    revenue: 'view',
    finance: 'edit',
    hr: 'none',
    tv_dashboard: 'none',
  },
  hr: {
    dashboard: 'edit',
    orders: 'none',
    stock: 'none',
    customers: 'none',
    revenue: 'none',
    finance: 'none',
    hr: 'edit',
    tv_dashboard: 'none',
  },
  employee: {
    dashboard: 'edit',
    // 'edit' here is section-level only — see Phase 4 note above re: scoping
    // this down to the employee's own orders once sub-scoping exists.
    orders: 'edit',
    stock: 'none',
    customers: 'none',
    revenue: 'none',
    finance: 'none',
    hr: 'none',
    tv_dashboard: 'none',
  },
}

/**
 * @description Returns the access level a role has for a given section.
 * Defaults to 'none' if the role or section is somehow unrecognized.
 */
export const getAccessLevel = (role: UserRole, section: AppSection): AccessLevel =>
  ROLE_SECTION_ACCESS[role]?.[section] ?? 'none'

/**
 * @description Returns whether a role can see a section at all (view or edit).
 * Use this to gate navigation entries and route rendering.
 */
export const canAccessSection = (role: UserRole, section: AppSection): boolean =>
  getAccessLevel(role, section) !== 'none'

/**
 * @description Returns whether a role has full read/write access to a section.
 * Use this to gate mutating actions/controls (buttons, forms, approvals)
 * within a section that the role can otherwise only view.
 */
export const canEditSection = (role: UserRole, section: AppSection): boolean =>
  getAccessLevel(role, section) === 'edit'

/**
 * @description Returns the full list of sections visible to a role
 * (view or edit access), in the fixed section order above.
 */
export const getSectionsForRole = (role: UserRole): AppSection[] => {
  const sections = ROLE_SECTION_ACCESS[role]
  if (!sections) return []
  return (Object.keys(sections) as AppSection[]).filter(
    (section) => sections[section] !== 'none',
  )
}
