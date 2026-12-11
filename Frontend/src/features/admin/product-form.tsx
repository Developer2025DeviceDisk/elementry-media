'use client';
import type { Product } from '@/types/product';
import { RecordEditor } from './management';
export function AdminProductForm({ product, onDone }: { product?: Product; onDone: () => void }) {
  return (
    <RecordEditor
      section="products"
      record={product ? { ...product } : undefined}
      onDone={onDone}
    />
  );
}
