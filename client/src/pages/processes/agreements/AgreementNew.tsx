import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import {
  createGoldPurchaseAgreement,
  getEligibleRefineryResults,
  getSeller,
  type EligibleRefineryResult,
  type Seller,
} from '../../../lib/api'
import { tzsAmountToWords } from '../../../lib/numberToWords'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

export function AgreementNew() {
  const location = useLocation()
  const preselectedResultId = (location.state as { resultId?: string } | null)?.resultId ?? ''

  const [agreementNo, setAgreementNo] = useState('')
  const [resultId, setResultId] = useState(preselectedResultId)
  const [sellerBankAccountId, setSellerBankAccountId] = useState('')
  const [toRegion, setToRegion] = useState('')
  const [declarationDate, setDeclarationDate] = useState(new Date().toISOString().slice(0, 10))
  const [governmentWitnessName, setGovernmentWitnessName] = useState('')
  const [governmentWitnessPosition, setGovernmentWitnessPosition] = useState('')
  const [governmentWitnessDate, setGovernmentWitnessDate] = useState(new Date().toISOString().slice(0, 10))
  const [refineryAckDate, setRefineryAckDate] = useState(new Date().toISOString().slice(0, 10))
  const [bankOfficialName, setBankOfficialName] = useState('')
  const [bankOfficialPosition, setBankOfficialPosition] = useState('')
  const [bankOfficialDate, setBankOfficialDate] = useState('')

  const [eligibleResults, setEligibleResults] = useState<EligibleRefineryResult[]>([])
  const [seller, setSeller] = useState<Seller | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    getEligibleRefineryResults()
      .then(setEligibleResults)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load eligible results'))
  }, [])

  const selectedResult = eligibleResults.find((r) => r.resultId === resultId)
  const totalValueWords = selectedResult?.totalValueTzs != null ? tzsAmountToWords(selectedResult.totalValueTzs) : ''

  useEffect(() => {
    setSellerBankAccountId('')
    if (!selectedResult) {
      setSeller(null)
      return
    }
    getSeller(selectedResult.sellerId)
      .then((s) => {
        setSeller(s)
        // Most sellers only have one account, and picking it is easy to miss
        // when the result arrived pre-selected (e.g. via the refinery batch
        // shortcut) - default to the primary one (or the only one) so a
        // required field isn't silently left blank.
        const defaultAccount = s.bankAccounts.find((a) => a.isPrimary) ?? (s.bankAccounts.length === 1 ? s.bankAccounts[0] : undefined)
        if (defaultAccount) {
          setSellerBankAccountId(defaultAccount.id)
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load seller'))
  }, [selectedResult?.sellerId])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const agreement = await createGoldPurchaseAgreement({
        agreementNo,
        resultId,
        sellerBankAccountId,
        toRegion,
        totalValueWords,
        declarationDate,
        governmentWitnessName,
        governmentWitnessPosition,
        governmentWitnessDate,
        refineryAckDate,
        bankOfficialName,
        bankOfficialPosition,
        bankOfficialDate,
      })
      navigate(`/processes/agreements/${agreement.id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create agreement')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="New Gold Purchase Agreement"
        description="Records the agreement between the Bank of Tanzania and a seller once refinery results are agreed."
      />

      <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="agreementNo" className={labelClass}>
              Agreement no.
            </label>
            <input
              id="agreementNo"
              value={agreementNo}
              onChange={(e) => setAgreementNo(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="resultId" className={labelClass}>
              Agreed refinery result
            </label>
            <select id="resultId" value={resultId} onChange={(e) => setResultId(e.target.value)} required className={inputClass}>
              <option value="">Select a result…</option>
              {eligibleResults.map((r) => (
                <option key={r.resultId} value={r.resultId}>
                  {r.batchRef} &middot; {r.sellerName} &middot; {r.fineWeightGrams.toLocaleString()} g fine
                </option>
              ))}
            </select>
          </div>

          {selectedResult && (
            <div className="sm:col-span-2 rounded-md border border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
              <strong>{selectedResult.sellerName}</strong> &middot; {selectedResult.fineWeightGrams.toLocaleString()} g
              fine gold &middot; {selectedResult.purityPercent}% purity
              {selectedResult.totalValueTzs !== null && (
                <> &middot; TZS {selectedResult.totalValueTzs.toLocaleString()}</>
              )}
            </div>
          )}

          <div>
            <label htmlFor="sellerBankAccountId" className={labelClass}>
              Pay to bank account
            </label>
            <select
              id="sellerBankAccountId"
              value={sellerBankAccountId}
              onChange={(e) => setSellerBankAccountId(e.target.value)}
              disabled={!seller}
              required
              className={inputClass}
            >
              <option value="">{seller ? 'Select an account…' : 'Select a result first'}</option>
              {seller?.bankAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bankName} &middot; {a.branchName} &middot; {a.accountNo}
                  {a.isPrimary ? ' (primary)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="toRegion" className={labelClass}>
              To region
            </label>
            <input id="toRegion" value={toRegion} onChange={(e) => setToRegion(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="totalValueWords" className={labelClass}>
              Total value payable in words
            </label>
            <input
              id="totalValueWords"
              value={totalValueWords}
              placeholder={selectedResult ? undefined : 'Select a result first'}
              disabled
              readOnly
              className={`${inputClass} cursor-not-allowed text-ink-muted`}
            />
          </div>
          <div>
            <label htmlFor="declarationDate" className={labelClass}>
              Seller declaration date
            </label>
            <input
              id="declarationDate"
              type="date"
              value={declarationDate}
              onChange={(e) => setDeclarationDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="refineryAckDate" className={labelClass}>
              Refinery acknowledgement date
            </label>
            <input
              id="refineryAckDate"
              type="date"
              value={refineryAckDate}
              onChange={(e) => setRefineryAckDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="governmentWitnessName" className={labelClass}>
              Government witness (Mining Commission)
            </label>
            <input
              id="governmentWitnessName"
              value={governmentWitnessName}
              onChange={(e) => setGovernmentWitnessName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="governmentWitnessPosition" className={labelClass}>
              Witness position
            </label>
            <input
              id="governmentWitnessPosition"
              value={governmentWitnessPosition}
              onChange={(e) => setGovernmentWitnessPosition(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="governmentWitnessDate" className={labelClass}>
              Witness date
            </label>
            <input
              id="governmentWitnessDate"
              type="date"
              value={governmentWitnessDate}
              onChange={(e) => setGovernmentWitnessDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="bankOfficialName" className={labelClass}>
              Bank of Tanzania official
            </label>
            <input
              id="bankOfficialName"
              value={bankOfficialName}
              onChange={(e) => setBankOfficialName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="bankOfficialPosition" className={labelClass}>
              Official position
            </label>
            <input
              id="bankOfficialPosition"
              value={bankOfficialPosition}
              onChange={(e) => setBankOfficialPosition(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="bankOfficialDate" className={labelClass}>
              Official date
            </label>
            <input
              id="bankOfficialDate"
              type="date"
              value={bankOfficialDate}
              onChange={(e) => setBankOfficialDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="mt-6">
          {submitting ? 'Creating…' : 'Create agreement'}
        </Button>
      </form>
    </>
  )
}
