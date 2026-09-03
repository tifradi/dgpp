import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getAgreementDocuments, type AgreementDocumentsData } from '../../../../lib/api'
import { FieldTable, PrintPage, SectionHeading } from './PrintPage'

function ApprovalSlip({
  title,
  fields,
  refineryName,
  witnessName,
  refineryRepresentativeName,
}: {
  title: string
  fields: [string, string][]
  refineryName: string
  witnessName: string | null
  refineryRepresentativeName: string | null
}) {
  return (
    <div className="mb-6 border-2 border-black p-4">
      <p className="mb-3 text-center text-sm font-bold uppercase">{title}</p>
      <FieldTable rows={fields.map(([label, value]) => [[label, value]])} />
      <div className="mt-4 grid grid-cols-3 gap-4 text-[12px]">
        <div>
          <p className="border-b border-black pb-6">&nbsp;</p>
          <p className="mt-1 text-center text-ink-muted">Owner/Rep.</p>
        </div>
        <div>
          <p className="border-b border-black pb-6">&nbsp;</p>
          <p className="mt-1 text-center text-ink-muted">Rep. from MoM {witnessName ? `(${witnessName})` : ''}</p>
        </div>
        <div>
          <p className="border-b border-black pb-6">&nbsp;</p>
          <p className="mt-1 text-center text-ink-muted">
            for {refineryName} {refineryRepresentativeName ? `(${refineryRepresentativeName})` : ''}
          </p>
        </div>
      </div>
    </div>
  )
}

export function AgreementPrintReceipts() {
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
      <PrintPage title="Receiving & Assay Receipts">
        <p className="text-sm font-medium text-red-600">{error}</p>
      </PrintPage>
    )
  }
  if (!data) {
    return (
      <PrintPage title="Receiving & Assay Receipts">
        <p className="text-sm text-ink-muted">Loading…</p>
      </PrintPage>
    )
  }

  const { agreement, batch, resultDate, seller } = data
  const meltedWeightTotal = data.mineralItems.reduce((sum, i) => sum + i.meltedWeightGrams, 0)
  const refineryName = data.refinery?.name ?? agreement.refineryName

  return (
    <PrintPage title={`Receiving & Assay Receipts — ${agreement.agreementNo}`}>
      <SectionHeading>Receiving &amp; Assay Approval Slips — {batch.batchRef}</SectionHeading>
      {batch.broughtByName && <p className="mb-4 text-[13px]">Brought by: {batch.broughtByName}</p>}

      <ApprovalSlip
        title="Weighing Approval Form"
        fields={[
          ['Received From', seller.name],
          ['Date', batch.receivedAt],
          ['Time', batch.receivedTime ?? '—'],
          ['Received Weight', `${batch.receivedWeightGrams.toLocaleString()} g`],
        ]}
        refineryName={refineryName}
        witnessName={batch.witnessName}
        refineryRepresentativeName={batch.refineryRepresentativeName}
      />

      <ApprovalSlip
        title="Melting Result Approval Form"
        fields={[
          ['Received From', seller.name],
          ['Date', resultDate],
          ['Melted Weight', `${meltedWeightTotal.toLocaleString()} g`],
        ]}
        refineryName={refineryName}
        witnessName={batch.witnessName}
        refineryRepresentativeName={batch.refineryRepresentativeName}
      />

      <ApprovalSlip
        title="Sampling & Coupling Results Approval Form"
        fields={[
          ['Received From', seller.name],
          ['Date', resultDate],
          ['Weight after Sampling & Coupling', `${meltedWeightTotal.toLocaleString()} g`],
          [
            'Established Quality & Purity',
            `${agreement.purityPercent}% = ${agreement.fineWeightGrams.toLocaleString()} g as pure gold`,
          ],
        ]}
        refineryName={refineryName}
        witnessName={batch.witnessName}
        refineryRepresentativeName={batch.refineryRepresentativeName}
      />
    </PrintPage>
  )
}
