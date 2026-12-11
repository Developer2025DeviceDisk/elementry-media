import { AdminOrderDetails } from '@/features/admin/orders';
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminOrderDetails id={id} invoice />;
}
