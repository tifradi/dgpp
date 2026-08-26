import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { createSeller } from '../../lib/api'
import { SellerForm } from './SellerForm'

export function SellerNew() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader
        title="New Gold Seller"
        description="Register a licensed dealer's details, as captured on the Gold Purchase Agreement."
      />
      <SellerForm
        submitLabel="Register seller"
        submittingLabel="Saving…"
        onSubmit={async (input) => {
          const seller = await createSeller(input)
          navigate(`/sellers/${seller.id}`, { replace: true })
        }}
      />
    </>
  )
}
