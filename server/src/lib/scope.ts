import type { AuthUser } from './auth.js'

/**
 * Roles that see everything, unfiltered - the internal Bank of Tanzania
 * roles (payment chain + admin) plus regulator oversight. Anyone NOT
 * holding one of these and instead holding a location role (Market
 * Registrar, Refinery Receiving/Results) gets their reads filtered to
 * their own location.
 */
export const GLOBAL_ROLES = [
  'Administrator',
  'GFO',
  'Verifier1',
  'Verifier2',
  'Verifier3',
  'Deputy Governor EFP',
  'Payments Officer',
  'Verification Officer',
  'Mining Commission Officer',
]

export function hasGlobalAccess(user: AuthUser | undefined): boolean {
  return (user?.roles ?? []).some((r) => GLOBAL_ROLES.includes(r))
}
