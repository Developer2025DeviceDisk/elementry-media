import type { PageParams } from './common';
export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  price: string;
  regularPrice?: string;
  category?: string;
  subcategory?: string;
  status?: 'active' | 'draft' | 'inactive';
  relatedProductIds?: string[];
  availability?: 'on-request' | 'out-of-stock';
  features?: string[];
  specifications?: { label: string; value: string }[];
  useCases?: { title: string; description: string }[];
  faqs?: { question: string; answer: string }[];
  accessories?: string[];
  manufacturerUrl?: string;
  currency: string;
  stock: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  slug?: string;
  images?: string[];
  videos?: import('./content').Video[];
  brand?: string;
  categoryId?: string;
  rating?: number;
  variants?: ProductVariant[];
  flags?: string[];
  tags?: string[];
  shortDescription?: string;
  lowStockThreshold?: number;
  dimensions?: string;
  weight?: string;
  material?: string;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string;
    image?: string;
    canonical?: string;
  };
}
export interface ProductVariant {
  id: string;
  name: string;
  stock: number;
  sku?: string;
  attributes?: { name: string; value: string }[];
}
export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string;
    image?: string;
    canonical?: string;
  };
}
export interface ProductQuery extends PageParams {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'rating';
}
export interface SearchSuggestion {
  label: string;
  slug: string;
}
export interface Review {
  id: string;
  productId: string;
  author: string;
  rating: number;
  comment: string;
}
export type ProductInput = Omit<
  Product,
  'id' | 'createdAt' | 'updatedAt' | 'rating' | 'categoryId' | 'description'
> & {
  description: string;
};
