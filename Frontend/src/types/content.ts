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
  brandText: string;
  whatsappNumber: string;
  authTitle: string;
  authDescription: string;
  authFooter: string;
  blogEyebrow: string;
  copyrightText: string;
  announcementLabel: string;
  catalogTitle: string;
  catalogEyebrow: string;
  catalogDescription: string;
  blogTitle: string;
  blogDescription: string;
  videoHeading: string;
  videoDescription: string;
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
  eyebrow: string;
  imageAlt: string;
  imageCaption: string;
  imageOverline: string;
  imageFooter: string;
  icon: 'radio' | 'monitor' | 'video';
  secondaryLabel: string;
  secondaryHref: string;
  heading: string;
  description: string;
  desktopImage: string;
  mobileImage: string;
  buttonLabel: string;
  href: string;
}
export interface HomeSection extends ContentRecord {
  sourcePageId?: string;
  slug: string;
  type:
    | 'content'
    | 'products'
    | 'brands'
    | 'videos'
    | 'faq'
    | 'stats'
    | 'cards'
    | 'testimonials'
    | 'blog'
    | 'categories'
    | 'contact';
  eyebrow: string;
  layout: 'standard' | 'split' | 'centered';
  background: 'plain' | 'surface' | 'navy';
  columns: number;
  badge: string;
  visualTitle: string;
  visualDescription: string;
  disclosure: string;
  items: {
    title: string;
    description: string;
    subtitle: string;
    image: string;
    href: string;
    value: string;
    suffix: string;
    rating: number;
    active: boolean;
    sortOrder: number;
  }[];
  links: { label: string; href: string }[];
  heading: string;
  description: string;
  content: string;
  image: string;
  productFlag: string;
  productIds: string[];
  videos: Video[];
  videoSource?: 'library' | 'inline';
  faqs: { question: string; answer: string }[];
}
export interface Video {
  title: string;
  url: string;
  thumbnail: string;
  source?: string;
}
export interface VideoRecord extends ContentRecord {
  url: string;
  thumbnail: string;
  source: string;
  productSkus: string[];
  homepage: boolean;
}
export interface BlogPost extends ContentRecord {
  slug: string;
  excerpt: string;
  image: string;
  category: string;
  readTime: string;
  content: string;
  seo?: SiteSettings['seo'];
}
export interface StoreContent {
  revision?: string;
  videos: VideoRecord[];
  blogs: BlogPost[];
  homepageConfigured: boolean;
  productCollections: Record<string, import('./product').Product[]>;
  settings: SiteSettings[];
  banners: Banner[];
  sections: HomeSection[];
  menus: (ContentRecord & { items: MenuItem[] })[];
  footer: (ContentRecord & { items: MenuItem[] })[];
  socials: (ContentRecord & { url: string })[];
  brands: (ContentRecord & {
    slug: string;
    logo: string;
    url: string;
    description: string;
    seo?: SiteSettings['seo'];
  })[];
  categories: (ContentRecord & { slug: string; description: string; image?: string })[];
  campaigns: (ContentRecord & {
    description: string;
    image: string;
    href: string;
    startsAt: string;
    endsAt: string;
  })[];
}
