import { AdminOrderDetails } from '@/features/admin/orders';
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminOrderDetails id={id} />;
}
