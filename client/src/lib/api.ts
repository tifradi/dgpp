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
  email: string
  displayName: string
  phone: string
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

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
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
  const res = await fetch(path, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error(`Request to ${path} failed with status ${res.status}`)
  }
  return res.json() as Promise<T>
}

async function postJsonAuthed<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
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
  const res = await fetch(path, {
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
  const res = await fetch(path, {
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
  const res = await fetch(path, { method: 'DELETE', headers: authHeaders() })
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

export function createUser(name: string, email: string) {
  return postJsonAuthed<AppUser>('/api/users', { name, email })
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

// --- Processes: client registration ----------------------------------

/** Shared 4-stage payment tracker, used by both Registration and GoldPurchaseAgreement. */
export type PaymentStage = 'received' | 'verification' | 'processing_payment' | 'payment_completed'

export type RegistrationStage = PaymentStage

export interface Registration {
  id: string
  clientName: string
  clientContact: string
  refineryName: string
  goldWeightGrams: number
  assayPurityPercent: number
  assayNotes: string
  decision: 'agree'
  signedFormFileName: string | null
  stage: RegistrationStage
  paymentAmount: number | null
  locked: true
  submittedAt: string
}

export function getRegistrations() {
  return getJson<Registration[]>('/api/registrations')
}

export function getRegistration(id: string) {
  return getJson<Registration>(`/api/registrations/${id}`)
}

export interface NewRegistrationInput {
  clientName: string
  clientContact: string
  refineryName: string
  goldWeightGrams: string
  assayPurityPercent: string
  assayNotes: string
  signedForm: File
}

export function createRegistration(input: NewRegistrationInput) {
  const formData = new FormData()
  formData.set('clientName', input.clientName)
  formData.set('clientContact', input.clientContact)
  formData.set('refineryName', input.refineryName)
  formData.set('goldWeightGrams', input.goldWeightGrams)
  formData.set('assayPurityPercent', input.assayPurityPercent)
  formData.set('assayNotes', input.assayNotes)
  formData.set('decision', 'agree')
  formData.set('signedForm', input.signedForm)
  return postFormAuthed<Registration>('/api/registrations', formData)
}

/** Demo-only: stands in for real staff verification / payment integrations. */
export function advanceRegistrationStage(id: string) {
  return postJsonAuthed<Registration>(`/api/registrations/${id}/advance-stage`, {})
}

// --- Registry: banks -----------------------------------------------

export interface BankBranch {
  id: string
  name: string
}

export interface Bank {
  id: string
  name: string
  createdAt: string
  branches: BankBranch[]
}

export function getBanks() {
  return getJson<Bank[]>('/api/banks')
}

export function getBank(id: string) {
  return getJson<Bank>(`/api/banks/${id}`)
}

export function createBank(name: string) {
  return postJsonAuthed<Bank>('/api/banks', { name })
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
  mineralType: string
  netWeightKg: number
  grossWeightKg: number | null
  producedAt: string | null
  regionId: string | null
  regionName: string | null
  districtId: string | null
  districtName: string | null
  mineralMarket: string | null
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
  holderName: string
  mineralType: string
  netWeightKg: string
  grossWeightKg: string
  producedAt: string
  regionId: string
  districtId: string
  mineralMarket: string
  totalValueTzs: string
  royaltyPaidTzs: string
  destinationType: PermitDestinationType
  refineryId: string
  destinationSellerId: string
  route: string
  validityDays: string
  issuedDate: string
  authorizedOfficerName: string
}

export function createPermit(input: NewPermitInput) {
  return postJsonAuthed<TransportationPermit>('/api/transportation-permits', input)
}

/** Seller-to-seller movement: destination seller confirms custody directly. */
export function receivePermit(id: string) {
  return postJsonAuthed<TransportationPermit>(`/api/transportation-permits/${id}/receive`, {})
}

// --- Processes: refinery batches (receiving + results) -----------------

export interface RefineryBatch {
  id: string
  batchRef: string
  refineryId: string
  refineryName: string
  sellerId: string
  sellerName: string
  goldType: string | null
  receivedWeightGrams: number
  receivedAt: string
  status: 'received' | 'agreed' | 'disputed'
  permitCount: number
  createdAt: string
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
  createdAt: string
}

export interface RefineryBatchDetail extends RefineryBatch {
  permits: { id: string; permitNo: string; holderName: string; netWeightKg: number }[]
  results: RefineryResult[]
}

export function getRefineryBatches() {
  return getJson<RefineryBatch[]>('/api/refinery-batches')
}

export function getRefineryBatch(id: string) {
  return getJson<RefineryBatchDetail>(`/api/refinery-batches/${id}`)
}

export function createRefineryBatch(input: {
  batchRef: string
  refineryId: string
  sellerId: string
  goldType: string
  receivedWeightGrams: string
  receivedAt: string
  permitIds: string[]
}) {
  return postJsonAuthed<RefineryBatch>('/api/refinery-batches', input)
}

export function createRefineryResult(
  batchId: string,
  input: {
    meltedWeightGrams: string
    purityPercent: string
    fineWeightGrams: string
    pricePerGramTzs: string
    totalValueTzs: string
    decision: 'agreed' | 'disputed'
    resultDate: string
    notes: string
  },
) {
  return postJsonAuthed<RefineryResult>(`/api/refinery-batches/${batchId}/results`, input)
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

export interface GoldPurchaseAgreement {
  id: string
  agreementNo: string
  resultId: string
  sellerId: string
  sellerName: string
  bankAccount: { id: string; bankName: string; branchName: string; accountNo: string }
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
  stage: PaymentStage
  payment: AgreementPayment | null
  createdAt: string
}

export function getGoldPurchaseAgreements() {
  return getJson<GoldPurchaseAgreement[]>('/api/gold-purchase-agreements')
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

/** Demo-only: stands in for real staff verification integrations (received -> verification -> processing_payment only). */
export function advanceAgreementStage(id: string) {
  return postJsonAuthed<GoldPurchaseAgreement>(`/api/gold-purchase-agreements/${id}/advance-stage`, {})
}

/** Records the actual payment and moves processing_payment -> payment_completed. */
export function payAgreement(
  id: string,
  input: { amountTzs: string; paidDate: string; paymentReference: string; paidBy: string; notes: string },
) {
  return postJsonAuthed<GoldPurchaseAgreement>(`/api/gold-purchase-agreements/${id}/pay`, input)
}
