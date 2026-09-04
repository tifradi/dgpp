/**
 * Client-side nav scoping, related to but distinct from server/src/lib
 * /scope.ts's GLOBAL_ROLES (which governs unfiltered data access - Mining
 * Commission Officer is "global" there). Here it gets its own trimmed nav
 * scope instead of the full Bank of Tanzania one, so it's listed separately
 * below rather than folded into this list. Not a security boundary itself
 * (the server enforces the real one) - this just keeps the UI from showing
 * a scoped user pages/data they'll be rejected from anyway.
 */
const BOT_GLOBAL_ROLES = [
  'Administrator',
  'GFO',
  'Verifier1',
  'Verifier2',
  'Verifier3',
  'Deputy Governor EFP',
  'Payments Officer',
  'Verification Officer',
]

export type ScopedTier = 'mining-commission' | 'market' | 'refinery' | 'lsm'

const SCOPED_TIER_PREFIXES: Record<ScopedTier, string[]> = {
  'mining-commission': [
    '/',
    '/processes/permits',
    '/processes/refinery-batches',
    '/processes/agreements',
    '/mineral-prices',
    '/permit-tracker',
  ],
  market: ['/processes/permits', '/permit-tracker'],
  refinery: ['/processes/refinery-batches', '/mineral-prices', '/permit-tracker'],
  lsm: ['/processes/lsm-consignments', '/processes/permits', '/permit-tracker'],
}

const SCOPED_TIER_HOME: Record<ScopedTier, string> = {
  'mining-commission': '/',
  market: '/processes/permits',
  refinery: '/processes/refinery-batches',
  lsm: '/processes/lsm-consignments',
}

/**
 * A user can legitimately hold roles spanning more than one of these
 * scoped groups at once (e.g. LSM Officer + Refinery Registrar) - every
 * matching group applies, not just the first one found. A user with none
 * of these scoped roles (or with any BOT_GLOBAL_ROLES role) gets
 * unrestricted access instead of being scoped to nothing.
 */
export function getScopedTiers(roles: string[]): ScopedTier[] {
  const tiers: ScopedTier[] = []
  if (roles.includes('Mining Commission Officer')) tiers.push('mining-commission')
  // Refinery Registrar shares the 'market' group deliberately - same single-page
  // nav footprint (just /processes/permits) as Market Registrar, just scoped to
  // a refinery instead of a mineral market server-side.
  if (roles.includes('Market Registrar') || roles.includes('Refinery Registrar')) tiers.push('market')
  if (roles.includes('Refinery Receiving') || roles.includes('Refinery Results')) tiers.push('refinery')
  if (roles.includes('LSM Officer')) tiers.push('lsm')
  return tiers
}

export function hasUnrestrictedAccess(roles: string[]): boolean {
  return roles.some((r) => BOT_GLOBAL_ROLES.includes(r)) || getScopedTiers(roles).length === 0
}

export function getHomePath(roles: string[]): string {
  if (hasUnrestrictedAccess(roles)) return '/'
  const tiers = getScopedTiers(roles)
  return SCOPED_TIER_HOME[tiers[0]] ?? '/'
}

/** null means unrestricted - every route is allowed. */
export function getAllowedPrefixes(roles: string[]): string[] | null {
  if (hasUnrestrictedAccess(roles)) return null
  const merged = new Set<string>()
  for (const tier of getScopedTiers(roles)) {
    for (const prefix of SCOPED_TIER_PREFIXES[tier]) merged.add(prefix)
  }
  return Array.from(merged)
}
