import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Response } from "express";
import { Binary } from "mongodb";
import { z } from "zod";
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
} from "../../common/security/access";
import { AdminService } from "./admin.service";
import { parse } from "./admin.schemas";

interface MediaDocument {
  _id: string;
  name: string;
  mime: string;
  bytes: Binary;
  createdAt: Date;
}
export function imageType(bytes: Buffer): string | null {
  if (bytes.length < 16) return null;
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "image/png";
  if (
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255 &&
    bytes[bytes.length - 2] === 255 &&
    bytes[bytes.length - 1] === 217
  )
    return "image/jpeg";
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    bytes.readUInt32LE(4) + 8 === bytes.length
  )
    return "image/webp";
  return null;
}
@Controller()
export class MediaController {
  constructor(private readonly admin: AdminService) {}
  @Post("admin/uploads")
  async upload(@CurrentUser() user: AuthenticatedUser, @Body() input: unknown) {
    const access = await this.admin.access(user);
    if (
      !(access.permissions as string[]).some((p) =>
        [
          "products",
          "categories",
          "brands",
          "banners",
          "sections",
          "pages",
          "settings",
        ].includes(p),
      )
    )
      await this.admin.authorize(user, "products");
    const dto = parse(
      z
        .object({
          name: z.string().trim().min(1).max(200),
          base64: z
            .string()
            .min(20)
            .max(6990508)
            .regex(/^[A-Za-z0-9+/]+={0,2}$/),
          mime: z.enum(["image/png", "image/jpeg", "image/webp"]),
        })
        .strict(),
      input,
    );
    const bytes = Buffer.from(dto.base64, "base64");
    if (
      bytes.length > 5 * 1024 * 1024 ||
      bytes.toString("base64") !== dto.base64 ||
      imageType(bytes) !== dto.mime
    )
      throw new BadRequestException(
        "Upload a PNG, JPEG or WebP image up to 5 MB with matching file content",
      );
    const id = randomUUID();
    await this.admin.transaction(async (session) => {
      await this.admin.mongo.db
        .collection<MediaDocument>("media")
        .insertOne(
          {
            _id: id,
            name: dto.name.replace(/[\x00-\x1f]/g, ""),
            mime: dto.mime,
            bytes: new Binary(bytes),
            createdAt: new Date(),
          },
          { session },
        );
      await this.admin.audit(user, "media.uploaded", id, session, {
        name: dto.name,
        size: bytes.length,
      });
    });
    return { id, url: `/media/${id}`, mime: dto.mime, size: bytes.length };
  }
  @Public()
  @Get("content/media/:id")
  async media(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const item = await this.admin.mongo.db
      .collection<MediaDocument>("media")
      .findOne({ _id: id });
    if (!item) throw new NotFoundException("Image not found");
    response.setHeader("Content-Type", item.mime);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return new StreamableFile(Buffer.from(item.bytes.buffer));
  }
}
