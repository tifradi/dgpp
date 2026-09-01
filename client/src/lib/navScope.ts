/**
 * Client-side nav tiering, related to but distinct from server/src/lib
 * /scope.ts's GLOBAL_ROLES (which governs unfiltered data access - Mining
 * Commission Officer is "global" there). Here it gets its own trimmed nav
 * tier instead of the full Bank of Tanzania one, so it's listed separately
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

export type NavTier = 'global' | 'mining-commission' | 'market' | 'refinery' | 'lsm'

export function getNavTier(roles: string[]): NavTier {
  if (roles.includes('Mining Commission Officer')) return 'mining-commission'
  if (roles.some((r) => BOT_GLOBAL_ROLES.includes(r))) return 'global'
  // Refinery Registrar shares the 'market' tier deliberately - same single-page
  // nav footprint (just /processes/permits) as Market Registrar, just scoped to
  // a refinery instead of a mineral market server-side.
  if (roles.includes('Market Registrar') || roles.includes('Refinery Registrar')) return 'market'
  if (roles.includes('Refinery Receiving') || roles.includes('Refinery Results')) return 'refinery'
  if (roles.includes('LSM Officer')) return 'lsm'
  return 'global'
}

export function getHomePath(tier: NavTier): string {
  switch (tier) {
    case 'market':
      return '/processes/permits'
    case 'refinery':
      return '/processes/refinery-batches'
    case 'lsm':
      return '/processes/lsm-consignments'
    default:
      return '/'
  }
}

/** null means unrestricted - every route is allowed. */
export function getAllowedPrefixes(tier: NavTier): string[] | null {
  switch (tier) {
    case 'market':
      return ['/processes/permits', '/permit-tracker']
    case 'refinery':
      return ['/processes/refinery-batches', '/mineral-prices', '/permit-tracker']
    case 'lsm':
      return ['/processes/lsm-consignments', '/processes/permits', '/permit-tracker']
    case 'mining-commission':
      return [
        '/',
        '/processes/permits',
        '/processes/refinery-batches',
        '/processes/agreements',
        '/mineral-prices',
        '/permit-tracker',
      ]
    default:
      return null
  }
}
