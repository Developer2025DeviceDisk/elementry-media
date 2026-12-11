import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
} from "../../common/security/access";
import { AdminService, recordView } from "./admin.service";
import { listQuerySchema, parse } from "./admin.schemas";
import {publishedProducts} from '../products/product-visibility';

@Controller("products/:id/reviews")
export class ReviewsController {
  constructor(private readonly admin: AdminService) {}
  @Public() @Get() async reviews(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query() input: Record<string, string>,
  ) {
    const q = parse(listQuerySchema, input);
    if (!(await this.admin.mongo.products.findOne({ _id: id, ...publishedProducts })))
      throw new NotFoundException("Product not found");
    const filter = {
      kind: "reviews",
      "data.productId": id,
      "data.status": "APPROVED",
    };
    const [reviews, total] = await Promise.all([
      this.admin.records
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
      this.admin.records.countDocuments(filter),
    ]);
    // Never disclose customer IDs in public review responses.
    return {
      data: reviews.map((r) => ({
        id: r._id,
        productId: id,
        author: r.data.author,
        rating: r.data.rating,
        comment: r.data.comment,
      })),
      total,
      page: q.page,
      limit: q.limit,
    };
  }
  @Post() async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    const dto = parse(
      z
        .object({
          rating: z.number().int().min(1).max(5),
          comment: z.string().trim().min(3).max(5000),
        })
        .strict(),
      input,
    );
    if (!(await this.admin.mongo.products.findOne({ _id: id, ...publishedProducts })))
      throw new NotFoundException("Product not found");
    const purchased = await this.admin.mongo.orderItems
      .aggregate([
        { $match: { productId: id } },
        {
          $lookup: {
            from: "orders",
            localField: "orderId",
            foreignField: "_id",
            as: "order",
          },
        },
        { $match: { "order.userId": user.id, "order.status": "FULFILLED" } },
        { $limit: 1 },
      ])
      .hasNext();
    if (!purchased)
      throw new BadRequestException("Reviews require a delivered purchase");
    if (
      await this.admin.records.findOne({
        kind: "reviews",
        "data.productId": id,
        "data.userId": user.id,
      })
    )
      throw new ConflictException("You have already reviewed this product");
    const now = new Date();
    const record = {
      _id: randomUUID(),
      kind: "reviews",
      data: {
        ...dto,
        author: user.name,
        userId: user.id,
        productId: id,
        status: "PENDING",
      },
      createdAt: now,
      updatedAt: now,
    };
    await this.admin.records.insertOne(record);
    return recordView(record);
  }
}
