// Run with node --env-file=.env scripts/test-admin.cjs. Credentials are inherited, never printed.
const { spawnSync } = require("node:child_process");
const env = {
  ...process.env,
  TEST_MONGODB_URI: process.env.TEST_MONGODB_URI || process.env.MONGODB_URI,
  TEST_REDIS_URL: process.env.TEST_REDIS_URL || process.env.REDIS_URL,
  TEST_MONGODB_TRANSACTIONS: "true",
};
const result = spawnSync(
  process.execPath,
  [
    require.resolve("jest/bin/jest"),
    "--config",
    process.argv.includes("--all")
      ? "test/jest-integration.json"
      : "test/jest-admin.json",
    "--runInBand",
  ],
  { env, stdio: "inherit", windowsHide: true },
);
if (result.error)
  console.error(
    `Admin test runner failed (${result.error.code || result.error.name})`,
  );
process.exitCode = result.status ?? 1;
