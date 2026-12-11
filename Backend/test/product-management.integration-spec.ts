import "reflect-metadata";
import { ProductCollectionsMigration } from "../src/modules/admin/product-collections.migration";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { MongoClient, Decimal128 } from "mongodb";
import request from "supertest";
import { configureApp } from "../src/bootstrap";
import { MongoDbService } from "../src/infrastructure/mongodb/mongodb.service";
import { setupMongoSchema } from "../src/infrastructure/mongodb/schema";
import { RedisService } from "../src/infrastructure/redis/redis.service";
import { AdminService } from "../src/modules/admin/admin.service";
import { SiteContentMigration } from "../src/modules/admin/site-content.migration";
import { Role } from "../src/infrastructure/mongodb/models";

describe("Complete product management with real database", () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 16),
    database = `product_test_${suffix}`,
    prefix = `commerce:test:product:${suffix}:`;
  let app: NestExpressApplication, mongo: MongoDbService, redis: RedisService;
  let owner: ReturnType<typeof request.agent>,
    other: ReturnType<typeof request.agent>;
  let migration: SiteContentMigration;
  const legacyId = randomUUID();
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI || !process.env.TEST_REDIS_URL)
      throw new Error("Set TEST_MONGODB_URI and TEST_REDIS_URL");
    Object.assign(process.env, {
      NODE_ENV: "test",
      MONGODB_URI: process.env.TEST_MONGODB_URI,
      MONGODB_DATABASE: database,
      REDIS_URL: process.env.TEST_REDIS_URL,
      REDIS_PREFIX: prefix,
      SESSION_SECRET: "cms-integration-secret-at-least-32-characters",
      AUTH_RATE_LIMIT_MAX: "1000",
      RATE_LIMIT_MAX: "10000",
      LOG_LEVEL: "silent",
      COOKIE_SAME_SITE: "lax",
      TRUST_PROXY: "",
    });
    const client = new MongoClient(process.env.MONGODB_URI!);
    try {
      await client.connect();
      await setupMongoSchema(client.db(database));
    } catch (error) {
      await client.db(database).dropDatabase();
      throw error;
    } finally {
      await client.close();
    }
    const { AppModule } = await import("../src/app.module");
    app = await NestFactory.create<NestExpressApplication>(AppModule, {
      bodyParser: false,
      logger: false,
    });
    configureApp(app);
    await app.init();
    mongo = app.get(MongoDbService);
    redis = app.get(RedisService);
    migration = app.get(SiteContentMigration);
    const now = new Date();
    await mongo.products.insertOne({
      _id: legacyId,
      sku: "MINE-A5",
      name: "Preserved camera",
      description: "Saved description",
      price: Decimal128.fromString("71000.00"),
      stock: 7,
      active: true,
      currency: "INR",
      images: [],
      createdAt: now,
      updatedAt: now,
    });
    for (const [index, role] of [Role.SUPER_ADMIN, Role.CUSTOMER].entries()) {
      const agent = request.agent(app.getHttpServer()),
        email = `cms-${index}-${suffix}@example.test`,
        password = "cms integration password";
      const registered = await agent
        .post("/api/v1/auth/register")
        .send({ name: `CMS ${index}`, email, password })
        .expect(201);
      if (role === Role.SUPER_ADMIN) {
        await mongo.users.updateOne(
          { _id: registered.body.user.id },
          { $set: { role } },
        );
        await agent
          .post("/api/v1/auth/admin/login")
          .send({ email, password })
          .expect(200);
        owner = agent;
      } else other = agent;
    }
    await migration.run();
    await app.get(ProductCollectionsMigration).run();
    const sectionCount = await app
      .get(AdminService)
      .records.countDocuments({ kind: "sections" });
    await app.get(ProductCollectionsMigration).run();
    expect(
      await app.get(AdminService).records.countDocuments({ kind: "sections" }),
    ).toBe(sectionCount);
    await owner
      .patch("/api/v1/admin/settings/site")
      .send({
        codEnabled: true,
        shippingMethods: [
          { id: "standard", name: "Standard", charge: "10.00", active: true },
        ],
      })
      .expect(200);
  }, 60000);
  afterAll(async () => {
    try {
      if (
        mongo?.db.databaseName === database &&
        database.startsWith("product_test_")
      )
        await mongo.db.dropDatabase();
      if (redis?.client.isReady)
        for await (const key of redis.client.scanIterator({
          MATCH: `${prefix}*`,
          COUNT: 100,
        }))
          await redis.client.del(key);
    } finally {
      if (app) await app.close();
    }
  });

  const variantA = randomUUID(),
    variantB = randomUUID();
  let productId: string, childId: string, spareId: string, version: string;
  const address = {
    name: "Product test customer",
    phone: "9999999999",
    line1: "123 Test Road",
    city: "Delhi",
    region: "Delhi",
    postalCode: "110001",
    country: "IN",
  };
  const payload = {
    name: "Managed complete camera",
    sku: "PM-" + suffix,
    description: "## Technical description\nCamera body.",
    shortDescription: "Product summary",
    price: "150.25",
    regularPrice: "200.00",
    currency: "INR",
    stock: 5,
    active: false,
    status: "draft",
    category: "show",
    subcategory: "pm-child",
    brand: "MiNE Media",
    images: [
      "/images/products/mine-a5/camera.png",
      "/images/products/mine-a320h/front.jpg",
    ],
    features: ["Feature A", "Feature B"],
    specifications: [{ label: "Resolution", value: "4K" }],
    dimensions: "10 x 20 cm",
    weight: "1 kg",
    material: "Aluminium",
    tags: ["camera", "broadcast"],
    relatedProductIds: [legacyId],
    flags: ["featured", "trending", "best-seller", "new-arrival"],
    variants: [
      {
        id: variantA,
        name: "Black / Large",
        sku: "VAR-A-" + suffix,
        stock: 2,
        attributes: [
          { name: "Colour", value: "Black" },
          { name: "Size", value: "Large" },
        ],
      },
      {
        id: variantB,
        name: "White / Small",
        sku: "VAR-B-" + suffix,
        stock: 3,
        attributes: [{ name: "Colour", value: "White" }],
      },
    ],
    seo: { title: "Managed camera SEO", description: "Search description" },
    slug: "managed-complete-camera",
  };
  it("provides authorized private reads/options and persists every product field as a draft", async () => {
    await other.get("/api/v1/admin/products/options").expect(401);
    const options = (
      await owner.get("/api/v1/admin/products/options").expect(200)
    ).body;
    const root = options.categories.find(
      (c: { slug: string }) => c.slug === "show",
    );
    childId = (
      await owner
        .post("/api/v1/admin/categories")
        .send({ name: "PM child", slug: "pm-child", parentId: root.id })
        .expect(201)
    ).body.id;
    const created = (
      await owner.post("/api/v1/admin/products").send(payload).expect(201)
    ).body;
    productId = created.id;
    version = created.updatedAt;
    expect(created).toMatchObject(payload);
    expect(created.stock).toBe(5);
    expect(
      (await owner.get("/api/v1/admin/products/" + productId).expect(200)).body,
    ).toMatchObject(payload);
    await request(app.getHttpServer())
      .get("/api/v1/products/" + productId)
      .expect(404);
    expect(
      (
        await request(app.getHttpServer())
          .get("/api/v1/products?q=Managed%20complete")
          .expect(200)
      ).body.data,
    ).toHaveLength(0);
    const drafts = (
      await owner.get("/api/v1/admin/products?status=draft").expect(200)
    ).body;
    expect(drafts.data.some((p: { id: string }) => p.id === productId)).toBe(
      true,
    );
    expect(
      (
        await owner
          .get("/api/v1/admin/products/lookup?ids=" + legacyId)
          .expect(200)
      ).body[0].id,
    ).toBe(legacyId);
  }, 90000);
  it("publishes dynamically to category/subcategory/search and all four homepage collections", async () => {
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .set("If-Match", version)
      .send({ status: "active" })
      .expect(200);
    for (const query of [
      "category=show",
      "category=pm-child",
      "q=Managed%20complete",
      "brand=MiNE%20Media",
    ])
      expect(
        (
          await request(app.getHttpServer())
            .get("/api/v1/products?" + query)
            .expect(200)
        ).body.data.some((p: { id: string }) => p.id === productId),
      ).toBe(true);
    const content = (
      await request(app.getHttpServer())
        .get("/api/v1/content?version=2")
        .expect(200)
    ).body;
    for (const flag of payload.flags) {
      const section = content.sections.find(
        (s: { productFlag: string }) => s.productFlag === flag,
      );
      expect(section).toBeDefined();
      expect(
        content.productCollections[section.id].some(
          (p: { id: string }) => p.id === productId,
        ),
      ).toBe(true);
    }
    expect(
      (
        await request(app.getHttpServer())
          .get("/api/v1/products/featured")
          .expect(200)
      ).body.data.some((p: { id: string }) => p.id === productId),
    ).toBe(true);
    expect(
      (
        await request(app.getHttpServer())
          .get("/api/v1/products/" + productId + "/related")
          .expect(200)
      ).body.data[0].id,
    ).toBe(legacyId);
    await other
      .post("/api/v1/account/wishlist/items")
      .send({ productId })
      .expect(204);
    expect(
      (await other.get("/api/v1/account/wishlist").expect(200)).body[0],
    ).toMatchObject({ id: productId, images: payload.images, price: "150.25" });
  }, 90000);
  it("updates full metadata permanently and rejects stale saves, duplicate SKUs and invalid relationships", async () => {
    const previous = (await owner.get("/api/v1/admin/products/" + productId))
      .body;
    const updated = (
      await owner
        .patch("/api/v1/admin/products/" + productId)
        .set("If-Match", previous.updatedAt)
        .send({
          name: "Updated complete camera",
          price: "125.50",
          description: "Updated detailed description",
          images: [payload.images[1]],
          specifications: [{ label: "Resolution", value: "8K" }],
        })
        .expect(200)
    ).body;
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .set("If-Match", previous.updatedAt)
      .send({ price: "1.00" })
      .expect(409);
    expect(
      (
        await request(app.getHttpServer())
          .get("/api/v1/products/" + productId)
          .expect(200)
      ).body,
    ).toMatchObject({
      name: "Updated complete camera",
      price: "125.50",
      images: [payload.images[1]],
      specifications: [{ label: "Resolution", value: "8K" }],
    });
    expect(
      (await mongo.products.findOne({ _id: productId }))!.price.toString(),
    ).toBe("125.50");
    await owner
      .post("/api/v1/admin/products")
      .send({ ...payload, sku: "MINE-A5", slug: "duplicate-sku" })
      .expect(409);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ regularPrice: "1.00" })
      .expect(400);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ relatedProductIds: [productId] })
      .expect(400);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ subcategory: "missing-category" })
      .expect(400);
    await owner.delete("/api/v1/admin/categories/" + childId).expect(409);
    version = updated.updatedAt;
  }, 90000);
  it("blocks unavailable products in the API and reserves total and variation stock on a successful order", async () => {
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ availability: "out-of-stock" })
      .expect(200);
    expect(
      (await owner.get("/api/v1/admin/dashboard").expect(200)).body.outOfStock,
    ).toBe(1);
    expect(
      (
        await owner
          .get("/api/v1/admin/products?status=out-of-stock")
          .expect(200)
      ).body.data.map((p: { id: string }) => p.id),
    ).toContain(productId);
    await other
      .post("/api/v1/cart/items")
      .send({ productId, variantId: variantA, quantity: 1 })
      .expect(409);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ availability: "on-request" })
      .expect(200);
    await other
      .post("/api/v1/cart/items")
      .send({ productId, variantId: variantA, quantity: 1 })
      .expect(409);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ availability: "" })
      .expect(200);
    await owner
      .patch("/api/v1/admin/inventory/" + productId)
      .send({ stock: 4, variantId: variantA, reason: "Test replenishment" })
      .expect(200);
    await other
      .post("/api/v1/cart/items")
      .send({ productId, variantId: variantA, quantity: 2 })
      .expect(201);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ status: "draft" })
      .expect(200);
    await other
      .post("/api/v1/checkout/quote")
      .send({ address, shippingMethod: "standard" })
      .expect(409);
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ status: "active" })
      .expect(200);
    const quote = (
      await other
        .post("/api/v1/checkout/quote")
        .send({ address, shippingMethod: "standard" })
        .expect(200)
    ).body;
    const orderPayload = {
      address,
      shippingMethod: "standard",
      quoteHash: quote.quoteHash,
      idempotencyKey: randomUUID(),
    };
    const order = (
      await other.post("/api/v1/orders").send(orderPayload).expect(201)
    ).body;
    expect(
      (await other.post("/api/v1/orders").send(orderPayload).expect(201)).body
        .id,
    ).toBe(order.id);
    const saved = (await mongo.products.findOne({ _id: productId }))!;
    expect(saved.stock).toBe(5);
    expect(saved.variants!.find((v) => v.id === variantA)!.stock).toBe(2);
  }, 120000);
  it("supports atomic bulk statuses, filters, pagination and guarded deletion", async () => {
    spareId = (
      await owner
        .post("/api/v1/admin/products")
        .send({
          name: "Disposable product",
          sku: "SPARE-" + suffix,
          price: "10.00",
          currency: "INR",
          stock: 1,
          active: true,
        })
        .expect(201)
    ).body.id;
    await other
      .post("/api/v1/admin/products/bulk")
      .send({ ids: [spareId], action: "delete" })
      .expect(401);
    for (const status of ["draft", "inactive", "active"]) {
      expect(
        (
          await owner
            .post("/api/v1/admin/products/bulk")
            .send({ ids: [spareId, productId], action: status })
            .expect(201)
        ).body.count,
      ).toBe(2);
      const list = (
        await owner
          .get("/api/v1/admin/products?status=" + status + "&limit=1")
          .expect(200)
      ).body;
      expect(list.data).toHaveLength(1);
      expect(list.total).toBeGreaterThanOrEqual(2);
      if (status !== "active")
        await request(app.getHttpServer())
          .get("/api/v1/products/" + productId)
          .expect(404);
    }
    await owner
      .post("/api/v1/admin/products/bulk")
      .send({ ids: [productId, spareId], action: "delete" })
      .expect(409);
    expect(
      await mongo.products.countDocuments({
        _id: { $in: [productId, spareId] },
      }),
    ).toBe(2);
    expect(
      (
        await owner
          .get(
            "/api/v1/admin/products?category=pm-child&brand=MiNE%20Media&sort=price-asc",
          )
          .expect(200)
      ).body.data[0].id,
    ).toBe(productId);
    await owner
      .post("/api/v1/admin/products/bulk")
      .send({ ids: [spareId, spareId], action: "delete" })
      .expect(400);
  }, 120000);
  it("deletes un-ordered products, cleans related/curated references and preserves historical orders", async () => {
    await owner
      .patch("/api/v1/admin/products/" + productId)
      .send({ relatedProductIds: [legacyId, spareId] })
      .expect(200);
    const section = (
      await owner
        .post("/api/v1/admin/sections")
        .send({
          name: "Selected products",
          slug: "selected-products",
          type: "products",
          productIds: [spareId, productId],
        })
        .expect(201)
    ).body;
    await owner
      .post("/api/v1/admin/products/bulk")
      .send({ ids: [spareId], action: "delete" })
      .expect(201);
    await owner.get("/api/v1/admin/products/" + spareId).expect(404);
    await request(app.getHttpServer())
      .get("/api/v1/products/" + spareId)
      .expect(404);
    expect(
      (await mongo.products.findOne({ _id: productId }))!.relatedProductIds,
    ).toEqual([legacyId]);
    expect(
      (await app.get(AdminService).records.findOne({ _id: section.id }))!.data
        .productIds,
    ).toEqual([productId]);
    await owner.delete("/api/v1/admin/products/" + productId).expect(409);
    const empty = (
      await owner
        .post("/api/v1/admin/products")
        .send({
          name: "Single delete",
          sku: "SINGLE-" + suffix,
          price: "2.00",
          currency: "INR",
          stock: 0,
          active: true,
        })
        .expect(201)
    ).body;
    await owner.delete("/api/v1/admin/products/" + empty.id).expect(200);
    expect(await mongo.products.findOne({ _id: empty.id })).toBeNull();
  }, 90000);
});
