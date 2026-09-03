import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getAgreementDocuments, type AgreementDocumentsData } from '../../../../lib/api'
import { DocTitle, FieldTable, Letterhead, PrintPage, SectionHeading, SignatureLine } from './PrintPage'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function AgreementPrintGpa() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<AgreementDocumentsData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    getAgreementDocuments(id)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agreement documents'))
  }, [id])

  if (error) {
    return (
      <PrintPage title="Gold Purchase Agreement">
        <p className="text-sm font-medium text-red-600">{error}</p>
      </PrintPage>
    )
  }
  if (!data) {
    return (
      <PrintPage title="Gold Purchase Agreement">
        <p className="text-sm text-ink-muted">Loading…</p>
      </PrintPage>
    )
  }

  const { agreement, seller, permits } = data
  const royaltyTotal = permits.reduce((sum, p) => sum + (p.royaltyPaidTzs ?? 0), 0)

  return (
    <PrintPage title={`Gold Purchase Agreement — ${agreement.agreementNo}`}>
      <Letterhead institution="The United Republic of Tanzania" subInstitution="Bank of Tanzania" />
      <DocTitle>Gold Purchase Agreement Between</DocTitle>
      <DocTitle>The Bank of Tanzania and {seller.name}</DocTitle>

      <SectionHeading>Details of the Seller</SectionHeading>
      <FieldTable
        rows={[
          [['Name of the Licensed Seller', seller.name]],
          [
            ['Mining/Dealer License No', seller.miningDealerLicenseNo],
            ['TIN/VRN No', seller.tinVrnNo],
          ],
          [
            ['Postal Address', seller.postalAddress ?? '—'],
            ['Region', seller.regionName ?? '—'],
          ],
          [
            ['Telephone No', seller.phone ?? '—'],
            ['Email Address', seller.email ?? '—'],
          ],
        ]}
      />

      <SectionHeading>Confirmation of Government Fees and Tax Collections Payments as per the Mining Commission Valuation</SectionHeading>
      <table className="w-full border-collapse border border-black text-[13px]">
        <thead>
          <tr>
            <th className="border border-black bg-slate-50 px-2 py-1">Item</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Gross Weight (g)</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Royalty Fee (TZS)</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Transport Permit</th>
            <th className="border border-black bg-slate-50 px-2 py-1">To Region</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-black px-2 py-1">Receipt No {data.batch.reference ?? data.batch.batchRef}</td>
            <td className="border border-black px-2 py-1 text-right">{data.batch.receivedWeightGrams.toLocaleString()}</td>
            <td className="border border-black px-2 py-1 text-right">{formatTzs(royaltyTotal)}</td>
            <td className="border border-black px-2 py-1">
              {permits.length} permit{permits.length === 1 ? '' : 's'} attached
            </td>
            <td className="border border-black px-2 py-1">{agreement.toRegion ?? '—'}</td>
          </tr>
        </tbody>
      </table>

      <SectionHeading>Minerals Valuation Information as per the Refinery's Confirmation After the Assaying Process</SectionHeading>
      <table className="w-full border-collapse border border-black text-[13px]">
        <thead>
          <tr>
            <th className="border border-black bg-slate-50 px-2 py-1">Item</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Price (TZS/g)</th>
            <th className="border border-black bg-slate-50 px-2 py-1">After Melting (g)</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Purity</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Total Value (TZS)</th>
            <th className="border border-black bg-slate-50 px-2 py-1">Fine Weight (g)</th>
          </tr>
        </thead>
        <tbody>
          {data.mineralItems.map((item) => (
            <tr key={item.mineralTypeName}>
              <td className="border border-black px-2 py-1">{item.mineralTypeName}</td>
              <td className="border border-black px-2 py-1 text-right">{formatTzs(item.pricePerGramTzs)}</td>
              <td className="border border-black px-2 py-1 text-right">{item.meltedWeightGrams.toLocaleString()}</td>
              <td className="border border-black px-2 py-1 text-right">{item.purityPercent}%</td>
              <td className="border border-black px-2 py-1 text-right">{formatTzs(item.totalValueTzs)}</td>
              <td className="border border-black px-2 py-1 text-right">{item.fineWeightGrams.toLocaleString()}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="border border-black px-2 py-1 text-right font-bold">
              Total Value to be Paid
            </td>
            <td colSpan={2} className="border border-black px-2 py-1 font-bold">
              TZS {formatTzs(agreement.totalValueTzs)}
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-3 text-[13px]">
        <span className="font-semibold">Total Value payable in Words:</span> {agreement.totalValueWords ?? '—'}
      </p>

      <SectionHeading>Payment Account</SectionHeading>
      <FieldTable
        rows={[
          [
            ['Sellers Bank Name and Account No', `${agreement.bankAccount.bankName} — ${agreement.bankAccount.accountNo}`],
          ],
          [["Sellers Account Holder's Name", agreement.bankAccount.accountHolderName]],
        ]}
      />

      <SectionHeading>Declaration</SectionHeading>
      <p className="text-[13px]">
        I, <span className="font-semibold">{seller.name}</span>, declare that the gold I am selling to the Bank of
        Tanzania is free from any encumbrance and has not been obtained or mined illegally. I affirm that the details
        above are true and accurate to the best of my knowledge.
      </p>
      <SignatureLine label="Signature of Seller" date={agreement.declarationDate} />

      <SectionHeading>Government Witness (Mining Commission)</SectionHeading>
      <FieldTable
        rows={[
          [
            ['Full Name', agreement.governmentWitnessName ?? '—'],
            ['Position', agreement.governmentWitnessPosition ?? '—'],
          ],
        ]}
      />
      <SignatureLine label="Signature Govt. Official" date={agreement.governmentWitnessDate} />

      <SectionHeading>Refinery Acknowledgement</SectionHeading>
      <p className="text-[13px]">
        I, <span className="font-semibold">{data.refinery?.name ?? agreement.refineryName}</span>, declare that the
        gold sold to the Bank of Tanzania is <span className="font-semibold">{agreement.fineWeightGrams > 0 ? data.mineralItems.reduce((s, i) => s + i.meltedWeightGrams, 0).toLocaleString() : '—'}</span>{' '}
        grams after melting, with a <span className="font-semibold">{agreement.purityPercent}%</span> purity level,
        equivalent to <span className="font-semibold">{agreement.fineWeightGrams.toLocaleString()}</span> grams of
        fine gold, and is currently held in our custody for the refining process.
      </p>
      <SignatureLine label="Signature of Refinery Representative" date={agreement.refineryAckDate} />

      <SectionHeading>For Official Use by Bank of Tanzania (Buyer)</SectionHeading>
      <FieldTable
        rows={[
          [
            ['Full Name', agreement.bankOfficialName ?? '—'],
            ['Position', agreement.bankOfficialPosition ?? '—'],
          ],
        ]}
      />
      <SignatureLine label="Signature of the Designated Officer" date={agreement.bankOfficialDate} />

      <div className="mt-6 border-t border-black pt-2 text-[11px] text-ink-muted">
        <p className="font-semibold">Notes:</p>
        <ul className="list-disc pl-5">
          <li>
            The domestic refinery designated by the Bank of Tanzania shall verify weight and purity levels, and the
            Mining Commission shall verify the seller's license details.
          </li>
          <li>
            The agreed gold and silver prices are the prevailing global market prices published by the Tanzania
            Mining Commission on the day of the transaction.
          </li>
        </ul>
      </div>
    </PrintPage>
  )
}
