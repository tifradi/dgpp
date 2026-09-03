import { Fragment, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getAgreementDocuments, type AgreementDocumentsData, type TransportationPermit } from '../../../../lib/api'
import { FieldTable, Letterhead, PrintPage, SignatureLine } from './PrintPage'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

function PermitPage({ permit, isLast }: { permit: TransportationPermit; isLast: boolean }) {
  return (
    <div className={isLast ? '' : 'break-after-page'}>
      <Letterhead institution="The United Republic of Tanzania" subInstitution="Ministry of Minerals — Mining Commission" />
      <p className="mb-4 text-center text-sm font-bold uppercase">
        Minerals Transportation Permit No. {permit.permitNo}
      </p>

      <FieldTable
        rows={[
          [['Permission is hereby granted to', permit.sellerName]],
          [
            ['License No', permit.holderLicenseNo ?? '—'],
            ['Full Address', permit.holderAddress ?? '—'],
          ],
          [
            ['To Transport', `${permit.packageCount ?? 1} package(s) of ${permit.mineralTypeName}`],
            ['Weights', `Net: ${permit.netWeightKg} Kg | Gross: ${permit.grossWeightKg ?? '—'} Kg`],
          ],
          [
            [
              'Processing Weight',
              `Before: ${permit.processingWeightBeforeKg ?? permit.netWeightKg} Kg | After: ${
                permit.processingWeightAfterKg ?? permit.netWeightKg
              } Kg`,
            ],
            ['Produced At', permit.producedAtCode ?? '—'],
          ],
          [
            ['District/Region', `${permit.districtName ?? '—'} / ${permit.regionName ?? '—'}`],
            ['Purchased At', permit.mineralMarketName ?? '—'],
          ],
          [
            [
              'Purchase Period',
              permit.purchasePeriodFrom ? `From ${permit.purchasePeriodFrom} to ${permit.purchasePeriodTo ?? '—'}` : '—',
            ],
            ['Total Value (TZS)', formatTzs(permit.totalValueTzs)],
          ],
          [
            ['Royalty Paid (TZS)', formatTzs(permit.royaltyPaidTzs)],
            ['CIF Paid (TZS)', permit.cifPaidTzs === null ? '—' : formatTzs(permit.cifPaidTzs)],
          ],
          [
            ['Receipt No', permit.receiptNo ?? '—'],
            ['MC Seals No', permit.mcSealsNo ?? '—'],
          ],
        ]}
      />

      <FieldTable
        rows={[
          [
            ['Transport From', permit.mineralMarketName ?? '—'],
            ['Transport To', permit.destinationName ?? '—'],
          ],
          [
            ['Route', permit.route ?? '—'],
            ['Validity', permit.validityDays ? `${permit.validityDays} days` : '—'],
          ],
          [['Issued', permit.issuedDate ? `at ${permit.mineralMarketName ?? '—'} on ${permit.issuedDate}` : '—']],
        ]}
      />

      <div className="mt-4 flex items-end justify-between text-[13px]">
        <p>Authorized officer's name: {permit.authorizedOfficerName ?? '—'}</p>
      </div>
      <SignatureLine label="Authorized officer's signature" date={null} />
      <div className="mt-4 inline-block border border-dashed border-black px-8 py-4 text-center text-[11px] text-ink-muted">
        Official Stamp
      </div>
    </div>
  )
}

export function AgreementPrintPermits() {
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
      <PrintPage title="Transportation Permits">
        <p className="text-sm font-medium text-red-600">{error}</p>
      </PrintPage>
    )
  }
  if (!data) {
    return (
      <PrintPage title="Transportation Permits">
        <p className="text-sm text-ink-muted">Loading…</p>
      </PrintPage>
    )
  }

  return (
    <PrintPage title={`Transportation Permits — ${data.agreement.agreementNo} (${data.permits.length})`}>
      {data.permits.map((permit, i) => (
        <Fragment key={permit.id}>
          <PermitPage permit={permit} isLast={i === data.permits.length - 1} />
        </Fragment>
      ))}
    </PrintPage>
  )
}
