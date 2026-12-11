import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { ClientSession } from "mongodb";
import Decimal from "decimal.js";
import { z } from "zod";
import { AuthenticatedUser } from "../../common/security/access";
import {
  OrderDocument,
  OrderStatus,
  ProductDocument,
} from "../../infrastructure/mongodb/models";
import {
  moneyToDecimal,
  serializeMoney,
} from "../../infrastructure/mongodb/money";
import { AdminService, ManagedRecord, productView } from "./admin.service";
import { parse, resourceSchemas } from "./admin.schemas";
import {isPurchasable,publishedProducts} from '../products/product-visibility';

const addressSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(7).max(30),
    line1: z.string().trim().min(1).max(300),
    line2: z.string().trim().max(300).optional(),
    city: z.string().trim().min(1).max(100),
    region: z.string().trim().min(1).max(100),
    postalCode: z.string().trim().min(3).max(20),
    country: z.string().regex(/^[A-Z]{2}$/),
  })
  .strict();
export const quoteSchema = z
  .object({
    address: addressSchema,
    shippingMethod: z.string().min(1).max(100),
  })
  .strict();
export const checkoutSchema = quoteSchema
  .extend({
    idempotencyKey: z.string().uuid(),
    quoteHash: z.string().length(64),
  })
  .strict();
interface Line {
  id: string;
  productId: string;
  quantity: number;
  variantId?: string;
}
interface CartData {
  items: Line[];
  couponCode?: string;
}
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

@Injectable()
export class CommerceService {
  constructor(private readonly admin: AdminService) {}
  private async settings(session?: ClientSession) {
    const record = await this.admin.records.findOne(
      { _id: "site", kind: "settings" },
      { session },
    );
    if (!record)
      throw new ServiceUnavailableException(
        "Store settings must be configured before checkout",
      );
    return parse(resourceSchemas.settings, record.data);
  }
  private async cart(
    userId: string,
    session?: ClientSession,
  ): Promise<CartData> {
    return ((
      await this.admin.records.findOne(
        { _id: `cart:${userId}`, kind: "cart" },
        { session },
      )
    )?.data ?? { items: [] }) as unknown as CartData;
  }
  private async saveCart(
    userId: string,
    data: CartData,
    session: ClientSession,
  ) {
    await this.admin.records.updateOne(
      { _id: `cart:${userId}` },
      {
        $set: {
          kind: "cart",
          data: data as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true, session },
    );
  }
  private async calculate(
    userId: string,
    options?: z.infer<typeof quoteSchema>,
    session?: ClientSession,
    strict = true,
  ) {
    const data = await this.cart(userId, session);
    const settings = await this.settings(session);
    if (settings.maintenance)
      throw new ServiceUnavailableException(
        "The store is temporarily under maintenance",
      );
    const products = await this.admin.mongo.products
      .find({ _id: { $in: data.items.map((i) => i.productId) } }, { session })
      .toArray();
    let subtotal = new Decimal(0);
    const items = data.items
      .map((item) => {
        const product = products.find((p) => p._id === item.productId);
        if (!isPurchasable(product) && strict)
          throw new ConflictException(
            "A cart product is no longer available; remove it before checkout",
          );
        if (!product) return null;
        const variant = item.variantId
          ? product.variants?.find((v) => v.id === item.variantId)
          : undefined;
        if (
          strict &&
          ((product.variants?.length && !variant) ||
            (item.variantId && !variant))
        )
          throw new ConflictException("Select an available product variation");
        if (strict && (variant?.stock ?? product.stock) < item.quantity)
          throw new ConflictException(`Insufficient stock for ${product.name}`);
        if (product.currency !== settings.currency)
          throw new ConflictException(
            "Cart currency does not match the store currency",
          );
        subtotal = subtotal.plus(
          new Decimal(serializeMoney(product.price)).times(item.quantity),
        );
        return {
          id: item.id,
          product: productView(product),
          quantity: item.quantity,
          ...(item.variantId ? { variantId: item.variantId } : {}),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    let discount = new Decimal(0);
    let coupon: ManagedRecord | null = null;
    if (data.couponCode) {
      coupon = await this.admin.records.findOne(
        { kind: "coupons", "data.code": data.couponCode },
        { session },
      );
      if (
        !coupon ||
        coupon.data.active !== true ||
        Number(coupon.data.used ?? 0) >= Number(coupon.data.usageLimit) ||
        (coupon.data.expiresAt &&
          Date.parse(String(coupon.data.expiresAt)) <= Date.now()) ||
        subtotal.lt(String(coupon.data.minOrder))
      ) {
        if (strict)
          throw new ConflictException(
            "Coupon is expired, exhausted, or does not meet the order minimum",
          );
        coupon = null;
      }
      if (coupon) {
        const c = coupon.data;
        const ids = c.productIds as string[];
        const categories = c.categories as string[];
        const eligible = items.reduce(
          (sum, i) =>
            (!ids.length && !categories.length) ||
            ids.includes(i.product.id) ||
            categories.includes(i.product.category ?? "")
              ? sum.plus(new Decimal(i.product.price).times(i.quantity))
              : sum,
          new Decimal(0),
        );
        if (eligible.isZero() && strict)
          throw new ConflictException(
            "Coupon does not apply to the products in this cart",
          );
        discount = Decimal.min(
          eligible,
          c.type === "percentage"
            ? eligible.times(String(c.value)).div(100).toDecimalPlaces(2)
            : new Decimal(String(c.value)),
        );
      }
    }
    const method = settings.shippingMethods.find(
      (m) =>
        m.id ===
          (options?.shippingMethod ??
            settings.shippingMethods.find((x) => x.active)?.id) && m.active,
    );
    if (!method && items.length)
      throw new ConflictException("Select an available shipping method");
    if (
      options &&
      !settings.shippingCountries.includes(options.address.country)
    )
      throw new BadRequestException(
        "Delivery is unavailable in the selected country",
      );
    const shipping =
      !items.length ||
      (new Decimal(settings.freeShippingThreshold).gt(0) &&
        subtotal.minus(discount).gte(settings.freeShippingThreshold))
        ? new Decimal(0)
        : new Decimal(method?.charge ?? settings.shippingCharge);
    const tax = subtotal
      .minus(discount)
      .times(settings.taxPercent)
      .div(100)
      .toDecimalPlaces(2);
    const total = subtotal.minus(discount).plus(shipping).plus(tax);
    const totals = {
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      tax: tax.toFixed(2),
      shipping: shipping.toFixed(2),
      total: total.toFixed(2),
      currency: settings.currency,
    };
    return {
      cart: { id: userId, items, ...totals },
      products,
      lines: data.items,
      coupon,
      settings,
      quoteHash: hash({
        items: items.map((i) => ({
          id: i.product.id,
          variantId: i.variantId,
          quantity: i.quantity,
          price: i.product.price,
        })),
        totals,
        options,
        couponId: coupon?._id,
      }),
    };
  }
  async getCart(user: AuthenticatedUser) {
    return (await this.calculate(user.id, undefined, undefined, false)).cart;
  }
  async mutateCart(
    user: AuthenticatedUser,
    operation:
      "add" | "update" | "remove" | "clear" | "coupon" | "removeCoupon",
    input?: unknown,
    id?: string,
  ) {
    await this.admin.transaction(async (session) => {
      const cart = await this.cart(user.id, session);
      if (operation === "add") {
        const dto = parse(
          z
            .object({
              productId: z.string().uuid(),
              quantity: z.number().int().min(1).max(999),
              variantId: z.string().uuid().optional(),
            })
            .strict(),
          input,
        );
        const line = cart.items.find((i) => i.productId === dto.productId);
        if (line && line.variantId !== dto.variantId)
          throw new ConflictException(
            "Remove the existing variation before selecting a different one",
          );
        if (line) line.quantity += dto.quantity;
        else {
          if (cart.items.length >= 100)
            throw new BadRequestException(
              "Cart can contain up to 100 products",
            );
          cart.items.push({ id: randomUUID(), ...dto });
        }
      }
      if (operation === "update") {
        const dto = parse(
          z.object({ quantity: z.number().int().min(1).max(999) }).strict(),
          input,
        );
        const line = cart.items.find((i) => i.id === id);
        if (!line) throw new NotFoundException("Cart item not found");
        line.quantity = dto.quantity;
      }
      if (operation === "remove")
        cart.items = cart.items.filter((i) => i.id !== id);
      if (operation === "clear") {
        cart.items = [];
        delete cart.couponCode;
      }
      if (operation === "coupon")
        cart.couponCode = parse(
          z
            .object({
              code: z
                .string()
                .trim()
                .min(1)
                .max(40)
                .transform((v) => v.toUpperCase()),
            })
            .strict(),
          input,
        ).code;
      if (operation === "removeCoupon") delete cart.couponCode;
      await this.saveCart(user.id, cart, session);
      if (!["remove", "clear", "removeCoupon"].includes(operation))
        await this.calculate(user.id, undefined, session);
    });
    return this.getCart(user);
  }
  async quote(user: AuthenticatedUser, input: unknown) {
    const options = parse(quoteSchema, input);
    const result = await this.calculate(user.id, options);
    return {
      ...result.cart,
      quoteHash: result.quoteHash,
      paymentMethod: "COD",
      codEnabled: result.settings.codEnabled,
    };
  }
  async checkout(user: AuthenticatedUser, input: unknown) {
    const dto = parse(checkoutSchema, input);
    const { idempotencyKey, quoteHash, ...options } = dto;
    const requestHash = hash(options);
    const orderId = await this.admin.transaction(async (session) => {
      const existing = await this.admin.mongo.orders.findOne(
        { idempotencyKey },
        { session },
      );
      if (existing) {
        if (existing.userId !== user.id || existing.requestHash !== requestHash)
          throw new ConflictException(
            "This checkout key was used for different order details",
          );
        return existing._id;
      }
      const result = await this.calculate(user.id, options, session);
      if (!result.cart.items.length)
        throw new BadRequestException("Cart is empty");
      if (!result.settings.codEnabled)
        throw new ConflictException("Cash on delivery is unavailable");
      if (quoteHash !== result.quoteHash)
        throw new ConflictException(
          "Cart prices or shipping changed; review a fresh quote before ordering",
        );
      const id = randomUUID();
      const now = new Date();
      const { total, currency, subtotal, discount, tax, shipping } =
        result.cart;
      const order: OrderDocument = {
        _id: id,
        userId: user.id,
        status: OrderStatus.PENDING,
        total: moneyToDecimal(total),
        currency,
        idempotencyKey,
        requestHash,
        address: dto.address,
        shippingMethod: dto.shippingMethod,
        paymentMethod: "COD",
        fulfillmentStatus: "PENDING",
        inventoryReserved: true,
        totals: { subtotal, discount, tax, shipping },
        ...(result.coupon ? { couponId: result.coupon._id } : {}),
        createdAt: now,
        updatedAt: now,
      };
      await this.admin.mongo.orders.insertOne(order, { session });
      for (const line of result.lines) {
        const p = result.products.find((p) => p._id === line.productId)!;
        const before = p.stock;
        const variant = p.variants?.find((v) => v.id === line.variantId);
        if (p.variants)
          p.variants = p.variants.map((v) =>
            v.id === line.variantId
              ? { ...v, stock: v.stock - line.quantity }
              : v,
          );
        const changed = await this.admin.mongo.products.updateOne(
          { _id: p._id, ...publishedProducts, availability: {$exists:false}, stock: { $gte: line.quantity } },
          {
            $inc: { stock: -line.quantity },
            $set: {
              ...(p.variants ? { variants: p.variants } : {}),
              updatedAt: now,
            },
          },
          { session },
        );
        if (!changed.matchedCount)
          throw new ConflictException(
            "Product stock changed; refresh your cart",
          );
        await this.admin.mongo.orderItems.insertOne(
          {
            _id: randomUUID(),
            orderId: id,
            productId: p._id,
            name: p.name,
            sku: p.sku,
            quantity: line.quantity,
            unitPrice: p.price,
            ...(variant
              ? { variantId: variant.id, variantName: variant.name }
              : {}),
          },
          { session },
        );
        await this.admin.movement(
          user,
          p._id,
          before,
          before - line.quantity,
          `Order ${id}`,
          session,
        );
      }
      if (result.coupon)
        await this.admin.records.updateOne(
          { _id: result.coupon._id },
          { $inc: { "data.used": 1 }, $set: { updatedAt: now } },
          { session },
        );
      await this.saveCart(user.id, { items: [] }, session);
      await this.admin.notify("new-order", id, `New COD order ${id}`, session);
      await this.admin.audit(user, "order.created", id, session);
      return id;
    });
    const o = (await this.admin.mongo.orders.findOne({
      _id: orderId,
      userId: user.id,
    }))!;
    return {
      id: o._id,
      status: o.status,
      total: serializeMoney(o.total),
      currency: o.currency,
      paymentMethod: "COD",
      createdAt: o.createdAt,
    };
  }
}
