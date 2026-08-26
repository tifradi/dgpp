import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react'
import {
  clearStoredToken,
  getStoredToken,
  requestOtp as requestOtpApi,
  resendOtp as resendOtpApi,
  storeToken,
  verifyOtp as verifyOtpApi,
  type AuthUser,
  type OtpChallenge,
} from '../lib/api'

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  /** Present once credentials are verified and an OTP challenge is pending. */
  challenge: OtpChallenge | null
  requestOtp: (email: string, password: string) => Promise<void>
  resendOtp: () => Promise<void>
  verifyOtp: (code: string) => Promise<void>
  cancelChallenge: () => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const USER_STORAGE_KEY = 'bot_auth_user'

function loadStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    getStoredToken() ? loadStoredUser() : null,
  )
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null)

  const requestOtp = useCallback(async (email: string, password: string) => {
    const result = await requestOtpApi(email, password)
    setChallenge(result)
  }, [])

  const resendOtp = useCallback(async () => {
    if (!challenge) throw new Error('No pending sign-in to resend a code for')
    await resendOtpApi(challenge.sessionId)
  }, [challenge])

  const verifyOtp = useCallback(
    async (code: string) => {
      if (!challenge) throw new Error('No pending sign-in to verify')
      const { token, user: authUser } = await verifyOtpApi(challenge.sessionId, code)
      storeToken(token)
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authUser))
      setUser(authUser)
      setChallenge(null)
    },
    [challenge],
  )

  const cancelChallenge = useCallback(() => setChallenge(null), [])

  const logout = useCallback(() => {
    clearStoredToken()
    localStorage.removeItem(USER_STORAGE_KEY)
    setUser(null)
    setChallenge(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        challenge,
        requestOtp,
        resendOtp,
        verifyOtp,
        cancelChallenge,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
