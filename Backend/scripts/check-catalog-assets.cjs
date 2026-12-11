// Read-only check of published product images and legacy frontend fallback assets.
const { MongoClient } = require('mongodb');
const { existsSync, readFileSync } = require('node:fs');
const { resolve, sep } = require('node:path');
const { validateEnvironment } = require('../dist/config/environment');
async function main() {
  const env = validateEnvironment(process.env);
  const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const root = resolve(__dirname, '../../Frontend/public');
  const failures = [];
  let checked = 0;
  try {
    await client.connect();
    const db = client.db(env.MONGODB_DATABASE);
    const products = await db.collection('products').find({ active: true }, { projection: { sku: 1, images: 1 } }).toArray();
    const legacy = JSON.parse(readFileSync(resolve(__dirname, '../../Frontend/src/lib/constants/catalog-content.json'), 'utf8'));
    for (const p of products) {
      const images = p.images?.length ? p.images : legacy[p.sku]?.images ?? [];
      for (const image of images) {
        checked++;
        if (/^\/media\/[a-f0-9-]{36}$/i.test(image)) {
          if (!await db.collection('media').findOne({ _id: image.split('/').at(-1) }, { projection: { _id: 1 } })) failures.push(image);
        } else {
          const path = resolve(root, '.' + image);
          if (!image.startsWith('/') || !path.startsWith(root + sep) || !existsSync(path)) failures.push(image);
        }
      }
    }
    // Also validate all checked-in fallback product photos, including non-published SKUs.
    const fallback = [...new Set(Object.values(legacy).flatMap(p => p.images ?? []))];
    for (const image of fallback) if (!existsSync(resolve(root, '.' + image))) failures.push(image);
    console.log(JSON.stringify({ activeProducts: products.length, publishedImagesChecked: checked, fallbackImagesChecked: fallback.length, missingImages: [...new Set(failures)] }, null, 2));
    if (failures.length) process.exitCode = 1;
  } finally { await client.close(); }
}
main().catch(() => { console.error('Catalog asset check failed; verify database connectivity.'); process.exitCode = 1; });
