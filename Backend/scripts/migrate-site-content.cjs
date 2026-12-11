// Import the archived storefront once, preserving current records and commercial data.
require("reflect-metadata");
const { ConfigService } = require("@nestjs/config");
const { validateEnvironment } = require("../dist/config/environment");
const {
  MongoDbService,
} = require("../dist/infrastructure/mongodb/mongodb.service");
const { setupMongoSchema } = require("../dist/infrastructure/mongodb/schema");
const { AdminService } = require("../dist/modules/admin/admin.service");
const { PasswordService } = require("../dist/modules/auth/password.service");
const {
  SiteContentMigration,
} = require("../dist/modules/admin/site-content.migration");
const {
  ProductCollectionsMigration,
} = require("../dist/modules/admin/product-collections.migration");
async function main() {
  const mongo = new MongoDbService(
    new ConfigService(validateEnvironment(process.env)),
  );
  try {
    await mongo.client.connect();
    await setupMongoSchema(mongo.db);
    const admin = new AdminService(mongo, new PasswordService());
    const site = new SiteContentMigration(admin);
    await site.run();
    await new ProductCollectionsMigration(admin, site).run();
    console.log(
      "Site content migration verified. Existing prices, stock and saved edits preserved.",
    );
  } finally {
    await mongo.client.close();
  }
}
main().catch((error) => {
  console.error(
    "Site content migration failed:",
    error.name,
    error.issues ?? error.message,
  );
  process.exitCode = 1;
});
