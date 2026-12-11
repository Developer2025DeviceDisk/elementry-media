import { Controller, Get, NotFoundException, Param } from "@nestjs/common";
import { Public } from "../../common/security/access";
import { AdminService, recordView } from "./admin.service";
import { serializeProduct } from "../products/products.service";

@Public()
@Controller("content")
export class ContentController {
  constructor(private readonly admin: AdminService) {}
  @Get()
  async content() {
    const records = await this.admin.records
      .find({
        kind: {
          $in: [
            "settings",
            "banners",
            "sections",
            "menus",
            "footer",
            "socials",
            "brands",
            "categories",
            "campaigns",
          ],
        },
        "data.active": { $ne: false },
      })
      .sort({ "data.sortOrder": 1, _id: 1 })
      .toArray();
    const productCollections = Object.fromEntries(
      await Promise.all(
        records
          .filter((r) => r.kind === "sections" && r.data.type === "products")
          .map(async (r) => {
            const ids = r.data.productIds as string[];
            const flag = r.data.productFlag as string;
            const products = await this.admin.mongo.products
              .find({
                active: true,
                ...(ids.length
                  ? { _id: { $in: ids } }
                  : flag
                    ? { flags: flag }
                    : {}),
              })
              .sort({ createdAt: -1, _id: -1 })
              .limit(12)
              .toArray();
            return [r._id, products.map(serializeProduct)];
          }),
      ),
    );
    const now = Date.now();
    const homepageConfigured = Boolean(
      await this.admin.records.findOne({ _id: "homepage-state" }),
    );
    return {
      ...Object.fromEntries(
        [
          "settings",
          "banners",
          "sections",
          "menus",
          "footer",
          "socials",
          "brands",
          "categories",
          "campaigns",
        ].map((kind) => [
          kind,
          records
            .filter(
              (r) =>
                r.kind === kind &&
                (kind !== "campaigns" ||
                  ((!r.data.startsAt ||
                    Date.parse(String(r.data.startsAt)) <= now) &&
                    (!r.data.endsAt ||
                      Date.parse(String(r.data.endsAt)) > now))),
            )
            .map(recordView),
        ]),
      ),
      productCollections,
      homepageConfigured,
    };
  }
  @Get("pages/:slug") async page(@Param("slug") slug: string) {
    const page = await this.admin.records.findOne({
      kind: "pages",
      "data.slug": slug,
      "data.active": true,
    });
    if (!page) throw new NotFoundException("Page not found");
    return recordView(page);
  }
  @Get("sitemap") async sitemap() {
    return (
      await this.admin.records
        .find({ kind: { $in: ["pages", "categories"] }, "data.active": true })
        .project({ kind: 1, "data.slug": 1, updatedAt: 1 })
        .limit(10000)
        .toArray()
    ).map((r) => ({
      path: `/${r.kind === "pages" ? "pages" : "categories"}/${r.data.slug}`,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }
}

@Public()
@Controller("categories")
export class CategoriesController {
  constructor(private readonly admin: AdminService) {}
  @Get() async list() {
    return (
      await this.admin.records
        .find({ kind: "categories", "data.active": true })
        .sort({ "data.sortOrder": 1, _id: 1 })
        .toArray()
    ).map(recordView);
  }
  @Get("slug/:slug") async category(@Param("slug") slug: string) {
    const r = await this.admin.records.findOne({
      kind: "categories",
      "data.slug": slug,
      "data.active": true,
    });
    if (!r) throw new NotFoundException("Category not found");
    return recordView(r);
  }
}
