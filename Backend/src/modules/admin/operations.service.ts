import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { z } from "zod";
import { AuthenticatedUser } from "../../common/security/access";
import {
  OrderDocument,
  OrderStatus,
} from "../../infrastructure/mongodb/models";
import { serializeMoney } from "../../infrastructure/mongodb/money";
import { AdminService, ManagedRecord, recordView } from "./admin.service";
import { listQuerySchema, parse } from "./admin.schemas";

@Injectable()
export class OperationsService {
  constructor(private readonly admin: AdminService) {}
  async orderView(o: OrderDocument) {
    const mongo = this.admin.mongo;
    const [items, customer, tracking, returned] = await Promise.all([
      mongo.orderItems.find({ orderId: o._id }).toArray(),
      mongo.users.findOne(
        { _id: o.userId },
        { projection: { name: 1, email: 1 } },
      ),
      mongo.tracking.findOne({ _id: o._id }),
      mongo.returns.findOne({ orderId: o._id }),
    ]);
    return {
      id: o._id,
      status: o.status,
      fulfillmentStatus: o.fulfillmentStatus ?? "PENDING",
      total: serializeMoney(o.total),
      currency: o.currency,
      createdAt: o.createdAt,
      address: o.address,
      shippingMethod: o.shippingMethod,
      paymentMethod: o.paymentMethod,
      totals: o.totals,
      customer: customer
        ? { id: customer._id, name: customer.name, email: customer.email }
        : null,
      items: items.map((i) => ({
        id: i._id,
        productId: i.productId,
        name: i.name,
        sku: i.sku,
        quantity: i.quantity,
        unitPrice: serializeMoney(i.unitPrice),
        variantId: i.variantId,
        variantName: i.variantName,
      })),
      tracking,
      returnRequest: returned
        ? {
            ...returned,
            refundAmount: returned.refundAmount
              ? serializeMoney(returned.refundAmount)
              : null,
          }
        : null,
    };
  }
  async orders(user: AuthenticatedUser, input: unknown) {
    await this.admin.authorize(user, "orders");
    const q = parse(listQuerySchema, input);
    const filter: Record<string, unknown> = {};
    if (q.status) {
      if (!Object.values(OrderStatus).includes(q.status as OrderStatus))
        throw new BadRequestException("Unknown order status");
      filter.status = q.status;
    }
    if (q.paymentStatus)
      filter.status =
        q.paymentStatus === "PAID" ? { $in: ["PAID", "FULFILLED"] } : "PENDING";
    if (q.from || q.to)
      filter.createdAt = {
        ...(q.from ? { $gte: new Date(q.from) } : {}),
        ...(q.to ? { $lt: new Date(new Date(q.to).getTime() + 86400000) } : {}),
      };
    if (q.q) {
      const escaped = q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const customers = await this.admin.mongo.users
        .find(
          {
            $or: [
              { name: { $regex: escaped, $options: "i" } },
              { email: { $regex: escaped, $options: "i" } },
            ],
          },
          { projection: { _id: 1 } },
        )
        .limit(1000)
        .toArray();
      filter.$or = [
        { _id: { $regex: escaped, $options: "i" } },
        { userId: { $in: customers.map((c) => c._id) } },
      ];
    }
    const [data, total] = await Promise.all([
      this.admin.mongo.orders
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      this.admin.mongo.orders.countDocuments(filter),
    ]);
    return {
      data: await Promise.all(data.map((o) => this.orderView(o))),
      total,
      page: q.page,
      limit: q.limit,
    };
  }
  async order(user: AuthenticatedUser, id: string) {
    await this.admin.authorize(user, "orders");
    const o = await this.admin.mongo.orders.findOne({ _id: id });
    if (!o) throw new NotFoundException("Order not found");
    return this.orderView(o);
  }
  async updateOrder(user: AuthenticatedUser, id: string, input: unknown) {
    await this.admin.authorize(user, "orders");
    const dto = parse(
      z
        .object({
          status: z.nativeEnum(OrderStatus).optional(),
          fulfillmentStatus: z
            .enum([
              "PENDING",
              "CONFIRMED",
              "PROCESSING",
              "SHIPPED",
              "DELIVERED",
              "CANCELLED",
            ])
            .optional(),
          carrier: z.string().trim().max(100).optional(),
          trackingNumber: z.string().trim().max(200).optional(),
          paymentReference: z.string().trim().max(200).optional(),
        })
        .strict(),
      input,
    );
    const mongo = this.admin.mongo;
    await this.admin.transaction(async (session) => {
      const o = await mongo.orders.findOne({ _id: id }, { session });
      if (!o) throw new NotFoundException("Order not found");
      const transitions: Record<string, string[]> = {
        PENDING: ["PAID", "CANCELLED"],
        PAID: ["FULFILLED"],
        FULFILLED: [],
        CANCELLED: [],
      };
      if (
        dto.status &&
        dto.status !== o.status &&
        !transitions[o.status].includes(dto.status)
      )
        throw new ConflictException("Invalid order status transition");
      if (
        dto.status === OrderStatus.PAID &&
        o.status !== OrderStatus.PAID &&
        !dto.paymentReference
      )
        throw new BadRequestException(
          "Record the cash collection or reconciled payment reference",
        );
      const stages = [
        "PENDING",
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
      ];
      const stage = dto.fulfillmentStatus ?? o.fulfillmentStatus ?? "PENDING";
      if (
        o.status === OrderStatus.CANCELLED &&
        stage !== (o.fulfillmentStatus ?? "PENDING")
      )
        throw new ConflictException("Cancelled order cannot be fulfilled");
      if (stage === "CANCELLED" && dto.status !== OrderStatus.CANCELLED)
        throw new BadRequestException("Cancel the order to cancel fulfillment");
      if (
        dto.fulfillmentStatus &&
        stage !== "CANCELLED" &&
        (stages.indexOf(stage) <
          stages.indexOf(o.fulfillmentStatus ?? "PENDING") ||
          stages.indexOf(stage) >
            stages.indexOf(o.fulfillmentStatus ?? "PENDING") + 1)
      )
        throw new ConflictException(
          "Move fulfillment forward one stage at a time",
        );
      if (
        stage === "DELIVERED" &&
        ![OrderStatus.PAID, OrderStatus.FULFILLED].includes(dto.status ?? o.status)
      )
        throw new ConflictException(
          "Record payment collection before marking delivered",
        );
      if (
        (dto.status === OrderStatus.FULFILLED || stage === "DELIVERED") &&
        stage !== "DELIVERED"
      )
        throw new ConflictException(
          "Delivery must be confirmed before fulfillment",
        );
      const now = new Date();
      if (
        dto.status === OrderStatus.CANCELLED &&
        o.status !== OrderStatus.CANCELLED &&
        stages.indexOf(o.fulfillmentStatus ?? "PENDING") >= 3
      )
        throw new ConflictException(
          "Shipped orders must use the return workflow",
        );
      if (dto.status === OrderStatus.CANCELLED && o.inventoryReserved) {
        const items = await mongo.orderItems
          .find({ orderId: id }, { session })
          .toArray();
        for (const item of items) {
          const p = await mongo.products.findOne(
            { _id: item.productId },
            { session },
          );
          if (!p) throw new ConflictException("Ordered product is missing");
          if (item.variantId && p.variants) {
            p.variants = p.variants.map((v) =>
              v.id === item.variantId
                ? { ...v, stock: v.stock + item.quantity }
                : v,
            );
          }
          await mongo.products.updateOne(
            { _id: p._id },
            {
              $inc: { stock: item.quantity },
              $set: {
                ...(p.variants ? { variants: p.variants } : {}),
                updatedAt: now,
              },
            },
            { session },
          );
          await this.admin.movement(
            user,
            p._id,
            p.stock,
            p.stock + item.quantity,
            `Cancelled order ${id}`,
            session,
          );
        }
      }
      if (["SHIPPED", "DELIVERED"].includes(stage)) {
        const previous = await mongo.tracking.findOne({ _id: id }, { session });
        const carrier = dto.carrier ?? previous?.carrier;
        const trackingNumber = dto.trackingNumber ?? previous?.trackingNumber;
        if (!carrier || !trackingNumber)
          throw new BadRequestException(
            "Carrier and tracking number are required",
          );
        const trackingStatus = stage === "DELIVERED" ? "DELIVERED" : "SHIPPED";
        if ((previous?.events.length ?? 0) >= 100) throw new ConflictException("Tracking history limit reached");
        await mongo.tracking.updateOne(
          { _id: id },
          {
            $set: {
              userId: o.userId,
              status: trackingStatus,
              carrier,
              trackingNumber,
              events: [
                ...(previous?.events ?? []),
                {
                  id: (await import("node:crypto")).randomUUID(),
                  status: trackingStatus,
                  note: "Shipment status updated",
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            },
          },
          { session, upsert: true },
        );
      }
      await mongo.orders.updateOne(
        { _id: id },
        {
          $set: {
            status:
              stage === "DELIVERED"
                ? OrderStatus.FULFILLED
                : (dto.status ?? o.status),
            fulfillmentStatus:
              dto.status === OrderStatus.CANCELLED ? "CANCELLED" : stage,
            ...(dto.status === OrderStatus.CANCELLED
              ? { inventoryReserved: false }
              : {}),
            updatedAt: now,
          },
        },
        { session },
      );
      await this.admin.audit(user, "order.updated", id, session, { ...dto });
      await this.admin.notify(
        dto.status === OrderStatus.CANCELLED
          ? "order-cancelled"
          : dto.status === OrderStatus.PAID
            ? "payment"
            : "order",
        id,
        `Order ${id}: ${dto.status ?? stage}`,
        session,
      );
    });
    return this.order(user, id);
  }
  async reviews(user: AuthenticatedUser, input: unknown) {
    await this.admin.authorize(user, "reviews");
    const q = parse(listQuerySchema, input);
    const filter = {
      kind: "reviews",
      ...(q.status ? { "data.status": q.status } : {}),
    };
    const [data, total] = await Promise.all([
      this.admin.records
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      this.admin.records.countDocuments(filter),
    ]);
    return { data: data.map(recordView), total, page: q.page, limit: q.limit };
  }
  async moderate(user: AuthenticatedUser, id: string, input?: unknown) {
    await this.admin.authorize(user, "reviews");
    const dto = input
      ? parse(
          z.object({ status: z.enum(["APPROVED", "REJECTED"]) }).strict(),
          input,
        )
      : null;
    return this.admin.transaction(async (session) => {
      const r = dto
        ? await this.admin.records.updateOne(
            { _id: id, kind: "reviews" },
            { $set: { "data.status": dto.status, updatedAt: new Date() } },
            { session },
          )
        : await this.admin.records.deleteOne(
            { _id: id, kind: "reviews" },
            { session },
          );
      if ("matchedCount" in r ? !r.matchedCount : !r.deletedCount)
        throw new NotFoundException("Review not found");
      await this.admin.audit(
        user,
        `review.${dto?.status.toLowerCase() ?? "deleted"}`,
        id,
        session,
      );
      return { updated: true };
    });
  }
}
