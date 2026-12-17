import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Decimal128 } from "mongodb";
import { AdminService } from "./admin.service";
import { productSchema, resourceSchemas, Resource } from "./admin.schemas";

// This is an archival import, never a runtime storefront fallback. The marker also
// prevents a deliberately deleted record from being restored on the next deploy.
export function contentId(kind: string, key: string) {
  const hash = createHash("sha256")
    .update(`elementry-site-v1:${kind}:${key}`)
    .digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
@Injectable()
export class SiteContentMigration implements OnApplicationBootstrap {
  constructor(private readonly admin: AdminService) {}
  async onApplicationBootstrap() {
    if (process.env.NODE_ENV !== "test") await this.run();
  }
  private async linkImportedAboutPage() {
    const page = await this.admin.records.findOne({
      kind: "pages",
      "data.slug": "about",
    });
    if (!page) return;
    // Upgrade the original duplicate copy once. An explicitly cleared source,
    // custom section, or deliberately deleted record must remain untouched.
    await this.admin.records.updateOne(
      {
        _id: contentId("sections", "about"),
        kind: "sections",
        "data.sourcePageId": { $exists: false },
      },
      { $set: { "data.sourcePageId": page._id, updatedAt: new Date() } },
    );
  }
  async run() {
    const snapshot = JSON.parse(
      readFileSync(
        resolve(__dirname, "../../../content/site-content.json"),
        "utf8",
      ),
    ) as Record<string, unknown>;
    if (await this.admin.records.findOne({ _id: "site-content-v1" })) {
      const fields = [
        "whatsappNumber",
        "authTitle",
        "authDescription",
        "authFooter",
        "blogEyebrow",
      ];
      const settings = await this.admin.records.findOne({ kind: "settings" });
      if (settings) {
        const defaults = snapshot.settings as Record<string, unknown>;
        const missing = Object.fromEntries(
          fields
            .filter((key) => settings.data[key] === undefined)
            .map((key) => [`data.${key}`, defaults[key]]),
        );
        for (const [path, value] of Object.entries(missing))
          await this.admin.records.updateOne(
            { _id: settings._id, [path]: { $exists: false } },
            { $set: { [path]: value, updatedAt: new Date() } },
          );
      }
      await this.linkImportedAboutPage();
      return { migrated: false };
    }
    await this.admin.mongo.db
      .collection<{ _id: string; revision: number }>("adminLocks")
      .updateOne(
        { _id: "content-migration" },
        { $setOnInsert: { revision: 0 } },
        { upsert: true },
      );
    const result = await this.admin.transaction(async (session) => {
      await this.admin.mongo.db
        .collection<{ _id: string; revision: number }>("adminLocks")
        .updateOne(
          { _id: "content-migration" },
          { $inc: { revision: 1 } },
          { upsert: true, session },
        );
      if (
        await this.admin.records.findOne(
          { _id: "site-content-v1" },
          { session },
        )
      )
        return { migrated: false };
      const now = new Date();
      const customHome = Boolean(
        await this.admin.records.findOne(
          { _id: "homepage-state" },
          { session },
        ),
      );
      const counts: Record<string, number> = {};
      const existingRecords = await this.admin.records
        .find({}, { session })
        .toArray();
      const imports = [];
      const existingSettings = await this.admin.records.findOne(
        { kind: "settings" },
        { session },
      );
      const settingsInput = {
        ...(snapshot.settings as Record<string, unknown>),
        ...(existingSettings?.data ?? {}),
      };
      if (existingSettings && !existingSettings.data.brandText)
        settingsInput.brandText = existingSettings.data.name;
      const settings = resourceSchemas.settings.parse(settingsInput);
      await this.admin.records.updateOne(
        { _id: existingSettings?._id ?? "site" },
        {
          $set: { kind: "settings", data: settings, updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true, session },
      );
      for (const kind of [
        "categories",
        "brands",
        "banners",
        "sections",
        "pages",
        "blogs",
        "videos",
        "menus",
        "footer",
        "socials",
        "campaigns",
      ] as Resource[]) {
        counts[kind] = 0;
        for (const [index, raw] of (
          snapshot[kind] as Record<string, unknown>[]
        ).entries()) {
          const key = String(raw.slug ?? raw.name ?? index);
          const duplicate = existingRecords.some(
            (r) =>
              r.kind === kind &&
              r.data[raw.slug ? "slug" : "name"] === (raw.slug ?? raw.name),
          );
          if (duplicate) continue;
          const data = resourceSchemas[kind].parse({
            ...raw,
            ...(customHome && ["banners", "sections"].includes(kind)
              ? { active: false }
              : {}),
          });
          imports.push({
            _id: contentId(kind, key),
            kind,
            data,
            createdAt: now,
            updatedAt: now,
          });
          counts[kind]++;
        }
      }
      if (imports.length)
        await this.admin.records.insertMany(imports, { session });
      let products = 0;
      for (const [sku, value] of Object.entries(
        snapshot.productContent as Record<string, Record<string, unknown>>,
      )) {
        const product = await this.admin.mongo.products.findOne(
          { sku },
          { session },
        );
        if (!product) continue; // Never invent live inventory or overwrite commercial data.
        const missing: Record<string, unknown> = {};
        for (const key of [
          "images",
          "regularPrice",
          "category",
          "features",
          "specifications",
          "useCases",
          "faqs",
          "accessories",
          "manufacturerUrl",
        ]) {
          if (
            product[key as keyof typeof product] === undefined &&
            value[key] !== undefined
          )
            missing[key] = value[key];
        }
        if (product.flags === undefined) missing.flags = ["trending"];
        if (
          missing.regularPrice &&
          Number(missing.regularPrice) < Number(product.price.toString())
        )
          delete missing.regularPrice;
        if (!Object.keys(missing).length) continue;
        const { _id, createdAt, updatedAt, ...fields } = product;
        void _id;
        void createdAt;
        void updatedAt;
        productSchema.parse({
          ...fields,
          description: fields.description ?? "",
          ...missing,
          price: product.price.toString(),
          regularPrice: (
            missing.regularPrice ?? product.regularPrice
          )?.toString(),
        });
        if (missing.regularPrice)
          missing.regularPrice = Decimal128.fromString(
            String(missing.regularPrice),
          );
        await this.admin.mongo.products.updateOne(
          { _id: product._id },
          { $set: { ...missing, updatedAt: now } },
          { session },
        );
        products++;
      }
      await this.admin.records.insertOne(
        {
          _id: "site-content-v1",
          kind: "state",
          data: { version: 1, customHome, counts, products },
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
      return { migrated: true, counts, products };
    });
    Logger.log(JSON.stringify(result), "SiteContentMigration");
    // New imports have the schema default; explicitly link their About copy.
    if (result.migrated) {
      const page = await this.admin.records.findOne({
        kind: "pages",
        "data.slug": "about",
      });
      if (page)
        await this.admin.records.updateOne(
          {
            _id: contentId("sections", "about"),
            kind: "sections",
          },
          { $set: { "data.sourcePageId": page._id, updatedAt: new Date() } },
        );
    }
    return result;
  }
}
