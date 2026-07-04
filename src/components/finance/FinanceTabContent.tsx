/**
 * @file FinanceTabContent.tsx
 * @description Main Finance tab content for the Home dashboard.
 * Covers transactions, payment verification, and expenses:
 * - Summary of verified income/expense and pending verification queue.
 * - Filters by status and type.
 * - Transaction list with verify/reject actions.
 * - Ability to record new transactions.
 *
 * Access is graded via permissions.ts:
 * - 'edit' (Finance role, Owner... see permissions.ts): full read/write.
 * - 'view' (Owner): read-only — all mutating controls are hidden, an inline
 *   banner explains why.
 *
 * Data flow: financeStore (data) → financeDomain (logic) → UI (this file).
 */

import type { FC, FormEvent, ChangeEvent, ReactNode } from 'react'
import { useMemo, useState } from 'react'
import type { BranchId } from '../../types/orders'
import { useFinanceStore } from '../../store/financeStore'
import type {
  FinanceCategory,
  FinancePaymentMethod,
  FinanceTransactionType,
} from '../../store/financeStoreTypes'
import { useUserStore } from '../../store/userStore'
import { canEditSection } from '../../config/permissions'
import {
  getBranchTransactions,
  getFilteredTransactions,
  getFinanceSummary,
  type FinanceStatusFilter,
  type FinanceTypeFilter,
} from '../../domain/financeDomain'

/**
 * @description Props for the FinanceTabContent component.
 */
export interface FinanceTabContentProps {
  /** Active branch context from the main layout. */
  activeBranch: BranchId
}

/**
 * @description Formats a number as compact Rupiah currency for display.
 */
const formatIdr = (value: number): string =>
  `Rp ${value.toLocaleString('id-ID')}`

/**
 * @description Local form state for recording a new transaction.
 */
interface NewTransactionFormState {
  type: FinanceTransactionType
  category: FinanceCategory
  amount: string
  method: FinancePaymentMethod
  description: string
}

const EMPTY_FORM: NewTransactionFormState = {
  type: 'expense',
  category: 'supplies',
  amount: '',
  method: 'cash',
  description: '',
}

/**
 * @description Main Finance tab content wired to the finance store.
 */
export const FinanceTabContent: FC<FinanceTabContentProps> = ({
  activeBranch,
}) => {
  const role = useUserStore((state) => state.role)
  const actorName = useUserStore((state) => state.name)
  const canEdit = canEditSection(role, 'finance')

  const [statusFilter, setStatusFilter] = useState<FinanceStatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<FinanceTypeFilter>('all')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [form, setForm] = useState<NewTransactionFormState>(EMPTY_FORM)

  const transactions = useFinanceStore((state) => state.transactions)
  const addTransaction = useFinanceStore((state) => state.addTransaction)
  const setTransactionStatus = useFinanceStore(
    (state) => state.setTransactionStatus,
  )

  const branchTransactions = useMemo(
    () => getBranchTransactions(transactions, activeBranch),
    [transactions, activeBranch],
  )

  const summary = useMemo(
    () => getFinanceSummary(branchTransactions),
    [branchTransactions],
  )

  const filteredTransactions = useMemo(
    () => getFilteredTransactions(branchTransactions, statusFilter, typeFilter),
    [branchTransactions, statusFilter, typeFilter],
  )

  const handleFormChange =
    <K extends keyof NewTransactionFormState>(field: K) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const { value } = event.target
      setForm((previous) => ({ ...previous, [field]: value as NewTransactionFormState[K] }))
    }

  const handleCreateTransaction = (event: FormEvent) => {
    event.preventDefault()
    if (!canEdit) return

    const amountParsed = Number.parseInt(form.amount, 10)
    if (!Number.isFinite(amountParsed) || amountParsed <= 0) return
    if (!form.description.trim()) return

    addTransaction({
      type: form.type,
      category: form.category,
      branch: activeBranch,
      amount: amountParsed,
      method: form.method,
      description: form.description.trim(),
      actor: actorName,
    })

    setForm(EMPTY_FORM)
    setIsAddOpen(false)
  }

  return (
    <section className="space-y-3">
      {!canEdit && (
        <div className="rounded-2xl bg-muted/70 px-3.5 py-2.5 text-[0.72rem] text-muted-foreground ring-1 ring-border/60">
          You have view-only access to Finance. Transactions and verification
          actions are managed by the Finance role.
        </div>
      )}

      {/* Summary */}
      <section
        aria-label="Finance overview summary"
        className="rounded-2xl bg-card px-3 py-3 shadow-ios-sm ring-1 ring-border/60 sm:px-4"
      >
        <header className="mb-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Finance overview
          </h2>
          <p className="text-[0.7rem] text-muted-foreground">
            Verified totals only — pending items are excluded until reviewed.
          </p>
        </header>
        <div className="grid grid-cols-2 gap-3 min-[420px]:gap-4 sm:grid-cols-4">
          <SummaryCard
            label="Verified income"
            value={formatIdr(summary.totalVerifiedIncome)}
            tone="success"
          />
          <SummaryCard
            label="Verified expense"
            value={formatIdr(summary.totalVerifiedExpense)}
            tone="danger"
          />
          <SummaryCard
            label="Net (verified)"
            value={formatIdr(summary.netVerified)}
            tone={summary.netVerified >= 0 ? 'success' : 'danger'}
          />
          <SummaryCard
            label="Pending review"
            value={summary.pendingCount.toString()}
            helper={formatIdr(summary.pendingAmount)}
            tone={summary.pendingCount > 0 ? 'warning' : 'default'}
          />
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-card px-3 py-2.5 shadow-ios-sm ring-1 ring-border/60">
        <FilterPillGroup<FinanceTypeFilter>
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: 'All types' },
            { value: 'income', label: 'Income' },
            { value: 'expense', label: 'Expense' },
          ]}
        />
        <span className="mx-1 h-4 w-px bg-border/70" aria-hidden="true" />
        <FilterPillGroup<FinanceStatusFilter>
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'verified', label: 'Verified' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />
      </section>

      {/* Transactions */}
      <section
        aria-label="Transactions"
        className="space-y-2 rounded-2xl bg-muted/60 p-3 ring-1 ring-border sm:p-4"
      >
        <header className="mb-1 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Transactions
            </h2>
            <p className="text-[0.7rem] text-muted-foreground">
              Showing {filteredTransactions.length} of {branchTransactions.length}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setIsAddOpen((previous) => !previous)}
              className="cursor-pointer rounded-full bg-foreground px-3 py-1 text-[0.7rem] font-medium text-white shadow-ios-sm hover:bg-foreground/90"
            >
              {isAddOpen ? 'Close' : 'New transaction'}
            </button>
          )}
        </header>

        {canEdit && isAddOpen && (
          <section className="mb-2 rounded-2xl bg-card px-3 py-3 text-[0.7rem] text-foreground/90 ring-1 ring-border">
            <p className="mb-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Record transaction
            </p>
            <form onSubmit={handleCreateTransaction} className="grid gap-1.5 sm:grid-cols-3">
              <Field label="Type">
                <select
                  value={form.type}
                  onChange={handleFormChange('type')}
                  className={selectClass}
                >
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </Field>
              <Field label="Category">
                <select
                  value={form.category}
                  onChange={handleFormChange('category')}
                  className={selectClass}
                >
                  <option value="order_payment">Order payment</option>
                  <option value="supplies">Supplies</option>
                  <option value="payroll">Payroll</option>
                  <option value="rent">Rent</option>
                  <option value="utilities">Utilities</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Method">
                <select
                  value={form.method}
                  onChange={handleFormChange('method')}
                  className={selectClass}
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Amount (IDR)">
                <input
                  type="number"
                  min={0}
                  value={form.amount}
                  onChange={handleFormChange('amount')}
                  placeholder="0"
                  className={inputClass}
                />
              </Field>
              <div className="space-y-0.5 sm:col-span-2">
                <label className="text-[0.65rem] font-medium text-foreground/90">
                  Description
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={handleFormChange('description')}
                  placeholder="e.g. Weekly payroll — Kedamaian"
                  className={inputClass}
                />
              </div>
              <div className="mt-1 flex items-center justify-end gap-1.5 sm:col-span-3">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="cursor-pointer rounded-full px-3 py-0.5 text-[0.65rem] font-medium text-foreground/90 hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-foreground px-4 py-0.5 text-[0.65rem] font-medium text-white hover:bg-foreground/90"
                >
                  Save transaction
                </button>
              </div>
            </form>
          </section>
        )}

        {filteredTransactions.length === 0 ? (
          <p className="rounded-2xl bg-card px-3 py-3 text-[0.75rem] text-muted-foreground">
            No transactions match these filters.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredTransactions.map((transaction) => (
              <article
                key={transaction.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-card px-3.5 py-2.5 shadow-ios-sm ring-1 ring-border/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-[0.78rem] font-medium text-foreground">
                    {transaction.description}
                  </p>
                  <p className="text-[0.68rem] text-muted-foreground">
                    {transaction.category.replace('_', ' ')} · {transaction.method} ·{' '}
                    {new Date(transaction.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[0.82rem] font-semibold ${
                      transaction.type === 'income' ? 'text-success' : 'text-destructive'
                    }`}
                  >
                    {transaction.type === 'income' ? '+' : '-'}
                    {formatIdr(transaction.amount)}
                  </span>
                  <StatusBadge status={transaction.status} />
                  {canEdit && transaction.status === 'pending' && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setTransactionStatus({
                            transactionId: transaction.id,
                            status: 'verified',
                            actor: actorName,
                          })
                        }
                        className="cursor-pointer rounded-full bg-success/10 px-2.5 py-1 text-[0.65rem] font-medium text-success hover:bg-success/20"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTransactionStatus({
                            transactionId: transaction.id,
                            status: 'rejected',
                            actor: actorName,
                          })
                        }
                        className="cursor-pointer rounded-full bg-destructive/10 px-2.5 py-1 text-[0.65rem] font-medium text-destructive hover:bg-destructive/20"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}

const inputClass =
  'h-7 w-full rounded-full border border-border bg-card px-2 text-[0.68rem] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/15'
const selectClass =
  'h-7 w-full rounded-full border border-border bg-card px-2 text-[0.68rem] text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15'

/**
 * @description Small labeled wrapper for a form field.
 */
const Field: FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div className="space-y-0.5">
    <label className="text-[0.65rem] font-medium text-foreground/90">{label}</label>
    {children}
  </div>
)

/**
 * @description Reusable summary card matching the Stock tab's visual style.
 */
const SummaryCard: FC<{
  label: string
  value: string
  helper?: string
  tone?: 'default' | 'danger' | 'warning' | 'success'
}> = ({ label, value, helper, tone = 'default' }) => {
  const toneClasses =
    tone === 'danger'
      ? 'bg-destructive/10 text-destructive'
      : tone === 'warning'
        ? 'bg-warning/10 text-warning'
        : tone === 'success'
          ? 'bg-success/10 text-success'
          : 'bg-muted text-foreground'

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-[0_18px_40px_rgba(15,23,42,0.04)]">
      <header className="mb-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          {label}
        </p>
      </header>
      <div className="space-y-0.5">
        <p className="text-lg font-semibold leading-tight tracking-tight text-foreground">
          {value}
        </p>
        {helper && (
          <p className={`inline-flex rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${toneClasses}`}>
            {helper}
          </p>
        )}
      </div>
    </article>
  )
}

/**
 * @description Pill-style single-select filter group.
 */
function FilterPillGroup<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (next: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((option) => {
        const isActive = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[0.68rem] font-medium transition ${
              isActive
                ? 'bg-foreground text-white'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * @description Small status badge for a transaction's verification state.
 */
const StatusBadge: FC<{ status: 'pending' | 'verified' | 'rejected' }> = ({ status }) => {
  const toneClasses =
    status === 'verified'
      ? 'bg-success/10 text-success'
      : status === 'rejected'
        ? 'bg-destructive/10 text-destructive'
        : 'bg-warning/10 text-warning'

  return (
    <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-medium capitalize ${toneClasses}`}>
      {status}
    </span>
  )
}

export default FinanceTabContent
