import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { PasswordService } from "../auth/password.service";
import { CategoriesController, ContentController } from "./content.controller";
import { OperationsService } from "./operations.service";
import { CommerceService } from "./commerce.service";
import { CartController, CheckoutController } from "./commerce.controller";
import { MediaController } from "./media.controller";
import { ReviewsController } from "./reviews.controller";
import { SiteContentMigration } from "./site-content.migration";
import {ProductCollectionsMigration} from './product-collections.migration';

@Module({
  controllers: [
    MediaController,
    AdminController,
    ContentController,
    CategoriesController,
    CartController,
    CheckoutController,
    ReviewsController,
  ],
  providers: [
    AdminService,
    OperationsService,
    CommerceService,
    PasswordService,
    SiteContentMigration,
    ProductCollectionsMigration,
  ],
  exports: [AdminService, OperationsService],
})
export class AdminModule {}
