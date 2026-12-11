import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { AuthenticatedUser, CurrentUser } from "../../common/security/access";
import { AdminService } from "./admin.service";
import { resource } from "./admin.schemas";
import { OperationsService } from "./operations.service";

@Controller("admin")
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly operations: OperationsService,
  ) {}
  @Get("orders") orders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.operations.orders(user, query);
  }
  @Get("orders/:id") order(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.operations.order(user, id);
  }
  @Patch("orders/:id") updateOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.operations.updateOrder(user, id, input);
  }
  @Get("reviews") reviews(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.operations.reviews(user, query);
  }
  @Patch("reviews/:id") review(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.operations.moderate(user, id, input);
  }
  @Delete("reviews/:id") deleteReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.operations.moderate(user, id);
  }
  @Get("access") access(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.access(user);
  }
  @Get("dashboard") dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.dashboard(user);
  }
  @Get("analytics") analytics(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.analytics(user, query);
  }
  @Get("products") products(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.listProducts(user, query);
  }
  @Post("products") createProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.admin.saveProduct(user, input);
  }
  @Get("products/options") productOptions(
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.productOptions(user);
  }
  @Get("products/lookup") productLookup(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.productLookup(user, query);
  }
  @Post("products/bulk") bulkProducts(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.admin.bulkProducts(user, input);
  }
  @Get("products/:id") product(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.admin.product(user, id);
  }
  @Patch("products/:id") updateProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
    @Headers("if-match") expectedVersion?: string,
  ) {
    return this.admin.saveProduct(user, input, id, expectedVersion);
  }
  @Delete("products/:id") deleteProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.admin.deleteProduct(user, id);
  }
  @Patch("inventory/:id") inventory(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.admin.inventory(user, id, input);
  }
  @Get("inventory-history") inventoryHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.history(user, "inventoryTransactions", query);
  }
  @Get("activity") activity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.history(user, "activityLogs", query);
  }
  @Get("notifications") notifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.history(user, "notifications", query);
  }
  @Patch("notifications/:id") read(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.admin.readNotification(user, id);
  }
  @Get("customers") customers(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.customers(user, query);
  }
  @Get("customers/:id") customer(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.admin.customer(user, id);
  }
  @Patch("customers/:id") updateCustomer(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.admin.updateUser(user, id, input);
  }
  @Get("admins") admins(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, string>,
  ) {
    return this.admin.customers(user, query, true);
  }
  @Post("admins") createAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.admin.createAdmin(user, input);
  }
  @Patch("admins/:id") updateAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.admin.updateUser(user, id, input, true);
  }
  @Get(":kind") records(
    @CurrentUser() user: AuthenticatedUser,
    @Param("kind") kind: string,
  ) {
    return this.admin.listRecords(user, resource(kind));
  }
  @Post(":kind") create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("kind") kind: string,
    @Body() input: unknown,
  ) {
    return this.admin.saveRecord(user, resource(kind), input);
  }
  @Patch(":kind/:id") update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("kind") kind: string,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.admin.saveRecord(user, resource(kind), input, id);
  }
  @Delete(":kind/:id") @HttpCode(200) remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("kind") kind: string,
    @Param("id") id: string,
  ) {
    return this.admin.deleteRecord(user, resource(kind), id);
  }
}
