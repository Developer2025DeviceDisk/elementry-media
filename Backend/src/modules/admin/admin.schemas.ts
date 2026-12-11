import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

export const permissions = [
  "dashboard",
  "products",
  "categories",
  "brands",
  "inventory",
  "orders",
  "customers",
  "coupons",
  "campaigns",
  "reviews",
  "banners",
  "sections",
  "pages",
  "menus",
  "footer",
  "socials",
  "settings",
  "reports",
  "notifications",
  "activity",
] as const;
export type Permission = (typeof permissions)[number];
export const defaultPermissions: Record<string, readonly string[]> = {
  ADMIN: permissions,
  PRODUCT_MANAGER: [
    "dashboard",
    "products",
    "categories",
    "brands",
    "inventory",
    "reviews",
  ],
  ORDER_MANAGER: [
    "dashboard",
    "orders",
    "customers",
    "reports",
    "notifications",
  ],
  CONTENT_MANAGER: [
    "dashboard",
    "banners",
    "sections",
    "pages",
    "menus",
    "footer",
    "socials",
    "brands",
  ],
};
const text = (max = 500) => z.string().trim().max(max);
const name = text(200).min(1);
export const slug = text(150).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const money = z
  .string()
  .regex(/^\d{1,10}(?:\.\d{1,2})?$/)
  .refine((v) => Number(v) <= 9999999999.99);
export const image = z
  .string()
  .max(500)
  .regex(/^\/(?![/\\])[^\\\s]*$/);
export const link = z
  .string()
  .max(1000)
  .refine(
    (v) =>
      /^\/(?![/\\])[^\\\s]*$/.test(v) ||
      (/^https:\/\//.test(v) &&
        (() => {
          try {
            const u = new URL(v);
            return !u.username && !u.password;
          } catch {
            return false;
          }
        })()),
    "Use a local path or an HTTPS URL",
  );
const optionalImage = z.union([image, z.literal("")]).default("");
const optionalLink = z.union([link, z.literal("")]).default("");
const seo = z
  .object({
    title: text(200).optional(),
    description: text(500).optional(),
    keywords: text(500).optional(),
    image: optionalImage.optional(),
    canonical: optionalLink.optional(),
  })
  .strict();
const ordered = {
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100000).default(0),
};
export const variantSchema = z
  .object({
    id: z.string().uuid(),
    name,
    sku: text(64).min(1),
    stock: z.number().int().min(0).max(2147483647),
    attributes: z
      .array(z.object({ name, value: name }).strict())
      .max(20)
      .default([]),
  })
  .strict();
export const productSchema = z
  .object({
    name,
    sku: text(64).min(1),
    description: text(20000).default(""),
    shortDescription: text(1000).optional(),
    price: money,
    regularPrice: money.optional(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    stock: z.number().int().min(0).max(2147483647),
    active: z.boolean(),
    brand: text(100).optional(),
    category: slug.optional(),
    slug: slug.optional(),
    availability: z.literal("on-request").optional(),
    images: z.array(image).max(20).optional(),
    features: z.array(name).max(40).optional(),
    specifications: z
      .array(
        z
          .object({ label: text(100).min(1), value: text(2000).min(1) })
          .strict(),
      )
      .max(40)
      .optional(),
    useCases: z
      .array(z.object({ title: name, description: text(2000).min(1) }).strict())
      .max(20)
      .optional(),
    faqs: z
      .array(
        z
          .object({ question: text(300).min(1), answer: text(3000).min(1) })
          .strict(),
      )
      .max(40)
      .optional(),
    accessories: z.array(text(300).min(1)).max(40).optional(),
    manufacturerUrl: z
      .string()
      .url()
      .startsWith("https://")
      .max(500)
      .optional(),
    tags: z.array(name).max(50).optional(),
    flags: z
      .array(z.enum(["featured", "trending", "new-arrival", "best-seller"]))
      .max(4)
      .optional(),
    lowStockThreshold: z.number().int().min(0).max(100000).optional(),
    dimensions: text(200).optional(),
    weight: text(100).optional(),
    material: text(200).optional(),
    seo: seo.optional(),
    variants: z.array(variantSchema).max(100).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.regularPrice && Number(v.regularPrice) < Number(v.price))
      ctx.addIssue({
        code: "custom",
        path: ["regularPrice"],
        message: "Regular price must be at least the sale price",
      });
    if (
      v.variants?.length &&
      (new Set(v.variants.map((x) => x.id)).size !== v.variants.length ||
        new Set(v.variants.map((x) => x.sku)).size !== v.variants.length)
    )
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Variant IDs and SKUs must be unique",
      });
  });
const menuItem = z
  .object({
    label: name,
    href: link,
    children: z
      .array(z.object({ label: name, href: link }).strict())
      .max(20)
      .default([]),
  })
  .strict();
export const resourceSchemas = {
  categories: z
    .object({
      name,
      slug,
      description: text(5000).default(""),
      parentId: z.union([z.string().uuid(), z.literal("")]).default(""),
      image: optionalImage,
      icon: text(100).default(""),
      seo: seo.default({}),
      ...ordered,
    })
    .strict(),
  brands: z
    .object({
      name,
      slug,
      description: text(5000).default(""),
      logo: optionalImage,
      url: optionalLink,
      seo: seo.default({}),
      ...ordered,
    })
    .strict(),
  banners: z
    .object({
      name,
      heading: name,
      description: text(5000).default(""),
      desktopImage: image,
      mobileImage: optionalImage,
      buttonLabel: text(100).default(""),
      href: optionalLink,
      ...ordered,
    })
    .strict(),
  sections: z
    .object({
      name,
      slug,
      type: z.enum(["content", "products", "videos", "brands", "faq"]),
      heading: text(200).default(""),
      description: text(5000).default(""),
      content: text(50000).default(""),
      image: optionalImage,
      productFlag: z
        .enum(["", "featured", "trending", "new-arrival", "best-seller"])
        .default(""),
      productIds: z.array(z.string().uuid()).max(100).default([]),
      videos: z
        .array(
          z
            .object({
              title: name,
              url: z.string().url().startsWith("https://").max(1000),
              thumbnail: optionalImage,
            })
            .strict(),
        )
        .max(30)
        .default([]),
      faqs: z
        .array(z.object({ question: name, answer: text(5000).min(1) }).strict())
        .max(100)
        .default([]),
      ...ordered,
    })
    .strict(),
  pages: z
    .object({
      name,
      slug,
      content: text(100000).default(""),
      seo: seo.default({}),
      ...ordered,
    })
    .strict(),
  menus: z
    .object({ name, items: z.array(menuItem).max(30).default([]), ...ordered })
    .strict(),
  footer: z
    .object({ name, items: z.array(menuItem).max(30).default([]), ...ordered })
    .strict(),
  socials: z.object({ name, url: link, ...ordered }).strict(),
  coupons: z
    .object({
      code: text(40).regex(/^[A-Z0-9_-]+$/),
      type: z.enum(["fixed", "percentage"]),
      value: money,
      minOrder: money.default("0"),
      expiresAt: z.union([z.string().datetime(), z.literal("")]).default(""),
      usageLimit: z.number().int().min(1).max(10000000).default(100),
      productIds: z.array(z.string().uuid()).max(500).default([]),
      categories: z.array(slug).max(100).default([]),
      active: z.boolean().default(true),
    })
    .strict()
    .refine(
      (v) => v.type !== "percentage" || Number(v.value) <= 100,
      "Percentage cannot exceed 100",
    ),
  campaigns: z
    .object({
      name,
      description: text(5000).default(""),
      image: optionalImage,
      href: optionalLink,
      startsAt: z.union([z.string().datetime(), z.literal("")]).default(""),
      endsAt: z.union([z.string().datetime(), z.literal("")]).default(""),
      ...ordered,
    })
    .strict(),
  settings: z
    .object({
      name,
      logo: optionalImage,
      favicon: optionalImage,
      email: z.union([z.string().email(), z.literal("")]).default(""),
      phone: text(40).default(""),
      supportPhone: text(40).default(""),
      address: text(2000).default(""),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .default("INR"),
      taxPercent: z.number().min(0).max(100).default(0),
      shippingCharge: money.default("0"),
      freeShippingThreshold: money.default("0"),
      shippingCountries: z
        .array(z.string().regex(/^[A-Z]{2}$/))
        .max(250)
        .default(["IN"]),
      shippingMethods: z
        .array(
          z
            .object({ id: slug, name, charge: money, active: z.boolean() })
            .strict(),
        )
        .max(20)
        .default([
          {
            id: "standard",
            name: "Standard shipping",
            charge: "0",
            active: true,
          },
        ]),
      codEnabled: z.boolean().default(true),
      maintenance: z.boolean().default(false),
      announcement: text(2000).default(""),
      carouselAutoplay: z.boolean().default(true),
      carouselInterval: z.number().int().min(2000).max(60000).default(5000),
      footerText: text(2000).default(""),
      robotsDisallow: z
        .array(z.string().startsWith("/").max(200))
        .max(100)
        .default([]),
      seo: seo.default({}),
    })
    .strict(),
  roles: z
    .object({
      name: z.enum([
        "ADMIN",
        "PRODUCT_MANAGER",
        "ORDER_MANAGER",
        "CONTENT_MANAGER",
      ]),
      permissions: z.array(z.enum(permissions)).max(permissions.length),
    })
    .strict(),
};
export type Resource = keyof typeof resourceSchemas;
export const listQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: text(100).optional(),
    status: text(40).optional(),
    paymentStatus: z.enum(["PENDING", "PAID"]).optional(),
    from: z.string().date().optional(),
    to: z.string().date().optional(),
    sort: z
      .enum(["newest", "oldest", "name", "price-asc", "price-desc", "stock"])
      .default("newest"),
    period: z.enum(["daily", "weekly", "monthly", "yearly"]).default("monthly"),
  })
  .strict();
export function parse<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new BadRequestException({
      message: "Please check the information you entered.",
      validationIssues: result.error.issues.map((i) => ({
        field: i.path.join(".") || "input",
        message: i.message,
      })),
    });
  return result.data;
}
export function resource(value: string): Resource {
  if (!Object.hasOwn(resourceSchemas, value))
    throw new BadRequestException("Unknown management section");
  return value as Resource;
}
