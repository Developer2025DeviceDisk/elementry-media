import { Module } from '@nestjs/common';
import { AccountController, AccountOperationsController, CustomerOrdersController, CustomerWishlistController } from './account.controller';
import { AccountService } from './account.service';
import { PasswordService } from '../auth/password.service';
import { AdminModule } from '../admin/admin.module';
import { AdminSecurityController } from './admin-security.controller';

@Module({ imports: [AdminModule], controllers: [AccountController, CustomerOrdersController, CustomerWishlistController, AccountOperationsController, AdminSecurityController], providers: [AccountService, PasswordService] })
export class AccountModule {}
