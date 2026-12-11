// Run only when integration/browser runners are stopped. Never drops a nonempty DB.
// Default is read-only; --execute removes only schemas left by these exact test names.
const { MongoClient } = require('mongodb');
const { validateEnvironment } = require('../dist/config/environment');
const generatedName = /^(?:elementry_test_[a-f0-9]{16}|elementry_test_import_[a-f0-9]{8}|account_test_[a-f0-9]{16}|admin_test_[a-f0-9]{16}|browser_test_[a-f0-9]{16})$/;
async function main() {
  const env = validateEnvironment(process.env);
  const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, maxPoolSize: 10 });
  let removed = 0;
  try {
    await client.connect();
    const { databases } = await client.db('admin').admin().listDatabases({ nameOnly: true });
    const candidates = databases.map(d => d.name).filter(name => generatedName.test(name) && name !== env.MONGODB_DATABASE && name !== process.env.TEST_MONGODB_DATABASE);
    const empty = [];
    for (const name of candidates) {
      const db = client.db(name);
      const collections = await db.listCollections({}, { nameOnly: true }).toArray();
      const records = await Promise.all(collections.map(c => db.collection(c.name).findOne({}, { projection: { _id: 1 } })));
      if (records.some(Boolean)) continue;
      empty.push(name);
      if (process.argv.includes('--execute')) {
        // Repeat the data check immediately before dropping the exact verified target.
        for (const c of await db.listCollections({}, { nameOnly: true }).toArray())
          if (await db.collection(c.name).findOne({}, { projection: { _id: 1 } })) throw new Error('Test database became nonempty; cleanup stopped');
        if (!generatedName.test(db.databaseName) || db.databaseName !== name) throw new Error('Invalid cleanup target');
        await db.dropDatabase();
        removed++;
      }
    }
    console.log(JSON.stringify({ matchingTestDatabases: candidates.length, emptyTestDatabases: empty.length, removed, preservedNonempty: candidates.length - empty.length }, null, 2));
  } finally { await client.close(); }
}
main().catch(() => { console.error('Empty test database cleanup failed; no application database was targeted.'); process.exitCode = 1; });
