import { Db, Decimal128, Document } from 'mongodb';
import { accountSchemas, setupAccountIndexes } from '../../modules/account/account.schema';

const uuid = { bsonType: 'string', pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' };
const timestamp = { bsonType: 'date' };
const currency = { bsonType: 'string', pattern: '^[A-Z]{3}$' };
const money = { bsonType: 'decimal', minimum: Decimal128.fromString('0.00'), maximum: Decimal128.fromString('9999999999.99') };
const integer = (minimum: number) => ({ bsonType: ['int', 'long', 'double'], minimum, maximum: 2147483647, multipleOf: 1 });
const text = (maxLength: number) => ({ bsonType: 'string', minLength: 1, maxLength });
const times = { createdAt: timestamp, updatedAt: timestamp };
const seo = { bsonType: 'object', additionalProperties: false, properties: { title: { bsonType: 'string' }, description: { bsonType: 'string' }, keywords: { bsonType: 'string' }, image: { bsonType: 'string' }, canonical: { bsonType: 'string' } } };
const managed = { $jsonSchema: { bsonType: 'object', additionalProperties: false, required: ['_id', 'kind', 'data', 'createdAt', 'updatedAt'], properties: { _id: text(200), kind: text(100), data: { bsonType: 'object' }, ...times } } };

export const collectionSchemas: Record<string, Document> = {
  users: { $jsonSchema: {
    bsonType: 'object', additionalProperties: false,
    required: ['_id', 'email', 'passwordHash', 'name', 'role', 'disabledAt', 'createdAt', 'updatedAt'],
    properties: { _id: uuid, email: { ...text(254), pattern: '^[^A-Z\\s]+@[^A-Z\\s]+$' }, passwordHash: text(1024), name: text(100), role: { enum: ['CUSTOMER', 'ADMIN', 'SUPER_ADMIN', 'PRODUCT_MANAGER', 'ORDER_MANAGER', 'CONTENT_MANAGER'] }, disabledAt: { bsonType: ['date', 'null'] }, sessionVersion: integer(0), ...times },
  } },
  products: { $and: [{ $jsonSchema: {
    bsonType: 'object', additionalProperties: false,
    required: ['_id', 'sku', 'name', 'description', 'price', 'currency', 'stock', 'active', 'createdAt', 'updatedAt'],
    properties: { _id: uuid, sku: text(64), name: text(200), brand: text(100), description: { bsonType: ['string', 'null'] }, price: money,
      regularPrice: money, category: { ...text(100), pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' }, subcategory: { ...text(100), pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' }, availability: { enum: ['on-request', 'out-of-stock'] },
      status: {enum:['active','draft','inactive']}, relatedProductIds:{bsonType:'array',maxItems:30,uniqueItems:true,items:uuid},
      images: { bsonType: 'array', maxItems: 20, items: { ...text(500), pattern: '^/[^/\\\\]' } },
      videos: { bsonType: 'array', maxItems: 30, items: { bsonType: 'object', additionalProperties: false, required: ['title', 'url', 'thumbnail', 'source'], properties: { title: text(200), url: text(1000), thumbnail: { bsonType: 'string' }, source: { bsonType: 'string' } } } },
      features: { bsonType: 'array', maxItems: 40, items: text(500) },
      specifications: { bsonType: 'array', maxItems: 40, items: { bsonType: 'object', additionalProperties: false, required: ['label', 'value'], properties: { label: text(100), value: text(2000) } } },
      useCases: { bsonType: 'array', maxItems: 20, items: { bsonType: 'object', additionalProperties: false, required: ['title', 'description'], properties: { title: text(200), description: text(2000) } } },
      faqs: { bsonType: 'array', maxItems: 40, items: { bsonType: 'object', additionalProperties: false, required: ['question', 'answer'], properties: { question: text(300), answer: text(3000) } } },
      accessories: { bsonType: 'array', maxItems: 40, items: text(300) },
      manufacturerUrl: { ...text(500), pattern: '^https://' },
      slug: text(150), shortDescription: { bsonType: 'string', maxLength: 1000 },
      tags: { bsonType: 'array', maxItems: 50, items: text(200) }, flags: { bsonType: 'array', maxItems: 4, items: { enum: ['featured', 'trending', 'new-arrival', 'best-seller'] } },
      lowStockThreshold: integer(0), dimensions: { bsonType: 'string', maxLength: 200 }, weight: { bsonType: 'string', maxLength: 100 }, material: { bsonType: 'string', maxLength: 200 }, seo,
      variants: { bsonType: 'array', maxItems: 100, items: { bsonType: 'object', additionalProperties: false, required: ['id', 'name', 'sku', 'stock', 'attributes'], properties: { id: uuid, name: text(200), sku: text(64), stock: integer(0), attributes: { bsonType: 'array', maxItems: 20, items: { bsonType: 'object', additionalProperties: false, required: ['name', 'value'], properties: { name: text(200), value: text(200) } } } } } },
      currency, stock: integer(0), active: { bsonType: 'bool' }, ...times },
  } }, { $expr: { $eq: ['$price', { $round: ['$price', 2] }] } }] },
  orders: { $and: [{ $jsonSchema: {
    bsonType: 'object', additionalProperties: false,
    required: ['_id', 'userId', 'status', 'total', 'currency', 'idempotencyKey', 'createdAt', 'updatedAt'],
    properties: { _id: uuid, userId: uuid, status: { enum: ['PENDING', 'PAID', 'FULFILLED', 'CANCELLED'] }, total: money, currency, idempotencyKey: text(128), requestHash: text(64),
      address: { bsonType: 'object', additionalProperties: false, required: ['name', 'phone', 'line1', 'city', 'region', 'postalCode', 'country'], properties: { name: text(100), phone: text(30), line1: text(300), line2: { bsonType: 'string', maxLength: 300 }, city: text(100), region: text(100), postalCode: text(20), country: text(2) } },
      shippingMethod: text(100), paymentMethod: { enum: ['COD'] }, fulfillmentStatus: { enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] }, inventoryReserved: { bsonType: 'bool' }, couponId: uuid,
      totals: { bsonType: 'object', additionalProperties: false, required: ['subtotal', 'discount', 'tax', 'shipping'], properties: Object.fromEntries(['subtotal', 'discount', 'tax', 'shipping'].map(k => [k, { bsonType: 'string', pattern: '^\\d+\\.\\d{2}$' }])) }, ...times },
  } }, { $expr: { $eq: ['$total', { $round: ['$total', 2] }] } }] },
  orderItems: { $and: [{ $jsonSchema: {
    bsonType: 'object', additionalProperties: false,
    required: ['_id', 'orderId', 'productId', 'quantity', 'unitPrice', 'sku', 'name'],
    properties: { _id: uuid, orderId: uuid, productId: uuid, quantity: integer(1), unitPrice: money, sku: text(64), name: text(200), variantId: uuid, variantName: text(200) },
  } }, { $expr: { $eq: ['$unitPrice', { $round: ['$unitPrice', 2] }] } }] },
  ...accountSchemas,
  adminRecords: managed,
  activityLogs: managed,
  notifications: managed,
  inventoryTransactions: managed,
  adminLocks: { $jsonSchema: { bsonType: 'object', additionalProperties: false, required: ['_id', 'revision'], properties: { _id: text(200), revision: integer(0) } } },
  media: { $jsonSchema: { bsonType: 'object', additionalProperties: false, required: ['_id', 'name', 'mime', 'createdAt'], oneOf: [{required: ['bytes']}, {required: ['gridFsId', 'size']}], properties: { _id: uuid, name: text(200), mime: { enum: ['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm'] }, bytes: { bsonType: 'binData' }, gridFsId: {bsonType: 'objectId'}, size: integer(1), createdAt: timestamp } } },
};

// Deployment step: application startup never modifies schema.
export async function setupMongoSchema(db: Db): Promise<void> {
  for (const [name, validator] of Object.entries(collectionSchemas)) {
    if (await db.listCollections({ name }, { nameOnly: true }).hasNext()) {
      await db.command({ collMod: name, validator, validationLevel: 'strict', validationAction: 'error' });
    } else {
      await db.createCollection(name, { validator, validationLevel: 'strict', validationAction: 'error' });
    }
  }
  await db.collection('users').createIndex({ email: 1 }, { unique: true, name: 'users_email_unique' });
  await db.collection('products').createIndexes([
    { key: { sku: 1 }, unique: true, name: 'products_sku_unique' },
    { key: { active: 1, createdAt: -1, _id: -1 }, name: 'products_catalog' },
  ]);
  await db.collection('orders').createIndexes([
    { key: { idempotencyKey: 1 }, unique: true, name: 'orders_idempotency_unique' },
    { key: { userId: 1, createdAt: -1 }, name: 'orders_user_history' },
    { key: { status: 1, createdAt: -1 }, name: 'orders_status' },
  ]);
  await db.collection('orderItems').createIndexes([
    { key: { orderId: 1, productId: 1 }, unique: true, name: 'order_items_order_product_unique' },
    { key: { productId: 1 }, name: 'order_items_product' },
  ]);
  await setupAccountIndexes(db);
  await db.collection('products').createIndex({ slug: 1 }, { unique: true, name: 'products_slug_unique', partialFilterExpression: { slug: { $type: 'string' } } });
  await db.collection('adminRecords').createIndexes([
    {key:{'data.expiresAt':1},name:'temporary_upload_expiry',expireAfterSeconds:0,partialFilterExpression:{kind:'upload'}},
    { key: { kind: 1, 'data.slug': 1 }, unique: true, name: 'records_slug_unique', partialFilterExpression: { 'data.slug': { $type: 'string' } } },
    { key: { kind: 1, 'data.code': 1 }, unique: true, name: 'records_code_unique', partialFilterExpression: { 'data.code': { $type: 'string' } } },
    { key: { kind: 1, 'data.name': 1 }, unique: true, name: 'roles_name_unique', partialFilterExpression: { kind: 'roles' } },
    { key: { kind: 1, 'data.sortOrder': 1 }, name: 'records_order' },
    { key: { kind: 1, 'data.productId': 1, 'data.userId': 1 }, unique: true, name: 'reviews_customer_product_unique', partialFilterExpression: { kind: 'reviews' } },
  ]);
  for (const name of ['activityLogs', 'notifications', 'inventoryTransactions']) await db.collection(name).createIndex({ createdAt: -1, _id: -1 }, { name: 'admin_history' });
}
