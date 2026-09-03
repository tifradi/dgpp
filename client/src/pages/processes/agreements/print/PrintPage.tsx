import { Fragment, type ReactNode } from 'react'
import { BotEmblem } from '../../../../components/ui/BotEmblem'

/** Shared chrome for the print-ready GPA document pages: a non-printing toolbar and A4 print rules. */
export function PrintPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @media print {
          .print-hide { display: none !important; }
          @page { size: A4; margin: 14mm 12mm; }
        }
      `}</style>
      <div className="print-hide sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface-alt px-6 py-3">
        <p className="text-sm font-semibold text-navy-900">{title}</p>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-sm bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700"
        >
          Print / Save as PDF
        </button>
      </div>
      <div className="mx-auto max-w-[210mm] px-10 py-8 text-[13px] leading-snug print:px-0 print:py-0">{children}</div>
    </div>
  )
}

export function Letterhead({ institution, subInstitution }: { institution: string; subInstitution?: string }) {
  return (
    <div className="mb-6 flex items-center justify-center gap-4 border-b-2 border-black pb-4 text-center">
      <BotEmblem className="h-14 w-14 shrink-0 text-black" />
      <div>
        <p className="text-base font-bold uppercase tracking-wide">{institution}</p>
        {subInstitution && <p className="text-sm font-semibold uppercase">{subInstitution}</p>}
      </div>
    </div>
  )
}

export function DocTitle({ children }: { children: ReactNode }) {
  return <p className="mb-1 text-center text-sm font-bold uppercase">{children}</p>
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 mt-5 text-sm font-bold uppercase">{children}</h2>
}

/** A bordered label/value grid, the form-field style used throughout the sample documents. */
export function FieldTable({ rows }: { rows: [string, ReactNode][][] }) {
  return (
    <table className="w-full border-collapse border border-black text-[13px]">
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map(([label, value], j) => (
              <Fragment key={j}>
                <td className="border border-black bg-slate-50 px-2 py-1 font-semibold">{label}</td>
                <td className="border border-black px-2 py-1">{value}</td>
              </Fragment>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function SignatureLine({ label, date }: { label: string; date: ReactNode }) {
  return (
    <div className="mt-3 flex items-end justify-between gap-6 text-[13px]">
      <p>
        {label}: <span className="inline-block min-w-[160px] border-b border-black">&nbsp;</span>
      </p>
      <p>
        Date: <span className="font-medium">{date ?? '—'}</span>
      </p>
    </div>
  )
}
