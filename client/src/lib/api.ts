export interface Indicator {
  label: string
  value: string
  change: string
  trend: 'up' | 'down' | 'flat'
}

export interface ExchangeRate {
  currency: string
  buying: string
  selling: string
}

export interface AuthUser {
  id: string
  email: string
  displayName: string
  phone: string
  roles: string[]
  refineryId: string | null
  mineralMarketId: string | null
  lsmSellerId: string | null
}

export interface OtpChallenge {
  sessionId: string
  maskedEmail: string
  maskedPhone: string
}

const TOKEN_STORAGE_KEY = 'bot_auth_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
}

const REQUEST_TIMEOUT_MS = 15000

/** Wraps fetch with an abort timeout so a dead/hung backend surfaces an error instead of leaving callers waiting forever. */
async function fetchWithTimeout(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(path, { ...init, signal: controller.signal })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request timed out. Please try again.')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetchWithTimeout(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed')
  }
  return data
}

function authHeaders(): Record<string, string> {
  const token = getStoredToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetchWithTimeout(path, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error(`Request to ${path} failed with status ${res.status}`)
  }
  return res.json() as Promise<T>
}

async function postJsonAuthed<T>(path: string, body: unknown): Promise<T> {
  const res = await fetchWithTimeout(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed')
  }
  return data
}

async function postFormAuthed<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetchWithTimeout(path, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed')
  }
  return data
}

async function putJsonAuthed<T>(path: string, body: unknown): Promise<T> {
  const res = await fetchWithTimeout(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed')
  }
  return data
}

async function deleteAuthed<T>(path: string): Promise<T> {
  const res = await fetchWithTimeout(path, { method: 'DELETE', headers: authHeaders() })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Request failed')
  }
  return data
}

/** Step 1: verify email/password, triggers an OTP to email + registered phone. */
export function requestOtp(email: string, password: string) {
  return postJson<OtpChallenge>('/api/auth/login', { email, password })
}

export function resendOtp(sessionId: string) {
  return postJson<{ ok: true }>('/api/auth/resend-otp', { sessionId })
}

/** Step 2: verify the OTP code, returns the real session token. */
export function verifyOtp(sessionId: string, code: string) {
  return postJson<{ token: string; user: AuthUser }>('/api/auth/verify-otp', {
    sessionId,
    code,
  })
}

export function getIndicators() {
  return getJson<Indicator[]>('/api/indicators')
}

export function getExchangeRates() {
  return getJson<ExchangeRate[]>('/api/exchange-rates')
}

// --- Administration -------------------------------------------------

export interface AppUser {
  id: string
  name: string
  email: string
  phone: string
  refineryId: string | null
  refineryName: string | null
  mineralMarketId: string | null
  mineralMarketName: string | null
  lsmSellerId: string | null
  lsmSellerName: string | null
  status: 'active' | 'disabled'
  createdAt: string
}

export interface Role {
  id: string
  name: string
  description: string
  createdAt: string
}

export interface RoleAssignment {
  id: string
  userId: string
  roleId: string
  userName: string
  userEmail: string
  roleName: string
  createdAt: string
}

export function getUsers() {
  return getJson<AppUser[]>('/api/users')
}

export function createUser(
  name: string,
  email: string,
  phone: string,
  password: string,
  refineryId?: string,
  mineralMarketId?: string,
  lsmSellerId?: string,
) {
  return postJsonAuthed<AppUser>('/api/users', {
    name,
    email,
    phone,
    password,
    refineryId,
    mineralMarketId,
    lsmSellerId,
  })
}

export function updateUser(
  id: string,
  input: {
    name: string
    email: string
    phone: string
    refineryId?: string
    mineralMarketId?: string
    lsmSellerId?: string
  },
) {
  return putJsonAuthed<AppUser>(`/api/users/${id}`, input)
}

export function resetUserPassword(id: string, password: string) {
  return postJsonAuthed<{ ok: true }>(`/api/users/${id}/reset-password`, { password })
}

/** Soft delete - disables the user rather than removing its record. */
export function deactivateUser(id: string) {
  return deleteAuthed<AppUser>(`/api/users/${id}`)
}

export function activateUser(id: string) {
  return postJsonAuthed<AppUser>(`/api/users/${id}/activate`, {})
}

export function getRoles() {
  return getJson<Role[]>('/api/roles')
}

export function createRole(name: string, description: string) {
  return postJsonAuthed<Role>('/api/roles', { name, description })
}

export function getRoleAssignments() {
  return getJson<RoleAssignment[]>('/api/role-assignments')
}

export function createRoleAssignment(userId: string, roleId: string) {
  return postJsonAuthed<RoleAssignment>('/api/role-assignments', { userId, roleId })
}

/** Revokes a role assignment. */
export function deleteRoleAssignment(id: string) {
  return deleteAuthed<{ ok: true }>(`/api/role-assignments/${id}`)
}

/** Shared 4-stage payment tracker used by GoldPurchaseAgreement (and, via the Permit Tracker, surfaced as its last 4 stages). */
export type PaymentStage = 'received' | 'verification' | 'processing_payment' | 'payment_completed'

// --- Registry: banks -----------------------------------------------

export interface BankBranch {
  id: string
  name: string
}

export interface Bank {
  id: string
  name: string
  /** SWIFT/BIC code, sent to iCBS as SUPPLIER_BIC_CODE. */
  bicCode: string | null
  createdAt: string
  branches: BankBranch[]
}

export function getBanks() {
  return getJson<Bank[]>('/api/banks')
}

export function getBank(id: string) {
  return getJson<Bank>(`/api/banks/${id}`)
}

export function createBank(name: string, bicCode?: string) {
  return postJsonAuthed<Bank>('/api/banks', { name, bicCode })
}

export function updateBankBicCode(id: string, bicCode: string) {
  return putJsonAuthed<Bank>(`/api/banks/${id}`, { bicCode })
}

export function createBankBranch(bankId: string, name: string) {
  return postJsonAuthed<BankBranch>(`/api/banks/${bankId}/branches`, { name })
}

// --- Registry: regions ------------------------------------------------

export interface District {
  id: string
  name: string
}

export interface Region {
  id: string
  name: string
  createdAt: string
  districts: District[]
}

export function getRegions() {
  return getJson<Region[]>('/api/regions')
}

export function getRegion(id: string) {
  return getJson<Region>(`/api/regions/${id}`)
}

export function createRegion(name: string) {
  return postJsonAuthed<Region>('/api/regions', { name })
}

export function createDistrict(regionId: string, name: string) {
  return postJsonAuthed<District>(`/api/regions/${regionId}/districts`, { name })
}

// --- Registry: gold sellers -------------------------------------------

export interface SellerBankAccount {
  id: string
  bankBranchId: string
  bankName: string
  branchName: string
  accountNo: string
  accountHolderName: string
  isPrimary: boolean
}

export interface Seller {
  id: string
  name: string
  miningDealerLicenseNo: string
  tinVrnNo: string
  postalAddress: string | null
  regionId: string | null
  regionName: string | null
  districtId: string | null
  districtName: string | null
  phone: string | null
  email: string | null
  sellerType: 'ASM' | 'LSM'
  status: 'active' | 'inactive'
  createdAt: string
  bankAccounts: SellerBankAccount[]
}

export interface NewSellerBankAccountInput {
  bankBranchId: string
  accountNo: string
  accountHolderName: string
  isPrimary: boolean
}

export interface NewSellerInput {
  name: string
  miningDealerLicenseNo: string
  tinVrnNo: string
  postalAddress: string
  regionId: string
  districtId: string
  phone: string
  email: string
  sellerType: 'ASM' | 'LSM'
  bankAccounts: NewSellerBankAccountInput[]
}

export function getSellers() {
  return getJson<Seller[]>('/api/sellers')
}

export function getSeller(id: string) {
  return getJson<Seller>(`/api/sellers/${id}`)
}

export function createSeller(input: NewSellerInput) {
  return postJsonAuthed<Seller>('/api/sellers', input)
}

export function updateSeller(id: string, input: NewSellerInput) {
  return putJsonAuthed<Seller>(`/api/sellers/${id}`, input)
}

/** Soft delete - deactivates the seller rather than removing its record. */
export function deactivateSeller(id: string) {
  return deleteAuthed<Seller>(`/api/sellers/${id}`)
}

export function activateSeller(id: string) {
  return postJsonAuthed<Seller>(`/api/sellers/${id}/activate`, {})
}

// --- Registry: refineries ----------------------------------------------

export interface Refinery {
  id: string
  name: string
  address: string | null
  phone: string | null
  email: string | null
  status: 'active' | 'inactive'
  createdAt: string
}

export function getRefineries() {
  return getJson<Refinery[]>('/api/refineries')
}

export function createRefinery(input: { name: string; address: string; phone: string; email: string }) {
  return postJsonAuthed<Refinery>('/api/refineries', input)
}

// --- Registry: custodians (countries, institutions, custodians) --------

export interface Country {
  id: string
  name: string
  createdAt: string
}

export function getCountries() {
  return getJson<Country[]>('/api/countries')
}

export function createCountry(name: string) {
  return postJsonAuthed<Country>('/api/countries', { name })
}

export interface CustodianInstitution {
  id: string
  name: string
  createdAt: string
}

export function getCustodianInstitutions() {
  return getJson<CustodianInstitution[]>('/api/custodian-institutions')
}

export function createCustodianInstitution(name: string) {
  return postJsonAuthed<CustodianInstitution>('/api/custodian-institutions', { name })
}

export type CustodianType = 'country' | 'institution' | 'institution_country'

export interface Custodian {
  id: string
  type: CustodianType
  countryId: string | null
  countryName: string | null
  institutionId: string | null
  institutionName: string | null
  displayName: string
  createdAt: string
}

export function getCustodians() {
  return getJson<Custodian[]>('/api/custodians')
}

export function createCustodian(input: { type: CustodianType; countryId: string; institutionId: string }) {
  return postJsonAuthed<Custodian>('/api/custodians', input)
}

// --- Reserves: gold holdings ---------------------------------------------

export interface GoldHolding {
  id: string
  custodianId: string
  custodianName: string
  quantityGrams: number
  valueTzs: number | null
  recordedAt: string
  notes: string | null
  createdAt: string
}

export function getGoldHoldings() {
  return getJson<GoldHolding[]>('/api/gold-holdings')
}

export function createGoldHolding(input: {
  custodianId: string
  quantityGrams: string
  valueTzs: string
  recordedAt: string
  notes: string
}) {
  return postJsonAuthed<GoldHolding>('/api/gold-holdings', input)
}

// --- Processes: transportation permits ---------------------------------

export type PermitDestinationType = 'refinery' | 'seller'

export interface TransportationPermit {
  id: string
  permitNo: string
  sellerId: string
  sellerName: string
  holderName: string
  mineralTypeId: string
  mineralTypeName: string
  netWeightKg: number
  grossWeightKg: number | null
  producedAtId: string | null
  producedAtCode: string | null
  regionId: string | null
  regionName: string | null
  districtId: string | null
  districtName: string | null
  mineralMarketId: string | null
  mineralMarketName: string | null
  totalValueTzs: number | null
  royaltyPaidTzs: number | null
  destinationType: PermitDestinationType
  refineryId: string | null
  refineryName: string | null
  destinationSellerId: string | null
  destinationSellerName: string | null
  destinationName: string | null
  route: string | null
  validityDays: number | null
  issuedDate: string | null
  authorizedOfficerName: string | null
  holderLicenseNo: string | null
  holderAddress: string | null
  packageCount: number | null
  processingWeightBeforeKg: number | null
  processingWeightAfterKg: number | null
  purchasePeriodFrom: string | null
  purchasePeriodTo: string | null
  hivLevyTzs: number | null
  cifPaidTzs: number | null
  receiptNo: string | null
  mcSealsNo: string | null
  status: 'in_transit' | 'received'
  createdAt: string
}

export function getTransportationPermits(filter?: {
  sellerId?: string
  status?: string
  destinationRefineryId?: string
  destinationSellerId?: string
}) {
  const params = new URLSearchParams()
  if (filter?.sellerId) params.set('sellerId', filter.sellerId)
  if (filter?.status) params.set('status', filter.status)
  if (filter?.destinationRefineryId) params.set('destinationRefineryId', filter.destinationRefineryId)
  if (filter?.destinationSellerId) params.set('destinationSellerId', filter.destinationSellerId)
  const query = params.toString()
  return getJson<TransportationPermit[]>(`/api/transportation-permits${query ? `?${query}` : ''}`)
}

export interface NewPermitInput {
  permitNo: string
  sellerId: string
  mineralTypeId: string
  netWeightKg: string
  grossWeightKg: string
  producedAtId?: string
  regionId: string
  districtId: string
  mineralMarketId: string
  totalValueTzs: string
  royaltyPaidTzs: string
  destinationType: PermitDestinationType
  refineryId: string
  destinationSellerId: string
  route: string
  validityDays: string
  issuedDate: string
  authorizedOfficerName: string
  packageCount: string
  processingWeightBeforeKg: string
  processingWeightAfterKg: string
  purchasePeriodFrom: string
  purchasePeriodTo: string
  hivLevyTzs: string
  cifPaidTzs: string
  receiptNo: string
  mcSealsNo: string
}

export function createPermit(input: NewPermitInput) {
  return postJsonAuthed<TransportationPermit>('/api/transportation-permits', input)
}

export function getTransportationPermit(id: string) {
  return getJson<TransportationPermit>(`/api/transportation-permits/${id}`)
}

/** Only permits still in_transit can be edited. */
export function updateTransportationPermit(id: string, input: NewPermitInput) {
  return putJsonAuthed<TransportationPermit>(`/api/transportation-permits/${id}`, input)
}

/** Seller-to-seller movement: destination seller confirms custody directly. */
export function receivePermit(id: string) {
  return postJsonAuthed<TransportationPermit>(`/api/transportation-permits/${id}/receive`, {})
}

export type PermitDocumentType = 'permit' | 'receipt' | 'other'

export interface PermitDocument {
  id: string
  documentType: PermitDocumentType
  description: string | null
  fileName: string
  mimeType: string | null
  uploadedAt: string
}

export function getPermitDocuments(permitId: string) {
  return getJson<PermitDocument[]>(`/api/transportation-permits/${permitId}/documents`)
}

export function uploadPermitDocument(
  permitId: string,
  file: File,
  documentType: PermitDocumentType,
  description: string,
) {
  const formData = new FormData()
  formData.set('file', file)
  formData.set('documentType', documentType)
  if (description.trim()) formData.set('description', description.trim())
  return postFormAuthed<PermitDocument>(`/api/transportation-permits/${permitId}/documents`, formData)
}

/**
 * This app authenticates via a Bearer header, not cookies, so a document
 * can't just be pointed to with a plain <img>/<iframe> src - fetch it as a
 * blob with the auth header and hand the caller an object URL to display.
 */
export async function fetchPermitDocumentBlob(permitId: string, docId: string): Promise<Blob> {
  const res = await fetch(`/api/transportation-permits/${permitId}/documents/${docId}`, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error('Failed to load document')
  }
  return res.blob()
}

// --- Permit Tracker: a permit's real status, tracked by permit number ---------

export interface PermitTrackerStage {
  key: string
  label: string
  status: 'completed' | 'current' | 'pending' | 'disputed'
  date: string | null
  detail: string | null
}

export interface PermitTrackerResult {
  permitNo: string
  sellerName: string
  mineralTypeName: string
  netWeightKg: number
  stages: PermitTrackerStage[]
}

/** Staff lookup - respects the caller's existing location scoping, same as everywhere else permits are read. */
export function getPermitTrackerStatus(permitNo: string) {
  return getJson<PermitTrackerResult>(`/api/permit-tracker/${encodeURIComponent(permitNo)}`)
}

// --- Permit Tracker: seller self-service (license number + OTP, no staff session) ---

export interface SellerOtpChallenge {
  sessionId: string
  maskedPhone: string
}

export function sellerTrackLogin(licenseNo: string) {
  return postJson<SellerOtpChallenge>('/api/permit-tracker/seller/login', { licenseNo })
}

export function sellerTrackVerify(sessionId: string, code: string) {
  return postJson<{ token: string; sellerName: string }>('/api/permit-tracker/seller/verify', { sessionId, code })
}

export interface SellerPermitSummary {
  permitNo: string
  mineralTypeName: string
  netWeightKg: number
  status: 'in_transit' | 'received'
  destinationName: string
}

/**
 * These take the seller's own short-lived token explicitly, rather than
 * through the staff authHeaders() helper - the public tracking page never
 * has (or should have) a staff session.
 */
export async function getSellerPermits(token: string): Promise<SellerPermitSummary[]> {
  const res = await fetchWithTimeout('/api/permit-tracker/seller/permits', {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    throw new Error('Failed to load permits')
  }
  return res.json()
}

export async function getSellerPermitStatus(token: string, permitNo: string): Promise<PermitTrackerResult> {
  const res = await fetchWithTimeout(`/api/permit-tracker/seller/${encodeURIComponent(permitNo)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message ?? 'Permit not found')
  }
  return data
}

// --- Registry: mineral types & markets ----------------------------------

export interface MineralType {
  id: string
  name: string
  status: 'active' | 'inactive'
  createdAt: string
}

export function getMineralTypes() {
  return getJson<MineralType[]>('/api/mineral-types')
}

export function createMineralType(name: string) {
  return postJsonAuthed<MineralType>('/api/mineral-types', { name })
}

export function deactivateMineralType(id: string) {
  return deleteAuthed<MineralType>(`/api/mineral-types/${id}`)
}

export function activateMineralType(id: string) {
  return postJsonAuthed<MineralType>(`/api/mineral-types/${id}/activate`, {})
}

export interface MineralMarket {
  id: string
  name: string
  status: 'active' | 'inactive'
  createdAt: string
}

export function getMineralMarkets() {
  return getJson<MineralMarket[]>('/api/mineral-markets')
}

export function createMineralMarket(name: string) {
  return postJsonAuthed<MineralMarket>('/api/mineral-markets', { name })
}

export function deactivateMineralMarket(id: string) {
  return deleteAuthed<MineralMarket>(`/api/mineral-markets/${id}`)
}

export function activateMineralMarket(id: string) {
  return postJsonAuthed<MineralMarket>(`/api/mineral-markets/${id}/activate`, {})
}

export interface MiningLicense {
  id: string
  code: string
  status: 'active' | 'inactive'
  createdAt: string
}

export function getMiningLicenses() {
  return getJson<MiningLicense[]>('/api/mining-licenses')
}

export function createMiningLicense(code: string) {
  return postJsonAuthed<MiningLicense>('/api/mining-licenses', { code })
}

export function deactivateMiningLicense(id: string) {
  return deleteAuthed<MiningLicense>(`/api/mining-licenses/${id}`)
}

export function activateMiningLicense(id: string) {
  return postJsonAuthed<MiningLicense>(`/api/mining-licenses/${id}/activate`, {})
}

// --- Processes: refinery batches (receiving + results) -----------------

export interface RefineryBatch {
  id: string
  batchRef: string
  refineryId: string
  refineryName: string
  sellerId: string
  sellerName: string
  sellerType: 'ASM' | 'LSM'
  goldType: string | null
  receivedWeightGrams: number
  receivedAt: string
  /** Null for batches recorded before the receipt-header fields were added. */
  reference: string | null
  receivedTime: string | null
  broughtByName: string | null
  witnessName: string | null
  refineryRepresentativeName: string | null
  status: 'received' | 'agreed' | 'disputed'
  permitCount: number
  permitNos: string[]
  createdAt: string
}

export interface RefineryResultItem {
  id: string
  resultId: string
  permitId: string | null
  permitNo: string | null
  mineralTypeId: string
  mineralTypeName: string
  meltedWeightGrams: number
  purityPercent: number
  pricePerGramTzs: number | null
  fineWeightGrams: number
  totalValueTzs: number | null
}

export interface RefineryResult {
  id: string
  batchId: string
  meltedWeightGrams: number
  purityPercent: number
  fineWeightGrams: number
  pricePerGramTzs: number | null
  totalValueTzs: number | null
  decision: 'agreed' | 'disputed'
  resultDate: string
  notes: string | null
  items: RefineryResultItem[]
  hasAgreement: boolean
  agreementId: string | null
  hasStandardInvoice: boolean
  createdAt: string
}

export interface RefineryBatchDetail extends RefineryBatch {
  permits: {
    id: string
    permitNo: string
    holderName: string
    netWeightKg: number
    mineralTypeId: string
    mineralTypeName: string
    /** Null for permits consolidated before witnessed weights were captured. */
    witnessedGrossWeightGrams: number | null
    witnessedNetWeightGrams: number | null
  }[]
  results: RefineryResult[]
}

export function getRefineryBatches() {
  return getJson<RefineryBatch[]>('/api/refinery-batches')
}

export function getRefineryBatch(id: string) {
  return getJson<RefineryBatchDetail>(`/api/refinery-batches/${id}`)
}

export interface NewRefineryBatchItemInput {
  permitId: string
  witnessedGrossWeightGrams: string
  witnessedNetWeightGrams: string
}

export function createRefineryBatch(input: {
  batchRef: string
  reference: string
  refineryId: string
  sellerId: string
  receivedAt: string
  receivedTime: string
  broughtByName: string
  witnessName: string
  refineryRepresentativeName: string
  items: NewRefineryBatchItemInput[]
}) {
  return postJsonAuthed<RefineryBatch>('/api/refinery-batches', input)
}

export interface NewRefineryResultItemInput {
  permitId: string
  mineralTypeId: string
  meltedWeightGrams: string
  purityPercent: string
}

export function createRefineryResult(
  batchId: string,
  input: {
    decision: 'agreed' | 'disputed'
    resultDate: string
    notes: string
    items: NewRefineryResultItemInput[]
  },
) {
  return postJsonAuthed<RefineryResult>(`/api/refinery-batches/${batchId}/results`, input)
}

// --- Mineral prices (daily reference price per mineral) -----------------

export interface MineralPrice {
  id: string
  mineralTypeId: string
  mineralTypeName: string
  priceDate: string
  pricePerGramTzs: number
  createdAt: string
}

export function getMineralPrices(filter?: { mineralTypeId?: string; date?: string }) {
  const params = new URLSearchParams()
  if (filter?.mineralTypeId) params.set('mineralTypeId', filter.mineralTypeId)
  if (filter?.date) params.set('date', filter.date)
  const qs = params.toString()
  return getJson<MineralPrice[]>(`/api/mineral-prices${qs ? `?${qs}` : ''}`)
}

export function upsertMineralPrice(input: { mineralTypeId: string; priceDate: string; pricePerGramTzs: string }) {
  return postJsonAuthed<MineralPrice>('/api/mineral-prices', input)
}

// --- Processes: gold purchase agreements --------------------------------

export interface EligibleRefineryResult {
  resultId: string
  sellerId: string
  sellerName: string
  batchRef: string
  fineWeightGrams: number
  purityPercent: number
  totalValueTzs: number | null
}

export function getEligibleRefineryResults() {
  return getJson<EligibleRefineryResult[]>('/api/gold-purchase-agreements/eligible-results')
}

export interface AgreementPayment {
  id: string
  amountTzs: number
  paidDate: string
  paymentReference: string | null
  paidBy: string | null
}

/** Maker-checker-approver payment chain: gfo -> verifier1 -> final (routed by TZS value). */
export type ApprovalStep = 'gfo' | 'verifier1' | 'final'

export interface AgreementApproval {
  id: string
  step: ApprovalStep
  requiredRole: string
  approvedByUserId: string | null
  approvedByName: string | null
  approvedAt: string | null
  notes: string | null
}

export type PaymentInstructionStatus = 'pending' | 'completed' | 'failed'

export interface SettlementInvoice {
  invoiceNo: string
  amountTzs: number
  status: InvoiceStatus
  paymentInstruction: {
    status: PaymentInstructionStatus
    externalReference: string | null
    paidDate: string | null
  } | null
}

export interface PrepaymentContext {
  invoiceNo: string
  amountTzs: number
  paid: boolean
  paidDate: string | null
  amountOwingTzs: number | null
}

export interface GoldPurchaseAgreement {
  id: string
  agreementNo: string
  resultId: string
  sellerId: string
  sellerName: string
  bankAccount: { id: string; bankName: string; branchName: string; accountNo: string; accountHolderName: string }
  batchId: string
  batchRef: string
  refineryName: string
  fineWeightGrams: number
  purityPercent: number
  totalValueTzs: number | null
  toRegion: string | null
  totalValueWords: string | null
  declarationDate: string | null
  governmentWitnessName: string | null
  governmentWitnessPosition: string | null
  governmentWitnessDate: string | null
  refineryAckDate: string | null
  bankOfficialName: string | null
  bankOfficialPosition: string | null
  bankOfficialDate: string | null
  attachmentFileName: string | null
  stage: PaymentStage
  payment: AgreementPayment | null
  settlementInvoice: SettlementInvoice | null
  /** Only present (and non-null) for an LSM agreement that hasn't reached settlement yet - see settlementInvoice once it has. */
  prepaymentContext?: PrepaymentContext | null
  approvals: AgreementApproval[]
  createdAt: string
}

export function getGoldPurchaseAgreements() {
  return getJson<GoldPurchaseAgreement[]>('/api/gold-purchase-agreements')
}

export interface PendingApproval {
  id: string
  agreementNo: string
  sellerName: string
  totalValueTzs: number | null
  stage: PaymentStage
  step: ApprovalStep
  requiredRole: string
}

/** Agreements sitting at this user's own step in the approval chain - powers the Topbar badge and the Approvals Inbox. */
export function getPendingApprovals() {
  return getJson<PendingApproval[]>('/api/gold-purchase-agreements/pending-approvals')
}

export function getGoldPurchaseAgreement(id: string) {
  return getJson<GoldPurchaseAgreement>(`/api/gold-purchase-agreements/${id}`)
}

export interface NewAgreementInput {
  agreementNo: string
  resultId: string
  sellerBankAccountId: string
  toRegion: string
  totalValueWords: string
  declarationDate: string
  governmentWitnessName: string
  governmentWitnessPosition: string
  governmentWitnessDate: string
  refineryAckDate: string
  bankOfficialName: string
  bankOfficialPosition: string
  bankOfficialDate: string
}

export function createGoldPurchaseAgreement(input: NewAgreementInput) {
  return postJsonAuthed<GoldPurchaseAgreement>('/api/gold-purchase-agreements', input)
}

/** Approves one step of the maker-checker-approver chain; requires the acting user to hold that step's required role. */
export function approveAgreementStep(id: string, step: ApprovalStep, notes: string) {
  return postJsonAuthed<GoldPurchaseAgreement>(`/api/gold-purchase-agreements/${id}/approvals/${step}/approve`, { notes })
}

/** Uploads (or replaces) the scanned/signed copy of the agreement. */
export function uploadAgreementAttachment(id: string, file: File) {
  const formData = new FormData()
  formData.set('file', file)
  return postFormAuthed<GoldPurchaseAgreement>(`/api/gold-purchase-agreements/${id}/attachment`, formData)
}

/**
 * This app authenticates via a Bearer header, not cookies, so a plain
 * <a href> can't carry the token - fetch the file as a blob with the auth
 * header, then trigger a client-side save via a temporary object URL.
 */
export async function downloadAgreementAttachment(id: string, fileName: string): Promise<void> {
  const res = await fetch(`/api/gold-purchase-agreements/${id}/attachment`, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error('Failed to download attachment')
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export interface AgreementDocumentsRefinery {
  id: string
  name: string
  address: string | null
  phone: string | null
  email: string | null
}

export interface AgreementDocumentsBatch {
  id: string
  batchRef: string
  reference: string | null
  receivedAt: string
  receivedTime: string | null
  receivedWeightGrams: number
  broughtByName: string | null
  witnessName: string | null
  refineryRepresentativeName: string | null
}

export interface AgreementMineralItem {
  mineralTypeName: string
  meltedWeightGrams: number
  purityPercent: number
  pricePerGramTzs: number | null
  fineWeightGrams: number
  totalValueTzs: number | null
}

export interface AgreementDocumentsData {
  agreement: GoldPurchaseAgreement
  resultDate: string
  seller: Seller
  refinery: AgreementDocumentsRefinery | null
  batch: AgreementDocumentsBatch
  mineralItems: AgreementMineralItem[]
  permits: TransportationPermit[]
}

/** Everything needed to render the three print-ready documents (GPA, receipts, permits) for one agreement. */
export function getAgreementDocuments(id: string) {
  return getJson<AgreementDocumentsData>(`/api/gold-purchase-agreements/${id}/documents`)
}

// --- Processes: LSM consignments & prepayment ----------------------------

export interface LsmConsignment {
  id: string
  sellerId: string
  sellerName: string
  permitId: string
  permitNo: string
  mineralTypeId: string
  mineralTypeName: string
  pricePerGramTzs: number
  weightGrams: number
  totalValueTzs: number
  createdAt: string
}

export function getLsmConsignments() {
  return getJson<LsmConsignment[]>('/api/lsm-consignments')
}

export function createLsmConsignment(input: { permitId: string; mineralTypeId: string; weightGrams: string }) {
  return postJsonAuthed<LsmConsignment>('/api/lsm-consignments', input)
}

// --- Invoices --------------------------------------------------------------

export type InvoiceType = 'prepayment' | 'standard'
export type InvoiceStatus = 'unpaid' | 'paid'

export interface Invoice {
  id: string
  invoiceNo: string
  sellerId: string
  sellerName: string
  invoiceType: InvoiceType
  consignmentId: string | null
  agreementId: string | null
  appliedToInvoiceId: string | null
  appliedToInvoiceNo: string | null
  amountTzs: number
  status: InvoiceStatus
  paidDate: string | null
  paymentReference: string | null
  createdAt: string
}

export function getInvoices(filter?: { sellerId?: string; status?: InvoiceStatus; type?: InvoiceType }) {
  const params = new URLSearchParams()
  if (filter?.sellerId) params.set('sellerId', filter.sellerId)
  if (filter?.status) params.set('status', filter.status)
  if (filter?.type) params.set('type', filter.type)
  const query = params.toString()
  return getJson<Invoice[]>(`/api/invoices${query ? `?${query}` : ''}`)
}

export interface InvoiceRelatedInvoice {
  invoiceNo: string
  invoiceType: InvoiceType
  amountTzs: number
  status: InvoiceStatus
}

export interface InvoiceDetail extends Invoice {
  consignment: {
    permitNo: string
    mineralTypeName: string
    weightGrams: number
    pricePerGramTzs: number
    totalValueTzs: number
  } | null
  agreement: {
    id: string
    agreementNo: string
    stage: PaymentStage
    fineWeightGrams: number
    purityPercent: number
    totalValueTzs: number | null
  } | null
  /** The invoice this one was applied against (e.g. a standard invoice's underlying prepayment), if any. */
  appliedToInvoice: InvoiceRelatedInvoice | null
  /** The invoice that was later applied against this one (e.g. a prepayment's eventual standard invoice), if any. */
  appliedByInvoice: InvoiceRelatedInvoice | null
  paymentInstruction: {
    status: PaymentInstructionStatus
    amountTzs: number
    bankName: string
    branchName: string
    accountNo: string
    externalReference: string | null
    paidDate: string | null
  } | null
}

/** What makes up one invoice - the underlying consignment or agreement, any applied invoice on either side, and its payment instruction. */
export function getInvoice(id: string) {
  return getJson<InvoiceDetail>(`/api/invoices/${id}`)
}

// --- Payment instructions (interface table to the external payment system) ---

export interface PaymentInstruction {
  id: string
  invoiceId: string
  invoiceNo: string
  invoiceType: InvoiceType
  agreementId: string | null
  agreementNo: string | null
  sellerId: string
  sellerName: string
  amountTzs: number
  bankName: string
  branchName: string
  accountNo: string
  accountHolderName: string
  status: PaymentInstructionStatus
  externalReference: string | null
  feedbackNotes: string | null
  feedbackAt: string | null
  paidDate: string | null
  /** When the payment was sent to iCBS ICBS_PAYMENT_INTERFACE (null = not yet). */
  icbsPushedAt: string | null
  icbsPushAttempts: number
  icbsLastError: string | null
  icbsBatchNo: number | null
  icbsPaymentId: number | null
  /** iCBS STATUS (NEW, then OLD once loaded) and STATUS_DESCRIPTION (PAID, REJECTED...). */
  icbsStatus: string | null
  icbsStatusDescription: string | null
  createdAt: string
}

/** Staff, read-only view of the interface table - what's pending/completed/failed with the external payment system. */
export function getPaymentInstructions(filter?: { status?: PaymentInstructionStatus; sellerId?: string }) {
  const params = new URLSearchParams()
  if (filter?.status) params.set('status', filter.status)
  if (filter?.sellerId) params.set('sellerId', filter.sellerId)
  const query = params.toString()
  return getJson<PaymentInstruction[]>(`/api/payment-instructions${query ? `?${query}` : ''}`)
}

/**
 * Temporary staff fallback for use until the external payment system is
 * actually connected - lets a Payments Officer/Administrator confirm a
 * payment by hand. Remove once every instruction is expected to close
 * out via the real integration instead.
 */
export function markPaymentInstructionPaid(
  id: string,
  input: { paidDate: string; paymentReference: string; notes: string },
) {
  return postJsonAuthed<PaymentInstruction>(`/api/payment-instructions/${id}/mark-paid`, input)
}

// --- Creditors (ASM & LSM sellers) -----------------------------------------

export interface CreditorLedgerEntry {
  id: string
  transactionDate: string
  description: string
  reference: string | null
  amountDr: number | null
  amountCr: number | null
  runningBalanceTzs: number
}

export interface CreditorStatement {
  sellerId: string
  sellerName: string
  balanceTzs: number
  entries: CreditorLedgerEntry[]
}

export function getCreditorStatement(sellerId: string) {
  return getJson<CreditorStatement>(`/api/creditors/${sellerId}/ledger`)
}

export function getCreditorBalance(sellerId: string) {
  return getJson<{ sellerId: string; balanceTzs: number }>(`/api/creditors/${sellerId}/balance`)
}

export interface LsmSettlementRow {
  consignmentId: string
  sellerId: string
  sellerName: string
  permitNo: string
  declaredValueTzs: number
  confirmedValueTzs: number | null
  varianceTzs: number | null
  agreementId: string | null
  agreementNo: string | null
}

export function getLsmSettlementReport() {
  return getJson<LsmSettlementRow[]>('/api/creditors/over-under-payment')
}

// --- iCBS setup (Administrator) --------------------------------------------

/** Values DGPP writes on every ICBS_PAYMENT_INTERFACE line. */
export interface IcbsCodes {
  drClientNo: string
  drAccountNo: string
  drAccountType: string
  drBicCode: string
  crClientNo: string
  crAccountNo: string
  crAccountType: string
  crBicCode: string
  paymentSource: string
  currencyCode: string
  currencyConversionType: string
  countCategory: string
  directionCategory: string
  initialStatus: string
  paidStatuses: string
  failedStatuses: string
}

export interface IcbsSyncResult {
  ranAt: string
  batchesSent: number
  paymentsSent: number
  batchesFailed: number
  paymentsHeld: number
  completed: number
  failed: number
  skippedReason: string | null
  error: string | null
}

export interface IcbsSettings extends IcbsCodes {
  enabled: boolean
  /** Next BATCH_NO / PAYMENT_ID; null = continue after the highest in iCBS. */
  nextBatchNo: number | null
  nextPaymentId: number | null
  missing: (keyof IcbsCodes)[]
  connectionConfigured: boolean
  lastSync: IcbsSyncResult | null
  updatedAt: string | null
  updatedByName: string | null
}

export type IcbsSettingsInput = Partial<IcbsCodes> & {
  enabled?: boolean
  nextBatchNo?: number | string | null
  nextPaymentId?: number | string | null
}

export function getIcbsSettings() {
  return getJson<IcbsSettings>('/api/icbs-settings')
}

export function saveIcbsSettings(input: IcbsSettingsInput) {
  return putJsonAuthed<IcbsSettings>('/api/icbs-settings', input)
}

export function testIcbsConnection() {
  return postJsonAuthed<{ ok: boolean; message: string }>('/api/icbs-settings/test-connection', {})
}

export function runIcbsSync() {
  return postJsonAuthed<IcbsSyncResult>('/api/icbs-settings/sync', {})
}
