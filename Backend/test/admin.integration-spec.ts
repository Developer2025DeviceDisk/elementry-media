import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { MongoClient } from "mongodb";
import request from "supertest";
import { MongoDbService } from "../src/infrastructure/mongodb/mongodb.service";
import { RedisService } from "../src/infrastructure/redis/redis.service";
import { setupMongoSchema } from "../src/infrastructure/mongodb/schema";
import { OrderStatus, Role } from "../src/infrastructure/mongodb/models";
import { configureApp } from "../src/bootstrap";

describe("Admin and COD integration with real MongoDB / Redis", () => {
  let app: NestExpressApplication;
  let mongo: MongoDbService;
  let redis: RedisService;
  type Agent = ReturnType<typeof request.agent>;
  let owner: Agent;
  let customer: Agent;
  let manager: Agent;
  let content: Agent;
  let ownerToken: string;
  let customerToken: string;
  let managerToken: string;
  let contentToken: string;
  let ownerId: string;
  let customerId: string;
  const suffix = randomUUID().replaceAll("-", "");
  const database = `admin_test_${suffix.slice(0, 16)}`;
  const prefix = `commerce:test:admin:${suffix}:`;
  let productId: string;
  let categoryId: string;
  let brandId: string;
  let orderId: string;
  let couponId: string;
  const product = {
    name: "Admin integration camera",
    sku: `ADMIN-${suffix}`,
    description: "A real persisted test product",
    price: "100.00",
    regularPrice: "120.00",
    currency: "INR",
    stock: 5,
    active: true,
    images: ["/images/products/mine-a5/camera.png"],
    category: "test-cameras",
    brand: "Test Brand",
    flags: ["featured"],
  };
  const address = {
    name: "Test customer",
    phone: "+919999999999",
    line1: "123 Test Road",
    city: "Delhi",
    region: "Delhi",
    postalCode: "110001",
    country: "IN",
  };
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI || !process.env.TEST_REDIS_URL)
      throw new Error("Set TEST_MONGODB_URI and TEST_REDIS_URL");
    Object.assign(process.env, {
      NODE_ENV: "test",
      MONGODB_URI: process.env.TEST_MONGODB_URI,
      MONGODB_DATABASE: database,
      REDIS_URL: process.env.TEST_REDIS_URL,
      REDIS_PREFIX: prefix,
      SESSION_SECRET: "admin-test-secret-with-at-least-32-characters",
      APP_ORIGINS: "http://localhost:3001",
      AUTH_RATE_LIMIT_MAX: "1000",
      RATE_LIMIT_MAX: "10000",
      LOG_LEVEL: "silent",
      COOKIE_SAME_SITE: "lax",
      TRUST_PROXY: "",
    });
    const setup = new MongoClient(process.env.MONGODB_URI!, {
      serverSelectionTimeoutMS: 5000,
    });
    try {
      await setup.connect();
      const hello = await setup.db("admin").command({ hello: 1 });
      if (!hello.setName && hello.msg !== "isdbgrid")
        throw new Error(
          "Admin writes and checkout require a MongoDB replica set",
        );
      await setupMongoSchema(setup.db(database));
    } catch (error) {
      await setup.db(database).dropDatabase();
      throw error;
    } finally {
      await setup.close();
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
    async function register(name: string, role: Role) {
      const agent = request.agent(app.getHttpServer());
      const csrf = await agent.get("/api/v1/auth/csrf").expect(200);
      const registered = await agent
        .post("/api/v1/auth/register")
        .set("X-CSRF-Token", csrf.body.csrfToken)
        .send({
          name,
          email: `${name}-${suffix}@example.com`,
          password: "admin integration password",
        })
        .expect(201);
      let token = registered.body.csrfToken as string;
      if (role !== Role.CUSTOMER) {
        await mongo.users.updateOne(
          { _id: registered.body.user.id },
          { $set: { role } },
        );
        const csrf = (await agent.get('/api/v1/auth/admin/csrf').expect(200)).body.csrfToken;
        token = (await agent.post('/api/v1/auth/admin/login').set('X-CSRF-Token', csrf)
          .send({ email: `${name}-${suffix}@example.com`, password: 'admin integration password' }).expect(200)).body.csrfToken;
      }
      return {
        agent,
        token,
        id: registered.body.user.id as string,
      };
    }
    const a = await register("owner", Role.SUPER_ADMIN);
    owner = a.agent;
    ownerToken = a.token;
    ownerId = a.id;
    const b = await register("customer", Role.CUSTOMER);
    customer = b.agent;
    customerToken = b.token;
    customerId = b.id;
    const c = await register("products", Role.PRODUCT_MANAGER);
    manager = c.agent;
    managerToken = c.token;
    const d = await register("content", Role.CONTENT_MANAGER);
    content = d.agent;
    contentToken = d.token;
  }, 60000);
  afterAll(async () => {
    try {
      if (
        mongo &&
        mongo.db.databaseName === database &&
        database.startsWith("admin_test_")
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
  it("protects admin writes with session and role checks while allowing token-free requests", async () => {
    await request(app.getHttpServer())
      .get("/api/v1/admin/products")
      .expect(401);
    await customer.get("/api/v1/admin/products").expect(401);
    await owner.post("/api/v1/admin/products").send({ ...product, price: '-1' }).expect(400);
    await content
      .post("/api/v1/admin/products")
      .set("X-CSRF-Token", contentToken)
      .send(product)
      .expect(403);
    await manager.get("/api/v1/admin/customers").expect(403);
    await manager
      .post("/api/v1/admin/roles")
      .set("X-CSRF-Token", managerToken)
      .send({ name: "ADMIN", permissions: [] })
      .expect(403);
  });
  it("persists category, subcategory and brand CRUD with unique slugs and hierarchy validation", async () => {
    categoryId = (
      await owner
        .post("/api/v1/admin/categories")
        .set("X-CSRF-Token", ownerToken)
        .send({ name: "Cameras", slug: "test-cameras" })
        .expect(201)
    ).body.id;
    brandId = (
      await owner
        .post("/api/v1/admin/brands")
        .set("X-CSRF-Token", ownerToken)
        .send({ name: "Test Brand", slug: "test-brand" })
        .expect(201)
    ).body.id;
    await owner
      .post("/api/v1/admin/categories")
      .set("X-CSRF-Token", ownerToken)
      .send({ name: "Duplicate", slug: "test-cameras" })
      .expect(409);
    await owner
      .patch(`/api/v1/admin/categories/${categoryId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ name: "Cameras", slug: "test-cameras", parentId: categoryId })
      .expect(400);
    expect(
      (await owner.get("/api/v1/admin/categories").expect(200)).body.some(
        (r: { id: string }) => r.id === categoryId,
      ),
    ).toBe(true);
  });
  it("creates products and immediately reflects price and visibility changes in public reads", async () => {
    productId = (
      await manager
        .post("/api/v1/admin/products")
        .set("X-CSRF-Token", managerToken)
        .send(product)
        .expect(201)
    ).body.id;
    expect(
      (
        await request(app.getHttpServer())
          .get(`/api/v1/products/${productId}`)
          .expect(200)
      ).body.price,
    ).toBe("100.00");
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ price: "90.00" })
      .expect(200);
    const updated = (
      await request(app.getHttpServer())
        .get(`/api/v1/products/${productId}`)
        .expect(200)
    ).body;
    expect(updated.price).toBe("90.00");
    expect(updated.images).toEqual(product.images);
    expect(updated.flags).toEqual(["featured"]);
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ active: false })
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/products/${productId}`)
      .expect(404);
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ active: true })
      .expect(200);
    await owner
      .delete(`/api/v1/admin/categories/${categoryId}`)
      .set("X-CSRF-Token", ownerToken)
      .expect(409);
    await owner
      .delete(`/api/v1/admin/brands/${brandId}`)
      .set("X-CSRF-Token", ownerToken)
      .expect(409);
    await owner.patch(`/api/v1/admin/categories/${categoryId}`).set('X-CSRF-Token', ownerToken)
      .send({ name: 'Cameras renamed', slug: 'would-orphan-products' }).expect(409);
    await owner.patch(`/api/v1/admin/brands/${brandId}`).set('X-CSRF-Token', ownerToken)
      .send({ name: 'Would orphan products', slug: 'test-brand' }).expect(409);
  });
  it("validates product fields and records inventory adjustments", async () => {
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ price: "-1" })
      .expect(400);
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ unexpected: true })
      .expect(400);
    await owner
      .patch(`/api/v1/admin/inventory/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ stock: 4, reason: "Physical stock count" })
      .expect(200);
    const history = (
      await owner.get("/api/v1/admin/inventory-history").expect(200)
    ).body;
    expect(history.data.some((r: { after: number }) => r.after === 4)).toBe(
      true,
    );
  });
  it("persists CMS and homepage changes and exposes active content publicly", async () => {
    await content
      .post("/api/v1/admin/pages")
      .set("X-CSRF-Token", contentToken)
      .send({
        name: "Privacy",
        slug: "privacy-policy",
        content: "## Your privacy\nWe protect your details.",
      })
      .expect(201);
    expect(
      (
        await request(app.getHttpServer())
          .get("/api/v1/content/pages/privacy-policy")
          .expect(200)
      ).body.content,
    ).toContain("Your privacy");
    await content
      .post("/api/v1/admin/sections")
      .set("X-CSRF-Token", contentToken)
      .send({
        name: "Featured",
        slug: "featured",
        type: "products",
        heading: "Featured cameras",
        productFlag: "featured",
      })
      .expect(201);
    const response = (
      await request(app.getHttpServer()).get("/api/v1/content").expect(200)
    ).body;
    expect(Object.values(response.productCollections).flat()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: productId, price: "90.00" }),
      ]),
    );
    await content
      .post("/api/v1/admin/menus")
      .set("X-CSRF-Token", contentToken)
      .send({
        name: "Main",
        items: [{ label: "Bad", href: "javascript:alert(1)" }],
      })
      .expect(400);
  });
  it("configures real COD totals and validates coupon restrictions", async () => {
    await owner
      .post("/api/v1/admin/settings")
      .set("X-CSRF-Token", ownerToken)
      .send({
        name: "Test store",
        taxPercent: 10,
        shippingMethods: [
          { id: "standard", name: "Standard", charge: "20", active: true },
        ],
        freeShippingThreshold: "500",
        currency: "INR",
        codEnabled: true,
      })
      .expect(201);
    couponId = (
      await owner
        .post("/api/v1/admin/coupons")
        .set("X-CSRF-Token", ownerToken)
        .send({
          code: "SAVE10",
          type: "percentage",
          value: "10",
          productIds: [productId],
          usageLimit: 1,
        })
        .expect(201)
    ).body.id;
    await customer
      .post("/api/v1/cart/items")
      .set("X-CSRF-Token", customerToken)
      .send({ productId, quantity: 2 })
      .expect(201);
    await customer
      .post("/api/v1/cart/coupon")
      .set("X-CSRF-Token", customerToken)
      .send({ code: "SAVE10" })
      .expect(201);
    const quoted = await customer
      .post("/api/v1/checkout/quote")
      .set("X-CSRF-Token", customerToken)
      .send({ address, shippingMethod: "standard" })
      .expect(200);
    expect(quoted.body).toMatchObject({
      subtotal: "180.00",
      discount: "18.00",
      tax: "16.20",
      shipping: "20.00",
      total: "198.20",
      codEnabled: true,
    });
    const payload = {
      address,
      shippingMethod: "standard",
      quoteHash: quoted.body.quoteHash,
      idempotencyKey: randomUUID(),
    };
    const created = await customer
      .post("/api/v1/orders")
      .set("X-CSRF-Token", customerToken)
      .send(payload)
      .expect(201);
    orderId = created.body.id;
    expect(created.body).toMatchObject({
      status: "PENDING",
      paymentMethod: "COD",
      total: "198.20",
    });
    expect(
      (
        await customer
          .post("/api/v1/orders")
          .set("X-CSRF-Token", customerToken)
          .send(payload)
          .expect(201)
      ).body.id,
    ).toBe(orderId);
    await customer
      .post("/api/v1/orders")
      .set("X-CSRF-Token", customerToken)
      .send({ ...payload, address: { ...address, city: "Mumbai" } })
      .expect(409);
    expect((await mongo.products.findOne({ _id: productId }))!.stock).toBe(2);
    expect(await mongo.orders.countDocuments({ _id: orderId })).toBe(1);
    expect(
      (await customer.get("/api/v1/cart").expect(200)).body.items,
    ).toHaveLength(0);
    await owner
      .delete(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .expect(409);
  });
  it("enforces order ownership and restores cancelled stock exactly once", async () => {
    await manager.get(`/api/v1/orders/${orderId}`).expect(403);
    await customer
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set("X-CSRF-Token", customerToken)
      .expect(200);
    await customer
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set("X-CSRF-Token", customerToken)
      .expect(200);
    expect((await mongo.products.findOne({ _id: productId }))!.stock).toBe(4);
    expect(
      (await owner.get(`/api/v1/admin/orders/${orderId}`).expect(200)).body
        .status,
    ).toBe("CANCELLED");
  });
  it("rejects stale quotes, unavailable products and overselling under concurrent checkout", async () => {
    await customer
      .post("/api/v1/cart/items")
      .set("X-CSRF-Token", customerToken)
      .send({ productId, quantity: 100 })
      .expect(409);
    await owner
      .patch(`/api/v1/admin/inventory/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ stock: 1 })
      .expect(200);
    await customer
      .post("/api/v1/cart/items")
      .set("X-CSRF-Token", customerToken)
      .send({ productId, quantity: 1 })
      .expect(201);
    const quote = (
      await customer
        .post("/api/v1/checkout/quote")
        .set("X-CSRF-Token", customerToken)
        .send({ address, shippingMethod: "standard" })
        .expect(200)
    ).body;
    await owner
      .patch(`/api/v1/admin/products/${productId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ price: "95.00" })
      .expect(200);
    await customer
      .post("/api/v1/orders")
      .set("X-CSRF-Token", customerToken)
      .send({
        address,
        shippingMethod: "standard",
        quoteHash: quote.quoteHash,
        idempotencyKey: randomUUID(),
      })
      .expect(409);
    const fresh = (
      await customer
        .post("/api/v1/checkout/quote")
        .set("X-CSRF-Token", customerToken)
        .send({ address, shippingMethod: "standard" })
        .expect(200)
    ).body;
    const responses = await Promise.all(
      [1, 2].map(() =>
        customer
          .post("/api/v1/orders")
          .set("X-CSRF-Token", customerToken)
          .send({
            address,
            shippingMethod: "standard",
            quoteHash: fresh.quoteHash,
            idempotencyKey: randomUUID(),
          }),
      ),
    );
    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    expect(responses.filter((r) => [400, 409].includes(r.status))).toHaveLength(
      1,
    );
    expect((await mongo.products.findOne({ _id: productId }))!.stock).toBe(0);
  });
  it("validates image content, stores uploads and serves the actual bytes", async () => {
    await customer
      .post("/api/v1/admin/uploads")
      .set("X-CSRF-Token", customerToken)
      .send({
        name: "bad.svg",
        mime: "image/png",
        base64: Buffer.from("<svg><script>alert(1)</script></svg>").toString(
          "base64",
        ),
      })
      .expect(401);
    await owner
      .post("/api/v1/admin/uploads")
      .set("X-CSRF-Token", ownerToken)
      .send({
        name: "bad.png",
        mime: "image/png",
        base64: Buffer.from("<script>alert(1)</script>").toString("base64"),
      })
      .expect(400);
    const base64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2cAAAAASUVORK5CYII=";
    const image = (
      await owner
        .post("/api/v1/admin/uploads")
        .set("X-CSRF-Token", ownerToken)
        .send({ name: "pixel.png", mime: "image/png", base64 })
        .expect(201)
    ).body;
    const file = await request(app.getHttpServer())
      .get(`/api/v1/content/media/${image.id}`)
      .expect(200);
    expect(file.headers["content-type"]).toBe("image/png");
    expect(file.body).toEqual(Buffer.from(base64, "base64"));
  });
  it("tracks variation stock, validates shipping transitions and moderates verified purchase reviews", async () => {
    const variantId = randomUUID();
    const variant = await owner
      .post("/api/v1/admin/products")
      .set("X-CSRF-Token", ownerToken)
      .send({
        ...product,
        sku: `VARIANT-${suffix}`,
        variants: [
          {
            id: variantId,
            name: "Black",
            sku: "BLACK",
            stock: 2,
            attributes: [{ name: "Colour", value: "Black" }],
          },
        ],
      })
      .expect(201);
    expect(variant.body.stock).toBe(2);
    await owner
      .patch(`/api/v1/admin/inventory/${variant.body.id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ stock: 7 })
      .expect(400);
    expect(
      (
        await owner
          .patch(`/api/v1/admin/inventory/${variant.body.id}`)
          .set("X-CSRF-Token", ownerToken)
          .send({ stock: 7, variantId })
          .expect(200)
      ).body.stock,
    ).toBe(7);
    const pending = (await mongo.orders.findOne({
      userId: customerId,
      status: OrderStatus.PENDING,
    }))!;
    await owner
      .patch(`/api/v1/admin/orders/${pending._id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ fulfillmentStatus: "DELIVERED" })
      .expect(409);
    for (const fulfillmentStatus of ["CONFIRMED", "PROCESSING"])
      await owner
        .patch(`/api/v1/admin/orders/${pending._id}`)
        .set("X-CSRF-Token", ownerToken)
        .send({ fulfillmentStatus })
        .expect(200);
    await owner
      .patch(`/api/v1/admin/orders/${pending._id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({
        fulfillmentStatus: "SHIPPED",
        carrier: "Test Courier",
        trackingNumber: "TEST123",
      })
      .expect(200);
    await owner
      .patch(`/api/v1/admin/orders/${pending._id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ status: "PAID" })
      .expect(400);
    await owner
      .patch(`/api/v1/admin/orders/${pending._id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ status: "PAID", paymentReference: "CASH-RECEIVED" })
      .expect(200);
    await owner
      .patch(`/api/v1/admin/orders/${pending._id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ fulfillmentStatus: "DELIVERED" })
      .expect(200);
    const review = (
      await customer
        .post(`/api/v1/products/${productId}/reviews`)
        .set("X-CSRF-Token", customerToken)
        .send({ rating: 5, comment: "Delivered and working well." })
        .expect(201)
    ).body;
    expect(
      (
        await request(app.getHttpServer())
          .get(`/api/v1/products/${productId}/reviews`)
          .expect(200)
      ).body.total,
    ).toBe(0);
    await owner
      .patch(`/api/v1/admin/reviews/${review.id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ status: "APPROVED" })
      .expect(200);
    const approved = (
      await request(app.getHttpServer())
        .get(`/api/v1/products/${productId}/reviews`)
        .expect(200)
    ).body;
    expect(approved.total).toBe(1);
    expect((await request(app.getHttpServer()).get(`/api/v1/products/${productId}`).expect(200)).body.rating).toBe(5);
    const rated = await request(app.getHttpServer()).get('/api/v1/products?rating=4&sort=rating').expect(200);
    expect(rated.body.data.map((p: { id: string }) => p.id)).toContain(productId);
    expect(JSON.stringify(approved)).not.toContain(customerId);
    await owner
      .patch(`/api/v1/admin/reviews/${review.id}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ status: "REJECTED" })
      .expect(200);
    expect(
      (
        await request(app.getHttpServer())
          .get(`/api/v1/products/${productId}/reviews`)
          .expect(200)
      ).body.total,
    ).toBe(0);
    expect((await request(app.getHttpServer()).get(`/api/v1/products/${productId}`).expect(200)).body.rating).toBe(0);
  });
  it('round-trips and deletes all content types and a product without order history', async () => {
    const resources = {
      categories: { name: 'Disposable category', slug: 'disposable-category' },
      brands: { name: 'Disposable brand', slug: 'disposable-brand' },
      banners: { name: 'Test banner', heading: 'Test heading', desktopImage: '/images/products/mine-a5/camera.png' },
      sections: { name: 'Test section', slug: 'disposable-section', type: 'content', content: 'Test content' },
      pages: { name: 'Disposable page', slug: 'disposable-page', content: 'Published test content' },
      menus: { name: 'Disposable menu', items: [{ label: 'Shop', href: '/products', children: [] }] },
      footer: { name: 'Disposable column', items: [{ label: 'Shop', href: '/products', children: [] }] },
      socials: { name: 'Disposable social', url: 'https://example.com' },
      coupons: { code: 'DISPOSABLE', type: 'fixed', value: '1' },
      campaigns: { name: 'Disposable campaign', href: '/products' },
    };
    for (const [kind, payload] of Object.entries(resources)) {
      const created = (await owner.post(`/api/v1/admin/${kind}`).set('X-CSRF-Token', ownerToken).send(payload).expect(201)).body;
      expect((await owner.get(`/api/v1/admin/${kind}`).expect(200)).body.some((r: { id: string }) => r.id === created.id)).toBe(true);
      const changed = { ...payload, active: false };
      await owner.patch(`/api/v1/admin/${kind}/${created.id}`).set('X-CSRF-Token', ownerToken).send(changed).expect(200);
      expect((await mongo.db.collection('adminRecords').findOne({ _id: created.id }))!.data.active).toBe(false);
      await owner.delete(`/api/v1/admin/${kind}/${created.id}`).set('X-CSRF-Token', ownerToken).expect(200);
      expect(await mongo.db.collection('adminRecords').findOne({ _id: created.id })).toBeNull();
    }
    const disposable = (await owner.post('/api/v1/admin/products').set('X-CSRF-Token', ownerToken).send({ ...product, sku: `DELETE-${suffix}` }).expect(201)).body;
    await owner.delete(`/api/v1/admin/products/${disposable.id}`).set('X-CSRF-Token', ownerToken).expect(200);
    await request(app.getHttpServer()).get(`/api/v1/products/${disposable.id}`).expect(404);
    const notification = (await owner.get('/api/v1/admin/notifications').expect(200)).body.data[0];
    await owner.patch(`/api/v1/admin/notifications/${notification.id}`).set('X-CSRF-Token', ownerToken).expect(200);
  },120000);
  it("enforces configurable permissions, blocks customers and revokes their sessions", async () => {
    await owner
      .post("/api/v1/admin/roles")
      .set("X-CSRF-Token", ownerToken)
      .send({ name: "PRODUCT_MANAGER", permissions: ["dashboard"] })
      .expect(201);
    await manager.get("/api/v1/admin/products").expect(403);
    await owner
      .patch(`/api/v1/admin/customers/${customerId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ disabled: true })
      .expect(200);
    await customer.get("/api/v1/account").expect(401);
    await owner
      .patch(`/api/v1/admin/admins/${ownerId}`)
      .set("X-CSRF-Token", ownerToken)
      .send({ disabled: true })
      .expect(409);
    const logs = (await owner.get("/api/v1/admin/activity").expect(200)).body;
    expect(logs.total).toBeGreaterThan(10);
    expect(JSON.stringify(logs)).not.toContain("passwordHash");
    expect(
      (await owner.get("/api/v1/admin/notifications").expect(200)).body.total,
    ).toBeGreaterThan(0);
    await owner.get("/api/v1/admin/dashboard").expect(200);
    await owner.get("/api/v1/admin/analytics?period=daily").expect(200);
  });
  it('creates staff, enforces order-manager permissions and revokes sessions on role changes', async () => {
    const credentials = { name: 'New order manager', email: `staff-${suffix}@example.com`, password: 'staff integration password', role: 'ORDER_MANAGER' };
    const created = (await owner.post('/api/v1/admin/admins').set('X-CSRF-Token', ownerToken).send(credentials).expect(201)).body;
    expect(JSON.stringify(created)).not.toContain('password');
    const staff = request.agent(app.getHttpServer());
    const csrf = (await staff.get('/api/v1/auth/admin/csrf').expect(200)).body.csrfToken;
    await staff.post('/api/v1/auth/admin/login').set('X-CSRF-Token', csrf).send({ email: credentials.email, password: credentials.password }).expect(200);
    await staff.get('/api/v1/admin/orders').expect(200);
    await staff.get('/api/v1/admin/products').expect(403);
    await staff.get('/api/v1/admin/admins').expect(403);
    await owner.patch(`/api/v1/admin/admins/${created.id}`).set('X-CSRF-Token', ownerToken).send({ role: 'CONTENT_MANAGER' }).expect(200);
    await staff.get('/api/v1/auth/admin/me').expect(401);
    expect((await mongo.users.findOne({ _id: created.id }))!.role).toBe('CONTENT_MANAGER');
  });
  it('isolates simultaneous customer/admin identities, cookies and logout without requiring tokens', async () => {
    const browser = request.agent(app.getHttpServer());
    const credentials = { email: `panel-${suffix}@example.com`, name: 'Independent customer', password: 'independent panel password' };
    const token = (await browser.get('/api/v1/auth/csrf').expect(200)).body.csrfToken;
    const registered = await browser.post('/api/v1/auth/register').set('X-CSRF-Token', token).send(credentials).expect(201);
    let customerCsrf = registered.body.csrfToken;
    const anonymousAdminCsrf = (await browser.get('/api/v1/auth/admin/csrf').expect(200)).body.csrfToken;
    await browser.get('/api/v1/admin/products').expect(401);
    const adminLogin = await browser.post('/api/v1/auth/admin/login').set('X-CSRF-Token', anonymousAdminCsrf)
      .send({ email: `owner-${suffix}@example.com`, password: 'admin integration password' }).expect(200);
    const adminCsrf = adminLogin.body.csrfToken;
    expect(registered.headers['set-cookie'][0]).toMatch(/^sid=/);
    expect(adminLogin.headers['set-cookie'][0]).toMatch(/^admin-sid=/);
    expect((await browser.get('/api/v1/auth/me').expect(200)).body.user.id).toBe(registered.body.user.id);
    expect((await browser.get('/api/v1/auth/admin/me').expect(200)).body.user.id).toBe(ownerId);
    const customerCookie = registered.headers['set-cookie'][0].split(';')[0];
    const adminCookie = adminLogin.headers['set-cookie'][0].split(';')[0];
    await request(app.getHttpServer()).get('/api/v1/auth/admin/me').set('Cookie', customerCookie.replace(/^sid=/, 'admin-sid=')).expect(401);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Cookie', adminCookie.replace(/^admin-sid=/, 'sid=')).expect(401);
    await browser.patch('/api/v1/account/profile').send({ name: 'Token-free customer', phone: '' }).expect(200);
    const tokenFree = (await browser.post('/api/v1/admin/products').set('Origin', 'https://any-origin.example').send({ ...product, sku: `NO-TOKEN-${suffix}` }).expect(201)).body;
    await browser.delete(`/api/v1/admin/products/${tokenFree.id}`).expect(200);
    await browser.post('/api/v1/auth/login').set('X-CSRF-Token', customerCsrf)
      .send({ email: `owner-${suffix}@example.com`, password: 'admin integration password' }).expect(401);
    await browser.post('/api/v1/auth/admin/login').set('X-CSRF-Token', adminCsrf).send({ email: credentials.email, password: credentials.password }).expect(401);
    await browser.post('/api/v1/auth/logout').set('X-CSRF-Token', customerCsrf).expect(204);
    await browser.get('/api/v1/auth/me').expect(401);
    await browser.get('/api/v1/auth/admin/me').expect(200);
    const fresh = (await browser.get('/api/v1/auth/csrf').expect(200)).body.csrfToken;
    customerCsrf = (await browser.post('/api/v1/auth/login').set('X-CSRF-Token', fresh).send({ email: credentials.email, password: credentials.password }).expect(200)).body.csrfToken;
    await browser.post('/api/v1/auth/admin/logout').set('X-CSRF-Token', adminCsrf).expect(204);
    await browser.get('/api/v1/auth/admin/me').expect(401);
    await browser.get('/api/v1/auth/me').expect(200);
    await browser.patch('/api/v1/account/profile').set('X-CSRF-Token', customerCsrf).send({ name: 'Still signed in', phone: '' }).expect(200);
  });
  it('changes staff passwords and revokes staff devices without ending the customer session', async () => {
    const browser = request.agent(app.getHttpServer());
    const customerCsrf = (await browser.get('/api/v1/auth/csrf').expect(200)).body.csrfToken;
    const registered = await browser.post('/api/v1/auth/register').set('X-CSRF-Token', customerCsrf).send({ name: 'Security customer', email: `security-customer-${suffix}@example.com`, password: 'security customer password' }).expect(201);
    const email = `security-admin-${suffix}@example.com`;
    const password = 'security administrator password';
    await owner.post('/api/v1/admin/admins').set('X-CSRF-Token', ownerToken).send({ name: 'Security staff', email, password, role: 'PRODUCT_MANAGER' }).expect(201);
    const token = (await browser.get('/api/v1/auth/admin/csrf').expect(200)).body.csrfToken;
    const admin = await browser.post('/api/v1/auth/admin/login').set('X-CSRF-Token', token).send({ email, password }).expect(200);
    await browser.post('/api/v1/admin/security/password').send({ currentPassword: password, newPassword: 'short' }).expect(400);
    const changed = await browser.post('/api/v1/admin/security/password').send({ currentPassword: password, newPassword: 'new administrator password' }).expect(204);
    expect(changed.headers['set-cookie'][0]).toMatch(/^admin-sid=;/);
    await browser.get('/api/v1/auth/admin/me').expect(401);
    expect((await browser.get('/api/v1/auth/me').expect(200)).body.user.id).toBe(registered.body.user.id);
    const fresh = (await browser.get('/api/v1/auth/admin/csrf').expect(200)).body.csrfToken;
    await browser.post('/api/v1/auth/admin/login').set('X-CSRF-Token', fresh).send({ email, password }).expect(401);
    const relogin = await browser.post('/api/v1/auth/admin/login').set('X-CSRF-Token', fresh).send({ email, password: 'new administrator password' }).expect(200);
    await browser.post('/api/v1/admin/security/sessions/revoke').set('X-CSRF-Token', relogin.body.csrfToken).send({ currentPassword: 'new administrator password' }).expect(204);
    await browser.get('/api/v1/auth/admin/me').expect(401);
    await browser.get('/api/v1/auth/me').expect(200);
  });
});
