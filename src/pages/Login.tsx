/**
 * @file Login.tsx
 * @description Demo "login" screen. Since this build has no real backend/auth,
 * instead of a username/password form the user simply picks which role they
 * want to sign in as (Owner, Admin, Finance, HR, Employee). Selecting a role
 * sets it on the user store and hands control back to App to mount the
 * authenticated Home shell.
 */

import type { FC } from 'react'
import { useState } from 'react'
import {
  Crown,
  ShieldCheck,
  Wallet,
  Clock3,
  UserRound,
  Flower2,
  ChevronRight,
} from 'lucide-react'
import type { UserRole } from '../store/userStore'

/**
 * @description Props for the Login page.
 */
export interface LoginPageProps {
  /** Called with the chosen role once the user confirms sign-in. */
  onSignIn: (role: UserRole) => void
}

/**
 * @description Static metadata for each selectable demo role.
 */
const ROLE_OPTIONS: {
  id: UserRole
  label: string
  description: string
  icon: FC<{ className?: string }>
}[] = [
  {
    id: 'owner',
    label: 'Owner',
    description: 'Full access, plus revenue reports and view-only Finance/HR.',
    icon: Crown,
  },
  {
    id: 'admin',
    label: 'Admin',
    description: 'Runs daily operations: orders, stock, and customers.',
    icon: ShieldCheck,
  },
  {
    id: 'finance',
    label: 'Finance',
    description: 'Manages transactions and payments; view-only on ops.',
    icon: Wallet,
  },
  {
    id: 'hr',
    label: 'HR',
    description: 'Manages employees and attendance.',
    icon: Clock3,
  },
  {
    id: 'employee',
    label: 'Employee',
    description: 'Limited day-to-day access to orders.',
    icon: UserRound,
  },
]

/**
 * @description Full-screen role-picker used in place of a real login form
 * for this demo build. Matches the app's iOS-style visual language.
 */
export const LoginPage: FC<LoginPageProps> = ({ onSignIn }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null)

  const handleContinue = () => {
    if (!selectedRole) return
    onSignIn(selectedRole)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-foreground text-background shadow-ios">
            <Flower2 className="h-6 w-6" strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              Fleurstales OS
            </h1>
            <p className="text-[0.78rem] text-muted-foreground">
              Demo sign-in · choose a role to continue
            </p>
          </div>
        </div>

        {/* Role list */}
        <div className="space-y-2">
          {ROLE_OPTIONS.map((role) => {
            const isSelected = selectedRole === role.id
            const Icon = role.icon
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRole(role.id)}
                aria-pressed={isSelected}
                className={`tap-scale flex w-full items-center gap-3 rounded-[8px] px-4 py-3 text-left shadow-ios-sm ring-1 transition ${
                  isSelected
                    ? 'bg-card ring-primary/35'
                    : 'bg-card ring-border/70 hover:bg-accent'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.85rem] font-semibold text-foreground">
                    {role.label}
                  </span>
                  <span className="block truncate text-[0.72rem] text-muted-foreground">
                    {role.description}
                  </span>
                </span>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 ${
                    isSelected ? 'text-primary' : 'text-muted-foreground/50'
                  }`}
                />
              </button>
            )
          })}
        </div>

        {/* Continue */}
        <button
          type="button"
          onClick={handleContinue}
          disabled={!selectedRole}
          className="tap-scale flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_14px_26px_-14px_hsl(var(--primary)/0.85)] transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue as {selectedRole ? ROLE_OPTIONS.find((r) => r.id === selectedRole)?.label : '…'}
        </button>

        <p className="text-center text-[0.68rem] text-muted-foreground">
          Demo mode: no account or password needed. This selection only
          controls what you can see and edit in the app.
        </p>
      </div>
    </div>
  )
}

export default LoginPage
