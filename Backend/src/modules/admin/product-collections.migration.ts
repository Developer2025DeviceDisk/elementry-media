import { Injectable, OnApplicationBootstrap } from "@nestjs/common";
import { AdminService } from "./admin.service";
import { SiteContentMigration, contentId } from "./site-content.migration";
import { resourceSchemas } from "./admin.schemas";
@Injectable()
export class ProductCollectionsMigration implements OnApplicationBootstrap {
  constructor(
    private readonly admin: AdminService,
    private readonly site: SiteContentMigration,
  ) {}
  async onApplicationBootstrap() {
    if (process.env.NODE_ENV !== "test") {
      await this.site.run();
      await this.run();
    }
  }
  async run() {
    if (await this.admin.records.findOne({ _id: "product-collections-v1" }))
      return;
    await this.admin.mongo.db
      .collection<{ _id: string; revision: number }>("adminLocks")
      .updateOne(
        { _id: "product-collections" },
        { $setOnInsert: { revision: 0 } },
        { upsert: true },
      );
    await this.admin.transaction(async (session) => {
      await this.admin.mongo.db
        .collection<{ _id: string; revision: number }>("adminLocks")
        .updateOne(
          { _id: "product-collections" },
          { $inc: { revision: 1 } },
          { session },
        );
      if (
        await this.admin.records.findOne(
          { _id: "product-collections-v1" },
          { session },
        )
      )
        return;
      const sections = await this.admin.records
        .find({ kind: "sections" }, { session })
        .toArray();
      let sortOrder =
        Math.max(0, ...sections.map((s) => Number(s.data.sortOrder) || 0)) + 1;
      const now = new Date();
      for (const [flag, heading, slug] of [
        ["featured", "Featured Products", "featured-products"],
        ["trending", "Trending Products", "trending-products"],
        ["best-seller", "Best Sellers", "best-sellers"],
        ["new-arrival", "New Arrivals", "new-arrivals"],
      ]) {
        if (
          sections.some(
            (s) =>
              s.data.type === "products" &&
              s.data.productFlag === flag &&
              !(s.data.productIds as string[] | undefined)?.length,
          )
        )
          continue;
        // A different existing section may own this anchor. Keep it intact.
        const targetSlug = sections.some((s) => s.data.slug === slug)
          ? `catalog-${slug}`
          : slug;
        const data = resourceSchemas.sections.parse({
          name: heading,
          heading,
          slug: targetSlug,
          type: "products",
          productFlag: flag,
          active: true,
          sortOrder: sortOrder++,
        });
        await this.admin.records.insertOne(
          {
            _id: contentId("product-collections", flag),
            kind: "sections",
            data,
            createdAt: now,
            updatedAt: now,
          },
          { session },
        );
      }
      await this.admin.records.insertOne(
        {
          _id: "product-collections-v1",
          kind: "state",
          data: { version: 1 },
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
    });
  }
}
