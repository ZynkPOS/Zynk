import { CustomerDetailsPage } from '@/components/customer-details-page'

export default function CustomerDetails({ params }: { params: { id: string } }) {
  return <CustomerDetailsPage customerId={params.id} />
}
