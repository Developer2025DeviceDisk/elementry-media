import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ProductQuery {
  @IsOptional() @IsString() @MaxLength(100)
  q?: string;

  @IsOptional() @IsString() @MaxLength(100)
  brand?: string;

  @IsOptional() @IsString() @MaxLength(100)
  category?: string;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(9999999999.99)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(9999999999.99)
  maxPrice?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(5)
  rating?: number;

  @IsOptional() @IsIn(['newest', 'price-asc', 'price-desc', 'rating'])
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'rating';

  @Type(() => Number) @IsInt() @Min(1) @Max(1000)
  page = 1;

  @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;
}
