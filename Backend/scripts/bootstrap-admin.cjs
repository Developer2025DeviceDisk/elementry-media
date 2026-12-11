const { MongoClient } = require("mongodb");
const { randomUUID } = require("node:crypto");
const { validateEnvironment } = require("../dist/config/environment");
const { PasswordService } = require("../dist/modules/auth/password.service");
async function main() {
  const env = validateEnvironment(process.env);
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Set ADMIN_BOOTSTRAP_EMAIL to the intended owner account");
  const client = new MongoClient(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  try {
    await client.connect();
    const db = client.db(env.MONGODB_DATABASE);
    const users = db.collection("users");
    const existing = await users.findOne({ email });
    const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
    const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim();
    if (existing && !process.argv.includes("--promote-existing"))
      throw new Error(
        "Account exists; use --promote-existing only for the owner account you intend to grant full access",
      );
    if (existing?.disabledAt)
      throw new Error("Reactivate the owner account before granting access");
    if (
      !existing &&
      (!name ||
        name.length > 100 ||
        !password ||
        password.length < 12 ||
        password.length > 128)
    )
      throw new Error(
        "New accounts require ADMIN_BOOTSTRAP_NAME and ADMIN_BOOTSTRAP_PASSWORD (12-128 characters)",
      );
    const passwordHash = !existing
      ? await new PasswordService().hash(password)
      : undefined;
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const id = existing?._id || randomUUID();
        if (existing)
          await users.updateOne(
            { _id: id },
            {
              $set: { role: "SUPER_ADMIN", updatedAt: now },
              $inc: { sessionVersion: 1 },
            },
            { session },
          );
        else
          await users.insertOne(
            {
              _id: id,
              email,
              name,
              passwordHash,
              role: "SUPER_ADMIN",
              disabledAt: null,
              createdAt: now,
              updatedAt: now,
            },
            { session },
          );
        await db
          .collection("activityLogs")
          .insertOne(
            {
              _id: randomUUID(),
              kind: "activity",
              data: {
                actorId: "bootstrap",
                actorName: "Owner setup",
                action: "admin.bootstrap",
                targetId: id,
              },
              createdAt: now,
              updatedAt: now,
            },
            { session },
          );
      });
    } finally {
      await session.endSession();
    }
    console.log(
      "Super Admin access configured. Sign in again at /admin/login.",
    );
  } finally {
    await client.close();
  }
}
main().catch((error) => {
  console.error(
    error instanceof Error && error.name === "Error"
      ? error.message
      : "Owner setup failed; check configuration and uniqueness constraints.",
  );
  process.exitCode = 1;
});
