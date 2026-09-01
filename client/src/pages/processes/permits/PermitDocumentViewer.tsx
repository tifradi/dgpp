import { useEffect, useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { fetchPermitDocumentBlob, type PermitDocument } from '../../../lib/api'

export function PermitDocumentViewer({
  permitId,
  document,
  onClose,
}: {
  permitId: string
  document: PermitDocument | null
  onClose: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!document) {
      setUrl(null)
      return
    }
    setError(null)
    setUrl(null)
    let objectUrl: string | null = null
    let cancelled = false
    fetchPermitDocumentBlob(permitId, document.id)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load document')
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [permitId, document])

  const isImage = document?.mimeType?.startsWith('image/') ?? false
  const isPdf = document?.mimeType === 'application/pdf'

  return (
    <Modal open={document !== null} onClose={onClose} title={document?.fileName ?? 'Document'}>
      {document?.description && <p className="mb-4 text-sm text-ink-muted">{document.description}</p>}
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      {!error && !url && <p className="text-sm text-ink-muted">Loading…</p>}
      {url && isImage && (
        <img src={url} alt={document?.fileName ?? 'Document'} className="mx-auto max-h-[70vh] rounded-md" />
      )}
      {url && isPdf && <iframe src={url} title={document?.fileName ?? 'Document'} className="h-[70vh] w-full rounded-md" />}
      {url && !isImage && !isPdf && document && (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border py-10 text-sm text-ink-muted">
          <p>This file type can&apos;t be previewed here.</p>
          <a href={url} download={document.fileName} className="font-semibold text-navy-700 hover:text-gold-600">
            Download {document.fileName}
          </a>
        </div>
      )}
    </Modal>
  )
}
