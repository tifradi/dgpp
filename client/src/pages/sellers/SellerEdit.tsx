import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { getSeller, updateSeller, type Seller } from '../../lib/api'
import { SellerForm } from './SellerForm'

export function SellerEdit() {
  const { id } = useParams<{ id: string }>()
  const [seller, setSeller] = useState<Seller | null>(null)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    getSeller(id)
      .then(setSeller)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load seller'))
  }, [id])

  if (!seller) {
    return (
      <>
        <PageHeader title="Edit Gold Seller" />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader title={`Edit ${seller.name}`} description="Update this licensed dealer's registered details." />
      <SellerForm
        initialSeller={seller}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        onSubmit={async (input) => {
          if (!id) return
          await updateSeller(id, input)
          navigate(`/sellers/${id}`, { replace: true })
        }}
      />
    </>
  )
}
