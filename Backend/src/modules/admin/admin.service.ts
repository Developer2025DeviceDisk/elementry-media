import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ClientSession, Document, Filter } from "mongodb";
import { publishedProducts } from "../products/product-visibility";
import {categorySlugs} from '../products/category-tree';
import Decimal from "decimal.js";
import { z } from "zod";
import { AuthenticatedUser } from "../../common/security/access";
import { MongoDbService } from "../../infrastructure/mongodb/mongodb.service";
import { ProductDocument, Role } from "../../infrastructure/mongodb/models";
import {
  moneyToDecimal,
  serializeMoney,
} from "../../infrastructure/mongodb/money";
import { PasswordService } from "../auth/password.service";
import {
  defaultPermissions,
  listQuerySchema,
  parse,
  Permission,
  productSchema,
  Resource,
  resourceSchemas,
} from "./admin.schemas";

export interface ManagedRecord extends Document {
  _id: string;
  kind: string;
  data: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
export const recordView = (r: ManagedRecord) => ({
  id: r._id,
  ...r.data,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});
export function productView(p: ProductDocument) {
  const { _id, price, regularPrice, ...fields } = p;
  return {
    id: _id,
    ...fields,
    status: fields.status ?? (fields.active ? "active" : "inactive"),
    price: serializeMoney(price),
    ...(regularPrice ? { regularPrice: serializeMoney(regularPrice) } : {}),
  };
}
const literal = (q: string) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

@Injectable()
export class AdminService {
  constructor(
    readonly mongo: MongoDbService,
    private readonly passwords: PasswordService,
  ) {}
  get records() {
    return this.mongo.db.collection<ManagedRecord>("adminRecords");
  }
  async authorize(
    user: AuthenticatedUser,
    permission: Permission | "admins" | "roles",
  ) {
    if (user.role === Role.SUPER_ADMIN) return;
    if (["admins", "roles"].includes(permission) || user.role === Role.CUSTOMER)
      throw new ForbiddenException("Insufficient permissions");
    const policy = await this.records.findOne({
      kind: "roles",
      "data.name": user.role,
    });
    const allowed =
      (policy?.data.permissions as string[] | undefined) ??
      defaultPermissions[user.role] ??
      [];
    if (!allowed.includes(permission))
      throw new ForbiddenException("Insufficient permissions");
  }
  async access(user: AuthenticatedUser) {
    const policy = await this.records.findOne({
      kind: "roles",
      "data.name": user.role,
    });
    return {
      role: user.role,
      permissions:
        user.role === Role.SUPER_ADMIN
          ? [
              ...Object.keys(resourceSchemas),
              "dashboard",
              "products",
              "orders",
              "customers",
              "inventory",
              "reviews",
              "reports",
              "activity",
              "notifications",
              "admins",
            ]
          : (policy?.data.permissions ?? defaultPermissions[user.role] ?? []),
    };
  }
  async transaction<T>(action: (session: ClientSession) => Promise<T>) {
    const session = this.mongo.client.startSession();
    try {
      return (await session.withTransaction(() => action(session)))!;
    } finally {
      await session.endSession();
    }
  }
  async audit(
    user: AuthenticatedUser,
    action: string,
    targetId: string,
    session: ClientSession,
    details: Record<string, unknown> = {},
  ) {
    await this.mongo.db.collection<ManagedRecord>("activityLogs").insertOne(
      {
        _id: randomUUID(),
        kind: "activity",
        data: {
          actorId: user.id,
          actorName: user.name,
          action,
          targetId,
          ...details,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      { session },
    );
  }
  async notify(
    type: string,
    targetId: string,
    message: string,
    session?: ClientSession,
  ) {
    await this.mongo.db.collection<ManagedRecord>("notifications").insertOne(
      {
        _id: randomUUID(),
        kind: type,
        data: { targetId, message, read: false },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      { session },
    );
  }
  async listProducts(user: AuthenticatedUser, input: unknown) {
    await this.authorize(user, "products");
    const q = parse(listQuerySchema, input);
    const filter: Filter<ProductDocument> = q.q
      ? {
          $or: ["name", "sku", "brand"].map((key) => ({
            [key]: { $regex: literal(q.q!), $options: "i" },
          })),
        }
      : {};
    if (q.status === "active") Object.assign(filter, publishedProducts);
    if (q.status === "draft") filter.status = "draft";
    if (q.status === "inactive") {
      filter.active = false;
      filter.status = { $ne: "draft" };
    }
    if (q.status === "out-of-stock")
      filter.$and = [{ $or: [{ stock: 0 }, { availability: "out-of-stock" }] }];
    if (q.category) {
      const names = await categorySlugs(this.mongo.db, q.category);
      filter.$and = [
        ...(filter.$and ?? []),
        {
          $or: [{ category: { $in: names } }, { subcategory: { $in: names } }],
        },
      ];
    }
    if (q.brand) filter.brand = q.brand;
    if (q.status === "low-stock")
      filter.$expr = {
        $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }],
      };
    const sort: Record<string, 1 | -1> =
      q.sort === "price-asc"
        ? { price: 1, _id: 1 }
        : q.sort === "price-desc"
          ? { price: -1, _id: 1 }
          : q.sort === "name"
            ? { name: 1, _id: 1 }
            : q.sort === "stock"
              ? { stock: 1, _id: 1 }
              : { createdAt: q.sort === "oldest" ? 1 : -1, _id: 1 };
    const [data, total] = await Promise.all([
      this.mongo.products
        .find(filter)
        .sort(sort)
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      this.mongo.products.countDocuments(filter),
    ]);
    return { data: data.map(productView), total, page: q.page, limit: q.limit };
  }
  async product(user: AuthenticatedUser, id: string) {
    await this.authorize(user, "products");
    const product = await this.mongo.products.findOne({ _id: id });
    if (!product) throw new NotFoundException("Product not found");
    return productView(product);
  }
  async productOptions(user: AuthenticatedUser) {
    await this.authorize(user, "products");
    const records = await this.records
      .find({ kind: { $in: ["categories", "brands"] } })
      .sort({ "data.sortOrder": 1, _id: 1 })
      .toArray();
    return {
      categories: records
        .filter((r) => r.kind === "categories")
        .map(recordView),
      brands: records.filter((r) => r.kind === "brands").map(recordView),
    };
  }
  async productLookup(user: AuthenticatedUser, input: unknown) {
    await this.authorize(user, "products");
    const { ids } = parse(
      z
        .object({
          ids: z
            .string()
            .max(2000)
            .transform((s) => s.split(","))
            .pipe(z.array(z.string().uuid()).min(1).max(30)),
        })
        .strict(),
      input,
    );
    return (
      await this.mongo.products.find({ _id: { $in: ids } }).toArray()
    ).map(productView);
  }
  async bulkProducts(user: AuthenticatedUser, input: unknown) {
    await this.authorize(user, "products");
    const dto = parse(
      z
        .object({
          ids: z
            .array(z.string().uuid())
            .min(1)
            .max(100)
            .refine((ids) => new Set(ids).size === ids.length),
          action: z.enum(["active", "draft", "inactive", "delete"]),
        })
        .strict(),
      input,
    );
    return this.transaction(async (session) => {
      if (
        (await this.mongo.products.countDocuments(
          { _id: { $in: dto.ids } },
          { session },
        )) !== dto.ids.length
      )
        throw new NotFoundException(
          "A selected product no longer exists; refresh the list",
        );
      if (dto.action === "delete") {
        if (
          await this.mongo.orderItems.findOne(
            { productId: { $in: dto.ids } },
            { session },
          )
        )
          throw new ConflictException(
            "A selected product has order history. No products were deleted; deactivate it instead.",
          );
        await this.mongo.products.deleteMany(
          { _id: { $in: dto.ids } },
          { session },
        );
        await this.removeProductReferences(dto.ids, session);
      } else
        await this.mongo.products.updateMany(
          { _id: { $in: dto.ids } },
          {
            $set: {
              status: dto.action,
              active: dto.action === "active",
              updatedAt: new Date(),
            },
          },
          { session },
        );
      await this.audit(
        user,
        `products.bulk-${dto.action}`,
        "products",
        session,
        { productIds: dto.ids, count: dto.ids.length },
      );
      return { count: dto.ids.length, action: dto.action };
    });
  }
  private async removeProductReferences(ids: string[], session: ClientSession) {
    await this.mongo.products.updateMany(
      { relatedProductIds: { $in: ids } },
      {
        $pull: { relatedProductIds: { $in: ids } },
        $set: { updatedAt: new Date() },
      },
      { session },
    );
    await this.records.updateMany(
      { kind: "sections", "data.productIds": { $in: ids } },
      [
        {
          $set: {
            "data.productIds": {
              $filter: {
                input: "$data.productIds",
                as: "id",
                cond: { $not: [{ $in: ["$$id", ids] }] },
              },
            },
            updatedAt: new Date(),
          },
        },
      ],
      { session },
    );
  }
  async saveProduct(
    user: AuthenticatedUser,
    input: unknown,
    id?: string,
    expectedVersion?: string,
  ) {
    await this.authorize(user, "products");
    return this.transaction(async (session) => {
      const previous = id
        ? await this.mongo.products.findOne({ _id: id }, { session })
        : null;
      if (id && !previous) throw new NotFoundException("Product not found");
      if (
        previous &&
        expectedVersion &&
        previous.updatedAt.toISOString() !== expectedVersion
      )
        throw new ConflictException(
          "This product changed after you opened it. Reload the editor before saving.",
        );
      // PATCH preserves all fields not submitted by older product forms.
      const old = previous ? productView(previous) : {};
      const {
        id: _id,
        createdAt,
        updatedAt,
        ...existing
      } = old as Record<string, unknown>;
      const supplied = parse(z.record(z.string(), z.unknown()), input);
      if (Object.hasOwn(supplied, "active"))
        parse(z.boolean(), supplied.active);
      const merged: Record<string, unknown> = {
        ...existing,
        description: existing.description ?? "",
        ...supplied,
      };
      merged.status = Object.hasOwn(supplied, "status")
        ? supplied.status
        : Object.hasOwn(supplied, "active")
          ? supplied.active
            ? "active"
            : "inactive"
          : (existing.status ??
            (existing.active === false ? "inactive" : "active"));
      merged.active = merged.status === "active";
      if (
        Object.hasOwn(supplied, "category") &&
        !Object.hasOwn(supplied, "subcategory") &&
        supplied.category !== existing.category
      )
        delete merged.subcategory;
      for (const key of [
        "slug",
        "category",
        "subcategory",
        "brand",
        "regularPrice",
        "availability",
        "manufacturerUrl",
      ])
        if (merged[key] === "" || merged[key] === null) delete merged[key];
      const values = parse(productSchema, merged);
      if (values.subcategory) {
        const categories = await this.records
          .find({ kind: "categories" }, { session })
          .toArray();
        let child = categories.find((r) => r.data.slug === values.subcategory);
        const root = categories.find((r) => r.data.slug === values.category);
        if (!child || !root || child._id === root._id)
          throw new BadRequestException(
            "Choose a subcategory belonging to the selected category",
          );
        const visited = new Set<string>();
        while (child && child._id !== root._id && !visited.has(child._id)) {
          visited.add(child._id);
          child = categories.find((r) => r._id === child!.data.parentId);
        }
        if (child?._id !== root._id)
          throw new BadRequestException(
            "Subcategory must belong to the selected category",
          );
      }
      if (
        values.category &&
        values.category !== previous?.category &&
        !(await this.records.findOne(
          { kind: "categories", "data.slug": values.category },
          { session },
        ))
      )
        throw new BadRequestException("Choose an existing category");
      if (values.relatedProductIds?.includes(id ?? ""))
        throw new BadRequestException("A product cannot be related to itself");
      if (
        values.relatedProductIds?.length &&
        (await this.mongo.products.countDocuments(
          { _id: { $in: values.relatedProductIds } },
          { session },
        )) !== values.relatedProductIds.length
      )
        throw new BadRequestException(
          "A selected related product no longer exists",
        );
      const stock = values.variants?.length
        ? values.variants.reduce((sum, v) => sum + v.stock, 0)
        : values.stock;
      if (stock > 2147483647)
        throw new BadRequestException("Total variant stock is too large");
      const now = new Date();
      const product: ProductDocument = {
        ...values,
        _id: id ?? randomUUID(),
        price: moneyToDecimal(values.price),
        ...(values.regularPrice
          ? { regularPrice: moneyToDecimal(values.regularPrice) }
          : { regularPrice: undefined }),
        stock,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      // The driver omits undefined fields with ignoreUndefined; remove explicitly for strict validators.
      if (!product.regularPrice) delete product.regularPrice;
      await this.mongo.products.replaceOne({ _id: product._id }, product, {
        upsert: !id,
        session,
      });
      if (
        !previous ||
        previous.stock !== stock ||
        JSON.stringify(previous.variants) !== JSON.stringify(product.variants)
      )
        await this.movement(
          user,
          product._id,
          previous?.stock ?? 0,
          stock,
          "Product saved",
          session,
        );
      await this.audit(
        user,
        id ? "product.updated" : "product.created",
        product._id,
        session,
      );
      return productView(product);
    });
  }
  async deleteProduct(user: AuthenticatedUser, id: string) {
    await this.authorize(user, "products");
    return this.transaction(async (session) => {
      if (await this.mongo.orderItems.findOne({ productId: id }, { session }))
        throw new ConflictException(
          "Product has order history; disable its visibility instead",
        );
      if (
        !(await this.mongo.products.deleteOne({ _id: id }, { session }))
          .deletedCount
      )
        throw new NotFoundException("Product not found");
      await this.audit(user, "product.deleted", id, session);
      await this.removeProductReferences([id], session);
      return { deleted: true };
    });
  }
  async movement(
    user: AuthenticatedUser,
    productId: string,
    before: number,
    after: number,
    reason: string,
    session: ClientSession,
  ) {
    await this.mongo.db
      .collection<ManagedRecord>("inventoryTransactions")
      .insertOne(
        {
          _id: randomUUID(),
          kind: "stock",
          data: {
            actorId: user.id,
            productId,
            before,
            after,
            change: after - before,
            reason,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        { session },
      );
    const product = await this.mongo.products.findOne(
      { _id: productId },
      { session },
    );
    if (product && after <= (product.lowStockThreshold ?? 5))
      await this.notify(
        "low-stock",
        productId,
        `${product.name}: ${after} units available`,
        session,
      );
  }
  async inventory(user: AuthenticatedUser, id: string, input: unknown) {
    await this.authorize(user, "inventory");
    const dto = parse(
      z
        .object({
          stock: z.number().int().min(0).max(2147483647),
          variantId: z.string().uuid().optional(),
          reason: z
            .string()
            .trim()
            .min(1)
            .max(500)
            .default("Manual stock adjustment"),
        })
        .strict(),
      input,
    );
    return this.transaction(async (session) => {
      const p = await this.mongo.products.findOne({ _id: id }, { session });
      if (!p) throw new NotFoundException("Product not found");
      const before = p.stock;
      if (p.variants?.length) {
        if (!dto.variantId || !p.variants.some((v) => v.id === dto.variantId))
          throw new BadRequestException("Select a valid product variation");
        p.variants = p.variants.map((v) =>
          v.id === dto.variantId ? { ...v, stock: dto.stock } : v,
        );
        p.stock = p.variants.reduce((sum, v) => sum + v.stock, 0);
      } else {
        if (dto.variantId)
          throw new BadRequestException("Product has no variations");
        p.stock = dto.stock;
      }
      if (p.stock > 2147483647)
        throw new BadRequestException("Total variant stock is too large");
      p.updatedAt = new Date();
      await this.mongo.products.replaceOne({ _id: id }, p, { session });
      await this.movement(user, id, before, p.stock, dto.reason, session);
      await this.audit(user, "inventory.updated", id, session, {
        variantId: dto.variantId ?? "",
        reason: dto.reason,
      });
      return productView(p);
    });
  }
  async listRecords(user: AuthenticatedUser, kind: Resource) {
    await this.authorize(user, kind as Permission | "roles");
    return (
      await this.records
        .find({ kind })
        .sort({ "data.sortOrder": 1, createdAt: -1, _id: 1 })
        .limit(2000)
        .toArray()
    ).map(recordView);
  }
  async saveRecord(
    user: AuthenticatedUser,
    kind: Resource,
    input: unknown,
    id?: string,
  ) {
    await this.authorize(user, kind as Permission | "roles");
    const supplied = parse(z.record(z.string(), z.unknown()), input);
    if (kind === "settings" && id && id !== "site")
      throw new BadRequestException("Use the site settings record");
    return this.transaction(async (session) => {
      const targetId = kind === "settings" ? "site" : (id ?? randomUUID());
      const old = await this.records.findOne(
        { _id: targetId, kind },
        { session },
      );
      if (id && !old && kind !== "settings")
        throw new NotFoundException("Record not found");
      // Older editors may omit newer CMS fields. Preserve them unless explicitly
      // supplied, while retaining strict validation of the resulting record.
      const existing = { ...old?.data };
      if (kind === "coupons") delete existing.used;
      const data = parse(resourceSchemas[kind], {
        ...existing,
        ...supplied,
      }) as Record<string, unknown>;
      if (
        kind === "sections" &&
        data.sourcePageId &&
        !(await this.records.findOne(
          { _id: String(data.sourcePageId), kind: "pages" },
          { session },
        ))
      )
        throw new BadRequestException("Choose an existing page as the content source");
      if (
        old &&
        kind === "categories" &&
        old.data.slug !== data.slug &&
        (await this.mongo.products.findOne(
          {
            $or: [
              { category: String(old.data.slug) },
              { subcategory: String(old.data.slug) },
            ],
          },
          { session },
        ))
      )
        throw new ConflictException(
          "Reassign products before changing this category URL slug",
        );
      if (
        old &&
        kind === "brands" &&
        old.data.name !== data.name &&
        (await this.mongo.products.findOne(
          { brand: String(old.data.name) },
          { session },
        ))
      )
        throw new ConflictException(
          "Reassign products before changing this brand name",
        );
      if (kind === "categories" && data.parentId) {
        let parent = String(data.parentId);
        const visited = new Set([targetId]);
        while (parent) {
          if (visited.has(parent))
            throw new BadRequestException(
              "Category hierarchy cannot contain a cycle",
            );
          visited.add(parent);
          const p = await this.records.findOne(
            { _id: parent, kind },
            { session },
          );
          if (!p) throw new BadRequestException("Parent category not found");
          parent = String(p.data.parentId ?? "");
        }
      }
      if (kind === "coupons" && old) data.used = old.data.used ?? 0;
      const record: ManagedRecord = {
        _id: targetId,
        kind,
        data,
        createdAt: old?.createdAt ?? new Date(),
        updatedAt: new Date(),
      };
      await this.records.replaceOne({ _id: targetId }, record, {
        upsert: !old,
        session,
      });
      if ((kind === "banners" || kind === "sections") && data.active === true)
        await this.records.updateOne(
          { _id: "homepage-state" },
          {
            $set: {
              kind: "state",
              data: { managed: true },
              updatedAt: new Date(),
            },
            $setOnInsert: { createdAt: new Date() },
          },
          { upsert: true, session },
        );
      await this.audit(
        user,
        `${kind}.${old ? "updated" : "created"}`,
        targetId,
        session,
      );
      return recordView(record);
    });
  }
  async deleteRecord(user: AuthenticatedUser, kind: Resource, id: string) {
    await this.authorize(user, kind as Permission | "roles");
    if (kind === "settings")
      throw new BadRequestException("Site settings cannot be deleted");
    return this.transaction(async (session) => {
      const record = await this.records.findOne({ _id: id, kind }, { session });
      if (!record) throw new NotFoundException("Record not found");
      if (
        kind === "categories" &&
        ((await this.records.findOne(
          { kind, "data.parentId": id },
          { session },
        )) ||
          (await this.mongo.products.findOne(
            {
              $or: [
                { category: String(record.data.slug) },
                { subcategory: String(record.data.slug) },
              ],
            },
            { session },
          )))
      )
        throw new ConflictException(
          "Reassign subcategories and products before deleting this category",
        );
      if (
        kind === "brands" &&
        (await this.mongo.products.findOne(
          { brand: String(record.data.name) },
          { session },
        ))
      )
        throw new ConflictException(
          "Reassign products before deleting this brand",
        );
      await this.records.deleteOne({ _id: id, kind }, { session });
      await this.audit(user, `${kind}.deleted`, id, session);
      return { deleted: true };
    });
  }
  async customers(user: AuthenticatedUser, input: unknown, staff = false) {
    await this.authorize(user, staff ? "admins" : "customers");
    const q = parse(listQuerySchema, input);
    const filter = {
      role: staff ? { $ne: Role.CUSTOMER } : Role.CUSTOMER,
      ...(q.q
        ? {
            $or: ["name", "email"].map((key) => ({
              [key]: { $regex: literal(q.q!), $options: "i" },
            })),
          }
        : {}),
      ...(q.status === "blocked" ? { disabledAt: { $ne: null } } : {}),
    };
    const [users, total] = await Promise.all([
      this.mongo.users
        .find(filter, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      this.mongo.users.countDocuments(filter),
    ]);
    const data = await Promise.all(
      users.map(async (u) => {
        const { _id, passwordHash, ...fields } = u;
        const spend = await this.mongo.orders
          .aggregate([
            { $match: { userId: _id, status: { $in: ["PAID", "FULFILLED"] } } },
            {
              $group: {
                _id: "$currency",
                total: { $sum: "$total" },
                count: { $sum: 1 },
              },
            },
          ])
          .toArray();
        const account = await this.mongo.accounts.findOne({ _id });
        return {
          id: _id,
          ...fields,
          phone: account?.phone ?? "",
          purchases: spend.map((s) => ({
            currency: s._id,
            total: serializeMoney(s.total),
            orders: s.count,
          })),
        };
      }),
    );
    return { data, total, page: q.page, limit: q.limit };
  }
  async customer(user: AuthenticatedUser, id: string) {
    await this.authorize(user, "customers");
    const customer = await this.mongo.users.findOne(
      { _id: id, role: Role.CUSTOMER },
      { projection: { passwordHash: 0 } },
    );
    if (!customer) throw new NotFoundException("Customer not found");
    const { _id, passwordHash, ...fields } = customer;
    return {
      id: _id,
      ...fields,
      account: await this.mongo.accounts.findOne({ _id: id }),
      orders: (
        await this.mongo.orders
          .find({ userId: id })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray()
      ).map((o) => ({
        id: o._id,
        status: o.status,
        total: serializeMoney(o.total),
        currency: o.currency,
        createdAt: o.createdAt,
      })),
    };
  }
  async updateUser(
    user: AuthenticatedUser,
    id: string,
    input: unknown,
    staff = false,
  ) {
    await this.authorize(user, staff ? "admins" : "customers");
    const dto = parse(
      z
        .object({
          disabled: z.boolean().optional(),
          role: z.nativeEnum(Role).optional(),
          name: z.string().trim().min(1).max(100).optional(),
        })
        .strict(),
      input,
    );
    if (!staff && dto.role !== undefined)
      throw new ForbiddenException("Customer roles cannot be changed here");
    if (staff && dto.role === Role.CUSTOMER)
      throw new BadRequestException("Choose an admin role");
    return this.transaction(async (session) => {
      const target = await this.mongo.users.findOne(
        { _id: id, role: staff ? { $ne: Role.CUSTOMER } : Role.CUSTOMER },
        { session },
      );
      if (!target) throw new NotFoundException("User not found");
      if (
        id === user.id &&
        (dto.disabled || (dto.role && dto.role !== target.role))
      )
        throw new ConflictException("You cannot disable or demote yourself");
      // Serialize all Super Admin role changes on a shared lock to protect the final owner.
      if (
        target.role === Role.SUPER_ADMIN &&
        (dto.disabled || (dto.role && dto.role !== Role.SUPER_ADMIN))
      ) {
        await this.mongo.db
          .collection<ManagedRecord>("adminLocks")
          .updateOne(
            { _id: "super-admin" },
            { $inc: { revision: 1 } },
            { session, upsert: true },
          );
        if (
          (await this.mongo.users.countDocuments(
            { role: Role.SUPER_ADMIN, disabledAt: null },
            { session },
          )) <= 1
        )
          throw new ConflictException(
            "At least one active Super Admin is required",
          );
      }
      await this.mongo.users.updateOne(
        { _id: id },
        {
          $set: {
            ...(dto.name ? { name: dto.name } : {}),
            ...(dto.role ? { role: dto.role } : {}),
            ...(dto.disabled === undefined
              ? {}
              : { disabledAt: dto.disabled ? new Date() : null }),
            updatedAt: new Date(),
          },
          $inc: { sessionVersion: 1 },
        },
        { session },
      );
      await this.audit(
        user,
        staff ? "admin.updated" : "customer.updated",
        id,
        session,
      );
      return { updated: true };
    });
  }
  async createAdmin(user: AuthenticatedUser, input: unknown) {
    await this.authorize(user, "admins");
    const dto = parse(
      z
        .object({
          name: z.string().trim().min(1).max(100),
          email: z.string().email().max(254),
          password: z.string().min(12).max(128),
          role: z.nativeEnum(Role).refine((v) => v !== Role.CUSTOMER),
        })
        .strict(),
      input,
    );
    const passwordHash = await this.passwords.hash(dto.password);
    return this.transaction(async (session) => {
      const now = new Date();
      const id = randomUUID();
      await this.mongo.users.insertOne(
        {
          _id: id,
          name: dto.name,
          email: dto.email.toLowerCase(),
          passwordHash,
          role: dto.role,
          disabledAt: null,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
      await this.audit(user, "admin.created", id, session);
      return {
        id,
        name: dto.name,
        email: dto.email.toLowerCase(),
        role: dto.role,
      };
    });
  }
  async history(
    user: AuthenticatedUser,
    kind: "activityLogs" | "inventoryTransactions" | "notifications",
    input: unknown,
  ) {
    await this.authorize(
      user,
      kind === "activityLogs"
        ? "activity"
        : kind === "inventoryTransactions"
          ? "inventory"
          : "notifications",
    );
    const q = parse(listQuerySchema, input);
    const col = this.mongo.db.collection<ManagedRecord>(kind);
    const filter = q.q
      ? {
          $or: [
            "data.message",
            "data.action",
            "data.productId",
            "data.targetId",
          ].map((k) => ({ [k]: { $regex: literal(q.q!), $options: "i" } })),
        }
      : {};
    const [data, total] = await Promise.all([
      col
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      col.countDocuments(filter),
    ]);
    return { data: data.map(recordView), total, page: q.page, limit: q.limit };
  }
  async readNotification(user: AuthenticatedUser, id: string) {
    await this.authorize(user, "notifications");
    if (
      !(
        await this.mongo.db
          .collection<ManagedRecord>("notifications")
          .updateOne(
            { _id: id },
            { $set: { "data.read": true, updatedAt: new Date() } },
          )
      ).matchedCount
    )
      throw new NotFoundException("Notification not found");
    return { read: true };
  }
  async dashboard(user: AuthenticatedUser) {
    await this.authorize(user, "dashboard");
    const [
      orders,
      customers,
      products,
      categories,
      lowStock,
      outOfStock,
      totals,
      statuses,
      recentOrders,
      activities,
      topProducts,
    ] = await Promise.all([
      this.mongo.orders.countDocuments(),
      this.mongo.users.countDocuments({ role: Role.CUSTOMER }),
      this.mongo.products.countDocuments(),
      this.records.countDocuments({ kind: "categories" }),
      this.mongo.products.countDocuments({
        $expr: { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] },
      }),
      this.mongo.products.countDocuments({
        $or: [{ stock: 0 }, { availability: "out-of-stock" }],
      }),
      this.mongo.orders
        .aggregate([
          { $match: { status: { $in: ["PAID", "FULFILLED"] } } },
          { $group: { _id: "$currency", revenue: { $sum: "$total" } } },
        ])
        .toArray(),
      this.mongo.orders
        .aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        .toArray(),
      this.mongo.orders.find().sort({ createdAt: -1 }).limit(5).toArray(),
      this.mongo.db
        .collection<ManagedRecord>("activityLogs")
        .find()
        .sort({ createdAt: -1 })
        .limit(5)
        .toArray(),
      this.mongo.orderItems
        .aggregate([
          {
            $lookup: {
              from: "orders",
              localField: "orderId",
              foreignField: "_id",
              as: "order",
            },
          },
          { $match: { "order.status": { $in: ["PAID", "FULFILLED"] } } },
          {
            $group: {
              _id: "$productId",
              name: { $last: "$name" },
              quantity: { $sum: "$quantity" },
            },
          },
          { $sort: { quantity: -1 } },
          { $limit: 10 },
        ])
        .toArray(),
    ]);
    const revenues = totals.map((t) => ({
      currency: t._id,
      revenue: serializeMoney(t.revenue),
    }));
    return {
      revenue:
        revenues.find((t) => t.currency === "INR")?.revenue ??
        revenues[0]?.revenue ??
        "0.00",
      currency:
        revenues.find((t) => t.currency === "INR")?.currency ??
        revenues[0]?.currency ??
        "INR",
      revenues,
      orders,
      customers,
      products,
      categories,
      lowStock,
      outOfStock,
      statuses: Object.fromEntries(statuses.map((s) => [s._id, s.count])),
      recentOrders: recentOrders.map((o) => ({
        id: o._id,
        status: o.status,
        total: serializeMoney(o.total),
        currency: o.currency,
        createdAt: o.createdAt,
      })),
      activities: activities.map(recordView),
      topProducts,
    };
  }
  async analytics(user: AuthenticatedUser, input: unknown) {
    await this.authorize(user, "reports");
    const q = parse(listQuerySchema, input);
    const now = new Date();
    const start = q.from
      ? new Date(q.from)
      : new Date(
          Date.UTC(
            now.getUTCFullYear() - (q.period === "yearly" ? 4 : 0),
            q.period === "yearly"
              ? 0
              : now.getUTCMonth() - (q.period === "monthly" ? 11 : 0),
            q.period === "daily" ? now.getUTCDate() - 30 : 1,
          ),
        );
    const match = {
      createdAt: {
        $gte: start,
        ...(q.to ? { $lt: new Date(new Date(q.to).getTime() + 86400000) } : {}),
      },
    };
    const format =
      q.period === "yearly"
        ? "%Y"
        : q.period === "monthly"
          ? "%Y-%m"
          : q.period === "weekly"
            ? "%G-W%V"
            : "%Y-%m-%d";
    const records = await this.mongo.orders
      .aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              date: {
                $dateToString: {
                  format,
                  date: "$createdAt",
                  timezone: "Asia/Kolkata",
                },
              },
              currency: "$currency",
            },
            orders: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [
                  { $in: ["$status", ["PAID", "FULFILLED"]] },
                  "$total",
                  moneyToDecimal("0"),
                ],
              },
            },
          },
        },
        { $sort: { "_id.date": 1 } },
      ])
      .toArray();
    return records.map((r) => ({
      date: r._id.date,
      currency: r._id.currency,
      orders: r.orders,
      revenue: new Decimal(r.revenue.toString()).toNumber(),
    }));
  }
}
