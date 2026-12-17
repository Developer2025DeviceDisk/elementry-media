import "reflect-metadata";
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

describe("Database CMS migration and publication", () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 16),
    database = `cms_test_${suffix}`,
    prefix = `commerce:test:cms:${suffix}:`;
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
  }, 60000);
  afterAll(async () => {
    try {
      if (
        mongo?.db.databaseName === database &&
        database.startsWith("cms_test_")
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
  it("imports all legacy content, backfills only missing product metadata, and does not publish fictional endorsements", async () => {
    expect((await migration.run()).migrated).toBe(true);
    const p = await mongo.products.findOne({ _id: legacyId });
    expect(p).toMatchObject({
      name: "Preserved camera",
      stock: 7,
      images: [],
      description: "Saved description",
    });
    expect(p?.price.toString()).toBe("71000.00");
    expect(p?.features?.length).toBeGreaterThan(0);
    const content = (
      await request(app.getHttpServer()).get("/api/v1/content").expect(200)
    ).body;
    expect(content.banners).toHaveLength(3);
    expect(content.sections).toHaveLength(11);
    expect(content.brands.length).toBeGreaterThan(40);
    expect(content.blogs).toHaveLength(3);
    expect(content.videos).toHaveLength(3);
    expect(
      content.sections.some((s: { slug: string }) =>
        ["clients", "testimonials"].includes(s.slug),
      ),
    ).toBe(false);
    expect(
      (await owner.get("/api/v1/admin/sections").expect(200)).body,
    ).toHaveLength(13);
    expect(content.menus[0].items.length).toBeGreaterThan(5);
    expect(content.settings[0].codEnabled).toBe(false);
  });
  it("preserves edits and deliberate deletions on subsequent starts", async () => {
    const record = await mongo.db
      .collection("adminRecords")
      .findOne({ kind: "banners" });
    await owner
      .patch(`/api/v1/admin/banners/${record!._id}`)
      .send({ heading: "Saved administrator heading" })
      .expect(200);
    const blog = await mongo.db
      .collection("adminRecords")
      .findOne({ kind: "blogs" });
    await owner.delete(`/api/v1/admin/blogs/${blog!._id}`).expect(200);
    expect((await migration.run()).migrated).toBe(false);
    const content = (await request(app.getHttpServer()).get("/api/v1/content"))
      .body;
    expect(
      content.banners.some(
        (b: { heading: string }) => b.heading === "Saved administrator heading",
      ),
    ).toBe(true);
    expect(
      content.banners.find((b: { id: string }) => b.id === String(record!._id))
        .eyebrow,
    ).toBe(record!.data.eyebrow);
    expect(content.blogs).toHaveLength(2);
  });
  it.each(["blogs", "videos"])(
    "persists %s create, edit, visibility and delete through public APIs",
    async (kind) => {
      const input =
        kind === "blogs"
          ? {
              name: "CMS article",
              slug: "cms-article",
              content: "## Real content",
              excerpt: "Article excerpt",
            }
          : {
              name: "CMS video",
              url: "https://www.youtube.com/watch?v=vuLrTGTWGJ8",
              homepage: true,
              productSkus: ["MINE-A5"],
            };
      await other.post(`/api/v1/admin/${kind}`).send(input).expect(401);
      const created = (
        await owner.post(`/api/v1/admin/${kind}`).send(input).expect(201)
      ).body;
      expect(
        (await request(app.getHttpServer()).get("/api/v1/content")).body[
          kind
        ].some((r: { id: string }) => r.id === created.id),
      ).toBe(true);
      const edited = (
        await owner
          .patch(`/api/v1/admin/${kind}/${created.id}`)
          .send({ ...input, name: "Edited record", active: false })
          .expect(200)
      ).body;
      expect(edited.name).toBe("Edited record");
      expect(
        (await request(app.getHttpServer()).get("/api/v1/content")).body[
          kind
        ].some((r: { id: string }) => r.id === created.id),
      ).toBe(false);
      if (kind === "blogs")
        await request(app.getHttpServer())
          .get("/api/v1/content/blogs/cms-article")
          .expect(404);
      await owner.delete(`/api/v1/admin/${kind}/${created.id}`).expect(200);
      expect(
        await app.get(AdminService).records.findOne({ _id: created.id }),
      ).toBeNull();
    },
  );
  it("links the original About section to its page, tracks page changes and deletions, and preserves an explicit independent source", async () => {
    const publicContent = async () =>
      (
        await request(app.getHttpServer())
          .get("/api/v1/content?version=2")
          .expect(200)
      ).body;
    const about = (
      await owner.get("/api/v1/admin/pages").expect(200)
    ).body.find((p: { slug: string }) => p.slug === "about");
    const before = await publicContent();
    const section = before.sections.find(
      (s: { slug: string }) => s.slug === "about",
    );
    expect(section.sourcePageId).toBe(about.id);
    expect(section.content).toBe(about.content);
    // Reproduce the existing deployment, whose imported section predates linking.
    await mongo.db
      .collection("adminRecords")
      .updateOne({ _id: section.id }, { $unset: { "data.sourcePageId": "" } });
    await migration.run();
    expect(
      (await publicContent()).sections.find(
        (s: { id: string }) => s.id === section.id,
      ).sourcePageId,
    ).toBe(about.id);
    await owner
      .patch(`/api/v1/admin/pages/${about.id}`)
      .send({ content: "Saved canonical about content" })
      .expect(200);
    const updated = await publicContent();
    expect(updated.revision).not.toBe(before.revision);
    expect(
      updated.sections.find((s: { id: string }) => s.id === section.id).content,
    ).toBe("Saved canonical about content");
    await request(app.getHttpServer())
      .get("/api/v1/content/pages/about")
      .expect(200)
      .expect((r) =>
        expect(r.body.content).toBe("Saved canonical about content"),
      );
    await owner
      .patch(`/api/v1/admin/pages/${about.id}`)
      .send({ active: false })
      .expect(200);
    expect(
      (await publicContent()).sections.some(
        (s: { id: string }) => s.id === section.id,
      ),
    ).toBe(false);
    await request(app.getHttpServer())
      .get("/api/v1/content/pages/about")
      .expect(404);
    await owner
      .patch(`/api/v1/admin/pages/${about.id}`)
      .send({ active: true, content: "" })
      .expect(200);
    expect(
      (await publicContent()).sections.find(
        (s: { id: string }) => s.id === section.id,
      ).content,
    ).toBe("");
    await owner
      .patch(`/api/v1/admin/sections/${section.id}`)
      .send({ sourcePageId: randomUUID() })
      .expect(400);
    await owner
      .patch(`/api/v1/admin/sections/${section.id}`)
      .send({ sourcePageId: "", content: "Independent saved section" })
      .expect(200);
    await migration.run();
    expect(
      (await publicContent()).sections.find(
        (s: { id: string }) => s.id === section.id,
      ).sourcePageId,
    ).toBe("");
    await owner
      .patch(`/api/v1/admin/sections/${section.id}`)
      .send({ sourcePageId: about.id })
      .expect(200);
    const beforeDeletion = await publicContent();
    await owner.delete(`/api/v1/admin/pages/${about.id}`).expect(200);
    const afterDeletion = await publicContent();
    expect(afterDeletion.revision).not.toBe(beforeDeletion.revision);
    expect(
      afterDeletion.sections.some((s: { id: string }) => s.id === section.id),
    ).toBe(false);
    await migration.run();
    await request(app.getHttpServer())
      .get("/api/v1/content/pages/about")
      .expect(404);
    await owner
      .patch(`/api/v1/admin/sections/${section.id}`)
      .send({ sourcePageId: "", content: "Independent saved section" })
      .expect(200);
    await migration.run();
    expect(
      (await publicContent()).sections.find(
        (s: { id: string }) => s.id === section.id,
      ).content,
    ).toBe("Independent saved section");
  }, 120000);
  it("stores multipart media, verifies bytes, and serves full and ranged content", async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    );
    const uploaded = (
      await owner
        .post("/api/v1/admin/uploads/file")
        .attach("file", png, { filename: "test.png", contentType: "image/png" })
        .expect(201)
    ).body;
    const full = await request(app.getHttpServer())
      .get(`/api/v1/content/media/${uploaded.id}`)
      .expect(200);
    expect(full.body).toEqual(png);
    const part = await request(app.getHttpServer())
      .get(`/api/v1/content/media/${uploaded.id}`)
      .set("Range", "bytes=0-15")
      .expect(206);
    expect(part.headers["content-range"]).toBe(`bytes 0-15/${png.length}`);
    expect(part.body).toEqual(png.subarray(0, 16));
    await request(app.getHttpServer())
      .get(`/api/v1/content/media/${uploaded.id}`)
      .set("Range", "bytes=999-1000")
      .expect(416);
    await owner
      .post("/api/v1/admin/uploads/file")
      .attach("file", png, { filename: "fake.mp4", contentType: "video/mp4" })
      .expect(400);
  });
  it("assembles uploads larger than a proxy request limit, protects ownership, and rejects incomplete files", async () => {
    const size = 5 * 1024 * 1024,
      bytes = Buffer.alloc(size);
    bytes.write("ftyp", 4);
    bytes.write("isom", 8);
    const init = (
      await owner
        .post("/api/v1/admin/uploads/init")
        .send({ name: "large.mp4", mime: "video/mp4", size })
        .expect(201)
    ).body;
    await owner.post(`/api/v1/admin/uploads/${init.id}/complete`).expect(400);
    await other.post(`/api/v1/admin/uploads/${init.id}/complete`).expect(401);
    for (
      let offset = 0, index = 0;
      offset < size;
      offset += init.chunkSize, index++
    )
      await owner
        .post(`/api/v1/admin/uploads/${init.id}/chunks/${index}`)
        .attach("file", bytes.subarray(offset, offset + init.chunkSize), {
          filename: "part",
          contentType: "application/octet-stream",
        })
        .expect(201);
    const completed = (
      await owner.post(`/api/v1/admin/uploads/${init.id}/complete`).expect(201)
    ).body;
    const part = await request(app.getHttpServer())
      .get(`/api/v1/content/media/${completed.id}`)
      .set("Range", "bytes=0-31")
      .expect(206);
    expect(part.headers["content-type"]).toContain("video/mp4");
    expect(part.headers["content-length"]).toBe("32");
    expect(
      await app.get(AdminService).records.countDocuments({ kind: "upload" }),
    ).toBe(0);
  }, 300000);
});
