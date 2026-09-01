import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me'
const TOKEN_TTL = '15m'

/**
 * A seller's self-service session for the Permit Tracker - deliberately
 * separate from AuthUser (staff login). The `type` discriminator means this
 * token can never be mistaken for a staff token by requireAuth, or vice
 * versa, even though both are signed with the same secret.
 */
export interface SellerTrackSession {
  type: 'seller-tracker'
  sellerId: string
  sellerName: string
  licenseNo: string
}

export function signSellerTrackToken(session: Omit<SellerTrackSession, 'type'>): string {
  const payload: SellerTrackSession = { type: 'seller-tracker', ...session }
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL })
}

export function verifySellerTrackToken(token: string): SellerTrackSession | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as Partial<SellerTrackSession>
    if (decoded.type !== 'seller-tracker' || !decoded.sellerId) return null
    return decoded as SellerTrackSession
  } catch {
    return null
  }
}
