import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { getBanks, getRegions, type Bank, type NewSellerInput, type Region, type Seller } from '../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

interface AccountFormState {
  bankId: string
  bankBranchId: string
  accountNo: string
  accountHolderName: string
  isPrimary: boolean
}

function emptyAccount(): AccountFormState {
  return { bankId: '', bankBranchId: '', accountNo: '', accountHolderName: '', isPrimary: false }
}

function accountsFromSeller(seller: Seller | undefined): AccountFormState[] {
  if (!seller || seller.bankAccounts.length === 0) return [emptyAccount()]
  return seller.bankAccounts.map((a) => ({
    bankId: '',
    bankBranchId: a.bankBranchId,
    accountNo: a.accountNo,
    accountHolderName: a.accountHolderName,
    isPrimary: a.isPrimary,
  }))
}

interface SellerFormProps {
  initialSeller?: Seller
  onSubmit: (input: NewSellerInput) => Promise<void>
  submitLabel: string
  submittingLabel: string
}

export function SellerForm({ initialSeller, onSubmit, submitLabel, submittingLabel }: SellerFormProps) {
  const [name, setName] = useState(initialSeller?.name ?? '')
  const [miningDealerLicenseNo, setMiningDealerLicenseNo] = useState(
    initialSeller?.miningDealerLicenseNo ?? '',
  )
  const [tinVrnNo, setTinVrnNo] = useState(initialSeller?.tinVrnNo ?? '')
  const [postalAddress, setPostalAddress] = useState(initialSeller?.postalAddress ?? '')
  const [regionId, setRegionId] = useState(initialSeller?.regionId ?? '')
  const [districtId, setDistrictId] = useState(initialSeller?.districtId ?? '')
  const [phone, setPhone] = useState(initialSeller?.phone ?? '')
  const [email, setEmail] = useState(initialSeller?.email ?? '')
  const [sellerType, setSellerType] = useState<'ASM' | 'LSM'>(initialSeller?.sellerType ?? 'ASM')
  const [accounts, setAccounts] = useState<AccountFormState[]>(() => accountsFromSeller(initialSeller))
  const [banks, setBanks] = useState<Bank[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    getBanks()
      .then(setBanks)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load banks'))
    getRegions()
      .then(setRegions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load regions'))
  }, [])

  // Once banks load, resolve each existing account's bank from its branch
  // (the API only stores/returns bankBranchId, so the bank dropdown's
  // value has to be derived rather than coming straight from the seller).
  useEffect(() => {
    if (banks.length === 0) return
    setAccounts((prev) =>
      prev.map((a) => {
        if (a.bankId || !a.bankBranchId) return a
        const owningBank = banks.find((b) => b.branches.some((br) => br.id === a.bankBranchId))
        return owningBank ? { ...a, bankId: owningBank.id } : a
      }),
    )
  }, [banks])

  const selectedRegion = regions.find((r) => r.id === regionId)

  function updateAccount(index: number, patch: Partial<AccountFormState>) {
    setAccounts((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)))
  }

  function addAccount() {
    setAccounts((prev) => [...prev, emptyAccount()])
  }

  function removeAccount(index: number) {
    setAccounts((prev) => prev.filter((_, i) => i !== index))
  }

  function setPrimary(index: number) {
    setAccounts((prev) => prev.map((a, i) => ({ ...a, isPrimary: i === index })))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const filled = accounts.filter(
      (a) => a.bankBranchId || a.accountNo.trim() || a.accountHolderName.trim(),
    )
    for (const a of filled) {
      if (!a.bankBranchId || !a.accountNo.trim() || !a.accountHolderName.trim()) {
        setError('Each bank account needs a bank, a branch, an account number, and an account holder name.')
        return
      }
    }

    setSubmitting(true)
    try {
      await onSubmit({
        name,
        miningDealerLicenseNo,
        tinVrnNo,
        postalAddress,
        regionId,
        districtId,
        phone,
        email,
        sellerType,
        bankAccounts: filled.map((a) => ({
          bankBranchId: a.bankBranchId,
          accountNo: a.accountNo,
          accountHolderName: a.accountHolderName,
          isPrimary: a.isPrimary,
        })),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save seller')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={labelClass}>
            Name of licensed seller
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="miningDealerLicenseNo" className={labelClass}>
            Mining/dealer license no.
          </label>
          <input
            id="miningDealerLicenseNo"
            value={miningDealerLicenseNo}
            onChange={(e) => setMiningDealerLicenseNo(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="tinVrnNo" className={labelClass}>
            TIN/VRN no.
          </label>
          <input
            id="tinVrnNo"
            value={tinVrnNo}
            onChange={(e) => setTinVrnNo(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="sellerType" className={labelClass}>
            Seller type
          </label>
          <select
            id="sellerType"
            value={sellerType}
            onChange={(e) => setSellerType(e.target.value as 'ASM' | 'LSM')}
            className={inputClass}
          >
            <option value="ASM">ASM - Artisanal &amp; Small-scale Mining</option>
            <option value="LSM">LSM - Large-scale Mining</option>
          </select>
        </div>
        <div>
          <label htmlFor="regionId" className={labelClass}>
            Region
          </label>
          <select
            id="regionId"
            value={regionId}
            onChange={(e) => {
              setRegionId(e.target.value)
              setDistrictId('')
            }}
            className={inputClass}
          >
            <option value="">Select a region…</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="districtId" className={labelClass}>
            District
          </label>
          <select
            id="districtId"
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            disabled={!selectedRegion}
            className={inputClass}
          >
            <option value="">{selectedRegion ? 'Select a district…' : 'Select a region first'}</option>
            {selectedRegion?.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="postalAddress" className={labelClass}>
            Postal address
          </label>
          <input
            id="postalAddress"
            value={postalAddress}
            onChange={(e) => setPostalAddress(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="phone" className={labelClass}>
            Telephone no.
          </label>
          <input
            id="phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="email" className={labelClass}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy-900">Bank accounts</h2>
          <button
            type="button"
            onClick={addAccount}
            className="text-sm font-semibold text-navy-700 hover:text-gold-600"
          >
            + Add account
          </button>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          A seller may hold more than one account; mark the one payments should default to. Banks
          and branches are managed under{' '}
          <Link to="/banks" className="font-semibold text-navy-700 hover:text-gold-600">
            Registry &rarr; Banks
          </Link>
          .
        </p>

        <div className="mt-3 flex flex-col gap-4">
          {accounts.map((account, i) => {
            const selectedBank = banks.find((b) => b.id === account.bankId)
            return (
              <div key={i} className="rounded-md border border-border bg-surface-alt p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`bankId-${i}`} className={labelClass}>
                      Bank
                    </label>
                    <select
                      id={`bankId-${i}`}
                      value={account.bankId}
                      onChange={(e) => updateAccount(i, { bankId: e.target.value, bankBranchId: '' })}
                      className={inputClass}
                    >
                      <option value="">Select a bank…</option>
                      {banks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`bankBranchId-${i}`} className={labelClass}>
                      Branch
                    </label>
                    <select
                      id={`bankBranchId-${i}`}
                      value={account.bankBranchId}
                      onChange={(e) => updateAccount(i, { bankBranchId: e.target.value })}
                      disabled={!selectedBank}
                      className={inputClass}
                    >
                      <option value="">
                        {selectedBank ? 'Select a branch…' : 'Select a bank first'}
                      </option>
                      {selectedBank?.branches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`accountNo-${i}`} className={labelClass}>
                      Account no.
                    </label>
                    <input
                      id={`accountNo-${i}`}
                      value={account.accountNo}
                      onChange={(e) => updateAccount(i, { accountNo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`accountHolderName-${i}`} className={labelClass}>
                      Account holder name
                    </label>
                    <input
                      id={`accountHolderName-${i}`}
                      value={account.accountHolderName}
                      onChange={(e) => updateAccount(i, { accountHolderName: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="radio"
                      name="primaryAccount"
                      checked={account.isPrimary}
                      onChange={() => setPrimary(i)}
                    />
                    Primary account
                  </label>
                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAccount(i)}
                      className="text-xs font-semibold text-red-600 hover:text-red-700"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      <Button type="submit" disabled={submitting} className="mt-6">
        {submitting ? submittingLabel : submitLabel}
      </Button>
    </form>
  )
}
