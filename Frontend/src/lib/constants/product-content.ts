import type { Product } from '@/types/product';
// The API is authoritative, including explicitly empty images and content fields.
export function withProductContent(product: Product): Product {
  return product;
}
