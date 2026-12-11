import { Decimal128 } from 'mongodb';

// UUIDs remain stable so existing API URLs and exported records keep their IDs.
export enum Role { CUSTOMER = 'CUSTOMER', SUPER_ADMIN = 'SUPER_ADMIN', ADMIN = 'ADMIN', PRODUCT_MANAGER = 'PRODUCT_MANAGER', ORDER_MANAGER = 'ORDER_MANAGER', CONTENT_MANAGER = 'CONTENT_MANAGER' }
export enum OrderStatus { PENDING = 'PENDING', PAID = 'PAID', FULFILLED = 'FULFILLED', CANCELLED = 'CANCELLED' }
export interface UserDocument {
  _id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  disabledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  sessionVersion?: number;
}
export interface ProductDocument {
  _id: string;
  sku: string;
  name: string;
  brand?: string;
  description: string | null;
  price: Decimal128;
  regularPrice?: Decimal128;
  category?: string;
  subcategory?: string;
  status?: 'active' | 'draft' | 'inactive';
  relatedProductIds?: string[];
  availability?: 'on-request' | 'out-of-stock';
  images?: string[];
  videos?: { title: string; url: string; thumbnail: string; source: string }[];
  features?: string[];
  specifications?: { label: string; value: string }[];
  useCases?: { title: string; description: string }[];
  faqs?: { question: string; answer: string }[];
  accessories?: string[];
  manufacturerUrl?: string;
  slug?: string;
  shortDescription?: string;
  tags?: string[];
  flags?: string[];
  lowStockThreshold?: number;
  dimensions?: string;
  weight?: string;
  material?: string;
  seo?: { title?: string; description?: string; keywords?: string; image?: string; canonical?: string };
  variants?: { id: string; name: string; sku: string; stock: number; attributes: { name: string; value: string }[] }[];
  currency: string;
  stock: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface OrderDocument {
  _id: string;
  userId: string;
  status: OrderStatus;
  total: Decimal128;
  currency: string;
  idempotencyKey: string;
  requestHash?: string;
  address?: { name: string; phone: string; line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
  shippingMethod?: string;
  paymentMethod?: 'COD';
  fulfillmentStatus?: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  inventoryReserved?: boolean;
  couponId?: string;
  totals?: { subtotal: string; discount: string; shipping: string; tax: string };
  createdAt: Date;
  updatedAt: Date;
}
export interface OrderItemDocument {
  _id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: Decimal128;
  sku: string;
  name: string;
  variantId?: string;
  variantName?: string;
}
