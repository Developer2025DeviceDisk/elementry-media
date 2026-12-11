export interface MenuItem {
  label: string;
  href: string;
  children: { label: string; href: string }[];
}
export interface ContentRecord {
  id: string;
  name: string;
  active?: boolean;
  sortOrder?: number;
}
export interface SiteSettings extends ContentRecord {
  logo: string;
  favicon: string;
  email: string;
  phone: string;
  supportPhone: string;
  address: string;
  currency: string;
  maintenance: boolean;
  codEnabled: boolean;
  announcement: string;
  footerText: string;
  carouselAutoplay: boolean;
  carouselInterval: number;
  robotsDisallow: string[];
  shippingMethods: { id: string; name: string; charge: string; active: boolean }[];
  seo?: {
    title?: string;
    description?: string;
    keywords?: string;
    image?: string;
    canonical?: string;
  };
}
export interface Banner extends ContentRecord {
  heading: string;
  description: string;
  desktopImage: string;
  mobileImage: string;
  buttonLabel: string;
  href: string;
}
export interface HomeSection extends ContentRecord {
  slug: string;
  type: 'content' | 'products' | 'brands' | 'videos' | 'faq';
  heading: string;
  description: string;
  content: string;
  image: string;
  productFlag: string;
  productIds: string[];
  videos: { title: string; url: string; thumbnail: string }[];
  faqs: { question: string; answer: string }[];
}
export interface StoreContent {
  homepageConfigured: boolean;
  productCollections: Record<string, import('./product').Product[]>;
  settings: SiteSettings[];
  banners: Banner[];
  sections: HomeSection[];
  menus: (ContentRecord & { items: MenuItem[] })[];
  footer: (ContentRecord & { items: MenuItem[] })[];
  socials: (ContentRecord & { url: string })[];
  brands: (ContentRecord & { slug: string; logo: string; url: string; description: string })[];
  categories: (ContentRecord & { slug: string; description: string })[];
  campaigns: (ContentRecord & {
    description: string;
    image: string;
    href: string;
    startsAt: string;
    endsAt: string;
  })[];
}
