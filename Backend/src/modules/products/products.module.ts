import { Module } from '@nestjs/common';
import { ProductsController, SearchController } from './products.controller';
import { ProductsService } from './products.service';

@Module({ controllers: [ProductsController, SearchController], providers: [ProductsService] })
export class ProductsModule {}
