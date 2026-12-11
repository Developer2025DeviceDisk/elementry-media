import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Public } from '../../common/security/access';
import { ProductQuery } from './products.dto';
import { ProductsService } from './products.service';

@Public()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}
  @Get() list(@Query() query: ProductQuery) { return this.products.list(query); }
  @Get('featured') featured(@Query() query: ProductQuery) { return this.products.list(query,'featured'); }
  @Get('slug/:slug') bySlug(@Param('slug') slug: string) { return this.products.bySlug(slug); }
  @Get(':id/related') related(@Param('id',new ParseUUIDPipe()) id:string){return this.products.related(id);}
  @Get(':id') detail(@Param('id', new ParseUUIDPipe()) id: string) { return this.products.detail(id); }
}

@Public()
@Controller('search')
export class SearchController {
  constructor(private readonly products: ProductsService) {}
  @Get('suggestions') suggestions(@Query() query: ProductQuery) { return this.products.suggestions(query); }
}
