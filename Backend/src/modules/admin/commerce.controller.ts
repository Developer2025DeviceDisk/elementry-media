import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { AuthenticatedUser, CurrentUser } from "../../common/security/access";
import { CommerceService } from "./commerce.service";

@Controller("cart")
export class CartController {
  constructor(private readonly commerce: CommerceService) {}
  @Get() cart(@CurrentUser() user: AuthenticatedUser) {
    return this.commerce.getCart(user);
  }
  @Post("items") add(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.commerce.mutateCart(user, "add", input);
  }
  @Patch("items/:id") update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: unknown,
  ) {
    return this.commerce.mutateCart(user, "update", input, id);
  }
  @Delete("items/:id") remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.commerce.mutateCart(user, "remove", undefined, id);
  }
  @Delete() clear(@CurrentUser() user: AuthenticatedUser) {
    return this.commerce.mutateCart(user, "clear");
  }
  @Post("coupon") coupon(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.commerce.mutateCart(user, "coupon", input);
  }
  @Delete("coupon") removeCoupon(@CurrentUser() user: AuthenticatedUser) {
    return this.commerce.mutateCart(user, "removeCoupon");
  }
}
@Controller()
export class CheckoutController {
  constructor(private readonly commerce: CommerceService) {}
  @Post("checkout/quote") @HttpCode(200) quote(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.commerce.quote(user, input);
  }
  @Post("orders") checkout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: unknown,
  ) {
    return this.commerce.checkout(user, input);
  }
}
