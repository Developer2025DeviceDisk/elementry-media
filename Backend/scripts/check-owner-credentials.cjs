// Read-only verification. Never print the credential file, password, URI or hashes.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { ConfigService } = require('@nestjs/config');
const { validateEnvironment } = require('../dist/config/environment');
const { MongoDbService } = require('../dist/infrastructure/mongodb/mongodb.service');
const { AuthService } = require('../dist/modules/auth/auth.service');
const { PasswordService } = require('../dist/modules/auth/password.service');
async function main() {
  const source = readFileSync(resolve(__dirname, '../.admin-credentials.txt'), 'utf8');
  const email = source.match(/^\s*(?:email|username)\s*[:=]\s*(\S+)\s*$/im)?.[1];
  const password = source.match(/^\s*password\s*[:=]\s*(.+?)\s*$/im)?.[1];
  if (!email || !password) throw new Error('Credentials file format was not recognized');
  const mongo = new MongoDbService(new ConfigService(validateEnvironment(process.env)));
  try {
    await mongo.client.connect();
    const auth = new AuthService(mongo, new PasswordService());
    const user = await auth.adminLogin({ email, password });
    if (user.role === 'CUSTOMER') throw new Error('Owner account lacks staff access');
    let denied = false;
    try { await auth.login({ email, password }); } catch (e) { if (e.getStatus?.() === 401) denied = true; else throw e; }
    if (!denied) throw new Error('Staff credentials accepted by customer sign-in');
    console.log('PASS: configured owner credentials authenticate for admin only; application records unchanged.');
  } finally { await mongo.client.close(); }
}
main().catch(() => { console.error('Owner credential check failed; verify the saved credentials and database connection.'); process.exitCode = 1; });
