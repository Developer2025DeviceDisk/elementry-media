export interface Field {
  key: string;
  label: string;
  type?:
    | 'text'
    | 'number'
    | 'checkbox'
    | 'textarea'
    | 'richtext'
    | 'image'
    | 'video'
    | 'select'
    | 'array'
    | 'lines'
    | 'object'
    | 'products'
    | 'choices'
    | 'password';
  // Array selectors are also used for merchandising flags and related products.
  fields?: Field[];
  options?: string[];
  optionLabels?: Record<string, string>;
  initial?: unknown;
  required?: boolean;
}
const text = (
  key: string,
  label: string,
  type: Field['type'] = 'text',
  initial: unknown = '',
): Field => ({ key, label, type, initial });
const active = text('active', 'Visible / enabled', 'checkbox', true);
const order = text('sortOrder', 'Display order', 'number', 0);
const seo: Field = {
  key: 'seo',
  label: 'Search engine and sharing metadata',
  type: 'object',
  fields: [
    text('title', 'SEO title'),
    text('description', 'Meta description', 'textarea'),
    text('keywords', 'Keywords'),
    text('image', 'Open Graph image', 'image'),
    text('canonical', 'Canonical URL'),
  ],
};
const links: Field = {
  key: 'items',
  label: 'Links',
  type: 'array',
  fields: [
    text('label', 'Label'),
    text('href', 'Destination'),
    {
      key: 'children',
      label: 'Dropdown links',
      type: 'array',
      fields: [text('label', 'Label'), text('href', 'Destination')],
    },
  ],
};
const variants: Field = {
  key: 'variants',
  label: 'Variations',
  type: 'array',
  fields: [
    text('id', 'Variation ID'),
    text('name', 'Variation name'),
    text('sku', 'Variation SKU'),
    text('stock', 'Stock', 'number', 0),
    {
      key: 'attributes',
      label: 'Attributes',
      type: 'array',
      fields: [text('name', 'Attribute (size, colour, etc.)'), text('value', 'Value')],
    },
  ],
};
const videoFields: Field[] = [
  text('title', 'Video title'),
  text('url', 'Video URL or upload', 'video'),
  text('thumbnail', 'Thumbnail', 'image'),
  text('source', 'Source HTTPS URL'),
];
export const managementFields: Record<string, Field[]> = {
  products: [
    text('name', 'Product name'),
    text('sku', 'SKU'),
    text('slug', 'URL slug'),
    text('brand', 'Brand name'),
    text('category', 'Category slug'),
    text('subcategory', 'Subcategory'),
    text('shortDescription', 'Short description', 'textarea'),
    text('description', 'Detailed description', 'richtext'),
    text('price', 'Selling price'),
    text('regularPrice', 'Regular price'),
    text('currency', 'Currency', 'text', 'INR'),
    text('stock', 'Stock quantity', 'number', 0),
    text('lowStockThreshold', 'Low stock alert threshold', 'number', 5),
    {
      key: 'status',
      label: 'Product status',
      type: 'select',
      options: ['active', 'draft', 'inactive'],
      optionLabels: {
        active: 'Active — published',
        draft: 'Draft — unpublished',
        inactive: 'Inactive — unpublished',
      },
    },
    text('images', 'Images (first image is the main image)', 'lines', []),
    { key: 'videos', label: 'Product videos', type: 'array', fields: videoFields },
    {
      key: 'availability',
      label: 'Availability',
      type: 'select',
      options: ['', 'on-request', 'out-of-stock'],
      optionLabels: {
        '': 'Automatic — based on stock',
        'on-request': 'Confirm availability — enquiries only',
        'out-of-stock': 'Unavailable — block purchases',
      },
    },
    text('features', 'Features (one per line)', 'lines', []),
    {
      key: 'useCases',
      label: 'Use cases',
      type: 'array',
      fields: [text('title', 'Title'), text('description', 'Description', 'textarea')],
    },
    {
      key: 'faqs',
      label: 'Product FAQs',
      type: 'array',
      fields: [text('question', 'Question'), text('answer', 'Answer', 'textarea')],
    },
    text('accessories', 'Included accessories (one per line)', 'lines', []),
    {
      key: 'specifications',
      label: 'Technical specifications',
      type: 'array',
      fields: [text('label', 'Specification'), text('value', 'Value')],
    },
    text('dimensions', 'Dimensions'),
    text('weight', 'Weight'),
    text('material', 'Material'),
    variants,
    text('tags', 'Tags (one per line)', 'lines', []),
    { key: 'relatedProductIds', label: 'Related products', type: 'products', initial: [] },
    {
      key: 'flags',
      label: 'Homepage labels',
      type: 'choices',
      options: ['featured', 'trending', 'best-seller', 'new-arrival'],
      optionLabels: {
        featured: 'Featured',
        trending: 'Trending',
        'best-seller': 'Best Seller',
        'new-arrival': 'New Arrival',
      },
      initial: [],
    },
    text('manufacturerUrl', 'Manufacturer HTTPS URL'),
    seo,
  ],
  categories: [
    text('name', 'Category name'),
    text('slug', 'URL slug'),
    text('parentId', 'Parent category ID (optional)'),
    text('description', 'Description', 'textarea'),
    text('image', 'Category image', 'image'),
    text('icon', 'Icon label'),
    order,
    active,
    seo,
  ],
  brands: [
    text('name', 'Brand name'),
    text('slug', 'URL slug'),
    text('description', 'Description', 'textarea'),
    text('logo', 'Brand logo', 'image'),
    text('url', 'Official HTTPS website'),
    order,
    active,
    seo,
  ],
  banners: [
    text('name', 'Internal name'),
    text('eyebrow', 'Eyebrow'),
    text('heading', 'Heading'),
    text('description', 'Description', 'textarea'),
    text('desktopImage', 'Desktop image', 'image'),
    text('mobileImage', 'Mobile image', 'image'),
    text('imageAlt', 'Image alternative text'),
    text('imageCaption', 'Image caption'),
    text('imageOverline', 'Image overline'),
    text('imageFooter', 'Image footer'),
    { key: 'icon', label: 'Visual icon', type: 'select', options: ['radio', 'monitor', 'video'] },
    text('buttonLabel', 'Button text'),
    text('href', 'Button destination'),
    text('secondaryLabel', 'Secondary button text'),
    text('secondaryHref', 'Secondary button destination'),
    order,
    active,
  ],
  sections: [
    text('name', 'Internal name'),
    text('slug', 'Section anchor'),
    text('sourcePageId', 'Page content source'),
    {
      key: 'type',
      label: 'Section type',
      type: 'select',
      options: [
        'content',
        'products',
        'videos',
        'brands',
        'faq',
        'stats',
        'cards',
        'testimonials',
        'blog',
        'categories',
        'contact',
      ],
    },
    text('heading', 'Heading'),
    text('eyebrow', 'Eyebrow'),
    { key: 'layout', label: 'Layout', type: 'select', options: ['standard', 'split', 'centered'] },
    {
      key: 'background',
      label: 'Background',
      type: 'select',
      options: ['plain', 'surface', 'navy'],
    },
    text('columns', 'Columns (1 to 6)', 'number', 3),
    text('badge', 'Badge'),
    text('visualTitle', 'Visual panel heading'),
    text('visualDescription', 'Visual panel description', 'textarea'),
    text('disclosure', 'Disclosure', 'textarea'),
    {
      key: 'links',
      label: 'Section buttons',
      type: 'array',
      fields: [text('label', 'Button text'), text('href', 'Destination')],
    },
    {
      key: 'items',
      label: 'Section cards / statistics / testimonials',
      type: 'array',
      fields: [
        text('title', 'Title'),
        text('description', 'Description', 'textarea'),
        text('subtitle', 'Subtitle'),
        text('image', 'Image', 'image'),
        text('href', 'Destination'),
        text('value', 'Statistic value'),
        text('suffix', 'Statistic suffix'),
        text('rating', 'Rating (0 to 5)', 'number', 0),
        order,
        active,
      ],
    },
    text('description', 'Description', 'textarea'),
    text('content', 'Content', 'richtext'),
    text('image', 'Image', 'image'),
    {
      key: 'productFlag',
      label: 'Product selection',
      type: 'select',
      options: ['', 'featured', 'trending', 'new-arrival', 'best-seller'],
    },
    text('productIds', 'Selected product IDs (one per line, optional)', 'lines', []),
    {
      key: 'videoSource',
      label: 'Video collection source',
      type: 'select',
      options: ['library', 'inline'],
      optionLabels: {
        library: 'Homepage videos from the video library',
        inline: 'Only the videos listed in this section',
      },
    },
    {
      key: 'videos',
      label: 'Videos',
      type: 'array',
      fields: videoFields,
    },
    {
      key: 'faqs',
      label: 'Frequently asked questions',
      type: 'array',
      fields: [text('question', 'Question'), text('answer', 'Answer', 'textarea')],
    },
    order,
    active,
  ],
  pages: [
    text('name', 'Page title'),
    text('slug', 'URL slug'),
    text('content', 'Page content', 'richtext'),
    { key: 'template', label: 'Page template', type: 'select', options: ['standard', 'contact'] },
    order,
    active,
    seo,
  ],
  blogs: [
    text('name', 'Article title'),
    text('slug', 'URL slug'),
    text('excerpt', 'Excerpt', 'textarea'),
    text('image', 'Cover image', 'image'),
    text('category', 'Category label'),
    text('readTime', 'Reading time'),
    text('content', 'Article content', 'richtext'),
    order,
    active,
    seo,
  ],
  videos: [
    text('name', 'Video title'),
    text('url', 'Video URL or upload', 'video'),
    text('thumbnail', 'Thumbnail', 'image'),
    text('source', 'Source HTTPS URL'),
    text('productSkus', 'Associated product SKUs (one per line)', 'lines', []),
    text('homepage', 'Show in homepage video collection', 'checkbox', false),
    order,
    active,
  ],
  menus: [text('name', 'Menu name'), links, order, active],
  footer: [text('name', 'Column heading'), links, order, active],
  socials: [text('name', 'Platform / accessible label'), text('url', 'HTTPS URL'), order, active],
  coupons: [
    text('code', 'Coupon code'),
    { key: 'type', label: 'Discount type', type: 'select', options: ['fixed', 'percentage'] },
    text('value', 'Discount value'),
    text('minOrder', 'Minimum order', 'text', '0'),
    text('expiresAt', 'Expiry (ISO date/time, optional)'),
    text('usageLimit', 'Usage limit', 'number', 100),
    text('productIds', 'Restrict to product IDs (one per line)', 'lines', []),
    text('categories', 'Restrict to category slugs (one per line)', 'lines', []),
    active,
  ],
  campaigns: [
    text('name', 'Campaign name'),
    text('description', 'Description', 'textarea'),
    text('image', 'Campaign image', 'image'),
    text('href', 'Destination'),
    text('startsAt', 'Start (ISO date/time, optional)'),
    text('endsAt', 'End (ISO date/time, optional)'),
    order,
    active,
  ],
  settings: [
    text('name', 'Website name'),
    text('brandText', 'Brand text when no logo is selected'),
    text('whatsappNumber', 'WhatsApp number (country code and digits only)'),
    text('authTitle', 'Customer sign-in panel heading'),
    text('authDescription', 'Customer sign-in panel description', 'textarea'),
    text('authFooter', 'Customer sign-in panel footer'),
    text('blogEyebrow', 'Blog eyebrow'),
    text('copyrightText', 'Copyright text'),
    text('announcementLabel', 'Announcement label'),
    text('catalogTitle', 'Catalog heading'),
    text('catalogEyebrow', 'Catalog eyebrow'),
    text('catalogDescription', 'Catalog description', 'textarea'),
    text('blogTitle', 'Blog heading'),
    text('blogDescription', 'Blog description', 'textarea'),
    text('videoHeading', 'Product video heading'),
    text('videoDescription', 'Product video description', 'textarea'),
    text('logo', 'Logo', 'image'),
    text('favicon', 'Favicon (PNG/WebP)', 'image'),
    text('email', 'Contact email'),
    text('phone', 'Sales phone'),
    text('supportPhone', 'Support phone'),
    text('address', 'Business address', 'textarea'),
    text('currency', 'Currency', 'text', 'INR'),
    text('taxPercent', 'Tax percentage', 'number', 0),
    text('shippingCharge', 'Default shipping charge', 'text', '0'),
    text('freeShippingThreshold', 'Free shipping threshold (0 disables)', 'text', '0'),
    text('shippingCountries', 'Delivery countries, ISO codes (one per line)', 'lines', ['IN']),
    {
      key: 'shippingMethods',
      label: 'Shipping methods',
      type: 'array',
      fields: [
        text('id', 'Method ID'),
        text('name', 'Name'),
        text('charge', 'Shipping charge', 'text', '0'),
        active,
      ],
      initial: [{ id: 'standard', name: 'Standard shipping', charge: '0', active: true }],
    },
    text('codEnabled', 'Cash on delivery enabled', 'checkbox', true),
    text('maintenance', 'Maintenance mode', 'checkbox', false),
    text('announcement', 'Marquee announcement', 'textarea'),
    text('carouselAutoplay', 'Banner autoplay', 'checkbox', true),
    text('carouselInterval', 'Banner interval (milliseconds)', 'number', 5000),
    text('footerText', 'Footer description / copyright', 'textarea'),
    text('robotsDisallow', 'Additional robots.txt disallowed paths (one per line)', 'lines', []),
    seo,
  ],
  roles: [
    {
      key: 'name',
      label: 'Role',
      type: 'select',
      options: ['ADMIN', 'PRODUCT_MANAGER', 'ORDER_MANAGER', 'CONTENT_MANAGER'],
    },
    text('permissions', 'Allowed sections (one per line)', 'lines', []),
  ],
};
export const managementTitles: Record<string, string> = {
  products: 'Products',
  categories: 'Categories',
  brands: 'Brands',
  banners: 'Homepage banners',
  sections: 'Homepage sections',
  pages: 'Website pages',
  blogs: 'Blog articles',
  videos: 'Video library',
  menus: 'Navigation menus',
  footer: 'Footer columns',
  socials: 'Social links',
  coupons: 'Coupons',
  campaigns: 'Promotional campaigns',
  settings: 'Website settings',
  roles: 'Role permissions',
};
export function defaultFields(fields: Field[]): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((f) => [
      f.key,
      f.initial ??
        (f.type === 'array' || f.type === 'lines' || f.type === 'products' || f.type === 'choices'
          ? []
          : f.type === 'object'
            ? defaultFields(f.fields ?? [])
            : f.type === 'checkbox'
              ? false
              : f.type === 'number'
                ? 0
                : (f.options?.[0] ?? '')),
    ]),
  );
}
