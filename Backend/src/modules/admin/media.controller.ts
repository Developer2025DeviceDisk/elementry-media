import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { randomUUID } from "node:crypto";
import { Response } from "express";
import { Binary, GridFSBucket, ObjectId } from "mongodb";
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
  bytes?: Binary;
  gridFsId?: ObjectId;
  size?: number;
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
  private async authorizeUpload(user: AuthenticatedUser) {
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
          "blogs",
          "videos",
          "settings",
        ].includes(p),
      )
    )
      await this.admin.authorize(user, "products");
  }
  @Post("admin/uploads/init")
  async initUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    await this.authorizeUpload(user);
    const dto = parse(
      z
        .object({
          name: z.string().trim().min(1).max(200),
          mime: z.enum([
            "image/png",
            "image/jpeg",
            "image/webp",
            "video/mp4",
            "video/webm",
          ]),
          size: z
            .number()
            .int()
            .min(16)
            .max(64 * 1024 * 1024),
        })
        .strict(),
      input,
    );
    if (dto.mime.startsWith("image/") && dto.size > 5 * 1024 * 1024)
      throw new BadRequestException("Images must be at most 5 MB");
    const id = randomUUID(),
      now = new Date();
    await this.admin.records.insertOne({
      _id: id,
      kind: "upload",
      data: {
        ...dto,
        ownerId: user.id,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
      createdAt: now,
      updatedAt: now,
    });
    return { id, chunkSize: 2 * 1024 * 1024 };
  }
  private async uploadSession(user: AuthenticatedUser, id: string) {
    await this.authorizeUpload(user);
    const record = await this.admin.records.findOne({
      _id: id,
      kind: "upload",
      "data.ownerId": user.id,
      "data.expiresAt": { $gt: new Date() },
    });
    if (!record) throw new NotFoundException("Upload expired or not found");
    return record.data as {
      name: string;
      mime: string;
      size: number;
      ownerId: string;
      expiresAt: Date;
    };
  }
  @Post("admin/uploads/:id/chunks/:index")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    }),
  )
  async uploadChunk(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Param("index", ParseIntPipe) index: number,
    @UploadedFile() file?: { buffer: Buffer; size: number },
  ) {
    const session = await this.uploadSession(user, id),
      chunkSize = 2 * 1024 * 1024;
    const expected = Math.min(chunkSize, session.size - index * chunkSize);
    if (
      !file ||
      index < 0 ||
      index >= Math.ceil(session.size / chunkSize) ||
      file.size !== expected
    )
      throw new BadRequestException("Invalid upload chunk");
    const now = new Date();
    await this.admin.records.updateOne(
      { _id: `upload:${id}:${index}` },
      {
        $set: {
          kind: "upload",
          data: {
            uploadId: id,
            index,
            ownerId: user.id,
            bytes: new Binary(file.buffer),
            expiresAt: session.expiresAt,
          },
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
    return { received: index };
  }
  @Post("admin/uploads/:id/complete")
  async completeUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const session = await this.uploadSession(user, id);
    const chunks = await this.admin.records
      .find({ kind: "upload", "data.uploadId": id, "data.ownerId": user.id })
      .sort({ "data.index": 1 })
      .toArray();
    if (chunks.length !== Math.ceil(session.size / (2 * 1024 * 1024)))
      throw new BadRequestException("Upload is incomplete");
    const buffer = Buffer.concat(
      chunks.map((c) => Buffer.from((c.data.bytes as Binary).buffer)),
    );
    if (buffer.length !== session.size)
      throw new BadRequestException("Upload size mismatch");
    const result = await this.uploadFile(user, {
      originalname: session.name,
      mimetype: session.mime,
      size: session.size,
      buffer,
    });
    await this.admin.records.deleteMany({
      kind: "upload",
      $or: [{ _id: id }, { "data.uploadId": id }],
    });
    return result;
  }
  @Post("admin/uploads/file")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 64 * 1024 * 1024, files: 1 },
    }),
  )
  async uploadFile(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile()
    file?: {
      originalname: string;
      mimetype: string;
      buffer: Buffer;
      size: number;
    },
  ) {
    await this.authorizeUpload(user);
    if (!file || !file.size) throw new BadRequestException("Choose a file");
    const bytes = file.buffer;
    const mime =
      imageType(bytes) ??
      (bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp"
        ? "video/mp4"
        : bytes.length >= 16 &&
            bytes
              .subarray(0, 4)
              .equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) &&
            bytes.subarray(0, 4096).includes(Buffer.from("webm"))
          ? "video/webm"
          : null);
    if (
      !mime ||
      mime !== file.mimetype ||
      (mime.startsWith("image/") && file.size > 5 * 1024 * 1024)
    )
      throw new BadRequestException(
        "Use PNG/JPEG/WebP up to 5 MB, or MP4/WebM up to 64 MB, with matching file content",
      );
    const id = randomUUID();
    const bucket = new GridFSBucket(this.admin.mongo.db, {
      bucketName: "uploads",
    });
    const name =
      file.originalname.replace(/[\x00-\x1f]/g, "").slice(0, 200) || id;
    const stream = bucket.openUploadStream(name, {
      metadata: { mediaId: id, mime },
    });
    await new Promise<void>((resolve, reject) => {
      stream.on("finish", resolve);
      stream.on("error", reject);
      stream.end(bytes);
    });
    try {
      await this.admin.transaction(async (session) => {
        await this.admin.mongo.db.collection<MediaDocument>("media").insertOne(
          {
            _id: id,
            name,
            mime,
            gridFsId: stream.id,
            size: file.size,
            createdAt: new Date(),
          },
          { session },
        );
        await this.admin.audit(user, "media.uploaded", id, session, {
          name,
          size: file.size,
        });
      });
    } catch (error) {
      await bucket.delete(stream.id);
      throw error;
    }
    return { id, url: `/media/${id}`, mime, size: file.size };
  }
  @Post("admin/uploads")
  async upload(@CurrentUser() user: AuthenticatedUser, @Body() input: unknown) {
    await this.authorizeUpload(user);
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
      await this.admin.mongo.db.collection<MediaDocument>("media").insertOne(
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
    @Headers("range") range?: string,
  ) {
    const item = await this.admin.mongo.db
      .collection<MediaDocument>("media")
      .findOne({ _id: id });
    if (!item) throw new NotFoundException("Media not found");
    response.setHeader("Content-Type", item.mime);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (item.gridFsId) {
      const size = item.size!;
      response.setHeader("Accept-Ranges", "bytes");
      let start = 0,
        end = size - 1;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || (!match[1] && !match[2])) {
          response.status(416).setHeader("Content-Range", `bytes */${size}`);
          return;
        }
        if (!match[1]) start = Math.max(0, size - Number(match[2]));
        else {
          start = Number(match[1]);
          if (match[2]) end = Math.min(end, Number(match[2]));
        }
        if (
          !Number.isSafeInteger(start) ||
          !Number.isSafeInteger(end) ||
          start > end ||
          start >= size
        ) {
          response.status(416).setHeader("Content-Range", `bytes */${size}`);
          return;
        }
        response
          .status(206)
          .setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
      }
      response.setHeader("Content-Length", end - start + 1);
      return new StreamableFile(
        new GridFSBucket(this.admin.mongo.db, {
          bucketName: "uploads",
        }).openDownloadStream(item.gridFsId, { start, end: end + 1 }),
      );
    }
    return new StreamableFile(Buffer.from(item.bytes!.buffer));
  }
}
