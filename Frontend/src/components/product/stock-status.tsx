export function StockStatus({
  stock,
  availability,
}: {
  stock: number;
  availability?: 'on-request' | 'out-of-stock';
}) {
  return (
    <p
      className={`text-sm ${stock > 0 && !availability ? 'text-primary' : 'text-muted-foreground'}`}
    >
      {availability === 'on-request'
        ? 'Availability: confirm with us'
        : availability !== 'out-of-stock' && stock > 0
          ? 'In stock'
          : 'Out of stock'}
    </p>
  );
}
