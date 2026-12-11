import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Decimal128, Document, Filter, Sort } from 'mongodb';
import { Environment } from '../../config/environment';
import { MongoDbService } from '../../infrastructure/mongodb/mongodb.service';
import { ProductDocument } from '../../infrastructure/mongodb/models';
import { serializeMoney } from '../../infrastructure/mongodb/money';
import { CacheService } from '../../infrastructure/redis/cache.service';
import { ProductQuery } from './products.dto';
import {publishedProducts} from './product-visibility';
import {categorySlugs} from './category-tree';

export function serializeProduct(p: ProductDocument) {
  return { id: p._id, sku: p.sku, name: p.name, ...(p.brand ? { brand: p.brand } : {}), description: p.description,
    ...('rating' in p && typeof p.rating === 'number' ? { rating: p.rating } : {}),
    ...(p.regularPrice ? { regularPrice: serializeMoney(p.regularPrice) } : {}),
    ...(p.category ? { category: p.category } : {}),
    ...(p.subcategory ? {subcategory:p.subcategory}:{}),
    status:p.status ?? (p.active?'active':'inactive'),
    ...(p.relatedProductIds ? {relatedProductIds:p.relatedProductIds}:{}),
    ...(p.availability ? { availability: p.availability } : {}),
    ...(p.images ? { images: p.images } : {}),
    ...(p.videos ? { videos: p.videos } : {}),
    ...(p.features ? { features: p.features } : {}),
    ...(p.specifications ? { specifications: p.specifications } : {}),
    ...(p.useCases ? { useCases: p.useCases } : {}),
    ...(p.faqs ? { faqs: p.faqs } : {}),
    ...(p.accessories ? { accessories: p.accessories } : {}),
    ...(p.manufacturerUrl ? { manufacturerUrl: p.manufacturerUrl } : {}),
    ...(p.slug ? { slug: p.slug } : {}), ...(p.shortDescription ? { shortDescription: p.shortDescription } : {}),
    ...(p.tags ? { tags: p.tags } : {}), ...(p.flags ? { flags: p.flags } : {}), ...(p.seo ? { seo: p.seo } : {}),
    ...(p.variants ? { variants: p.variants } : {}), ...(p.dimensions ? { dimensions: p.dimensions } : {}),
    ...(p.weight ? { weight: p.weight } : {}), ...(p.material ? { material: p.material } : {}),
    ...(p.lowStockThreshold === undefined ? {} : { lowStockThreshold: p.lowStockThreshold }),
    price: serializeMoney(p.price), currency: p.currency, stock: p.stock, active: p.active,
    createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString() };
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly mongo: MongoDbService,
    private readonly cache: CacheService,
    private readonly config: ConfigService<Environment, true>,
  ) {}
  list(query: ProductQuery, flag?: 'featured') {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    )
      throw new BadRequestException(
        'Minimum price cannot exceed maximum price',
      );
    const q = query.q?.trim() || undefined;
    const brand = query.brand?.trim() || undefined;
    const category = query.category?.trim().toLowerCase() || undefined;
    // Read the source after admin writes; do not serve stale prices, stock or visibility.
    return this.cache.remember(
      `products:v4:${flag ?? ''}:${query.page}:${query.limit}:${encodeURIComponent(q ?? '')}:${encodeURIComponent(brand ?? '')}:${encodeURIComponent(category ?? '')}:${query.minPrice ?? ''}:${query.maxPrice ?? ''}:${query.rating ?? ''}:${query.sort ?? ''}`,
      0,
      async () => {
        // Treat search as a literal substring, not a user-controlled regex.
        const escaped = q?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedBrand = brand?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const categoryNames = category
          ? await categorySlugs(this.mongo.db, category)
          : [];
        const filter: Filter<ProductDocument> = {
          ...publishedProducts,
          ...(flag ? { flags: flag } : {}),
          ...(category
            ? {
                $and: [
                  {
                    $or: [
                      { category: { $in: categoryNames } },
                      { subcategory: { $in: categoryNames } },
                    ],
                  },
                ],
              }
            : {}),
          ...(escapedBrand
            ? { brand: { $regex: `^${escapedBrand}$`, $options: 'i' } }
            : {}),
          ...(escaped
            ? {
                $or: ['name', 'sku', 'description'].map((field) => ({
                  [field]: { $regex: escaped, $options: 'i' },
                })),
              }
            : {}),
        };
        if (query.minPrice !== undefined || query.maxPrice !== undefined)
          filter.price = {
            ...(query.minPrice !== undefined
              ? { $gte: Decimal128.fromString(String(query.minPrice)) }
              : {}),
            ...(query.maxPrice !== undefined
              ? { $lte: Decimal128.fromString(String(query.maxPrice)) }
              : {}),
          };
        const order: Sort =
          query.sort === 'price-asc'
            ? { price: 1, _id: 1 }
            : query.sort === 'price-desc'
              ? { price: -1, _id: -1 }
              : { createdAt: -1, _id: -1 };
        let products: ProductDocument[];
        if (query.rating !== undefined || query.sort === 'rating') {
          products = await this.mongo.products
            .aggregate<ProductDocument>([
              { $match: filter },
              ...this.ratingStages(),
              ...(query.rating !== undefined
                ? [{ $match: { rating: { $gte: query.rating } } }]
                : []),
              {
                $sort:
                  query.sort === 'rating' ? { rating: -1, _id: -1 } : order,
              },
              { $skip: (query.page - 1) * query.limit },
              { $limit: query.limit },
            ])
            .toArray();
        } else {
          products = await this.mongo.products
            .find(filter)
            .sort(order)
            .skip((query.page - 1) * query.limit)
            .limit(query.limit)
            .toArray();
          products = await this.withRatings(products);
        }
        return {
          data: products.map(serializeProduct),
          page: query.page,
          limit: query.limit,
        };
      },
    );
  }
  private ratingStages(): Document[] {
    return [
      {
        $lookup: {
          from: 'adminRecords',
          localField: '_id',
          foreignField: 'data.productId',
          pipeline: [
            { $match: { kind: 'reviews', 'data.status': 'APPROVED' } },
            { $group: { _id: null, average: { $avg: '$data.rating' } } },
          ],
          as: 'reviewSummary',
        },
      },
      {
        $set: {
          rating: { $ifNull: [{ $first: '$reviewSummary.average' }, 0] },
        },
      },
      { $unset: 'reviewSummary' },
    ];
  }
  private async withRatings(
    products: ProductDocument[],
  ): Promise<ProductDocument[]> {
    if (!products.length) return products;
    const rows = await this.mongo.products
      .aggregate<ProductDocument & { rating: number }>([
        { $match: { _id: { $in: products.map((p) => p._id) } } },
        ...this.ratingStages(),
        { $project: { _id: 1, rating: 1 } },
      ])
      .toArray();
    const ratings = new Map(rows.map((p) => [p._id, p.rating]));
    return products.map((p) => ({ ...p, rating: ratings.get(p._id) ?? 0 }));
  }
  async suggestions(query: ProductQuery) {
    const result = await this.list({ ...query, page: 1, limit: 8 });
    return result.data.map((p) => ({
      label: p.name,
      slug:
        p.slug ??
        `${p.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')}--${p.id}`,
    }));
  }
  async detail(id: string) {
    return this.cache.remember(`product:v3:${id}`, 0, async () => {
      const product = await this.mongo.products.findOne({
        _id: id,
        ...publishedProducts,
      });
      if (!product) throw new NotFoundException('Product not found');
      return serializeProduct((await this.withRatings([product]))[0]);
    });
  }
  async bySlug(slug: string) {
    const p = await this.mongo.products.findOne({ slug, ...publishedProducts });
    if (!p) throw new NotFoundException('Product not found');
    return serializeProduct((await this.withRatings([p]))[0]);
  }
  async related(id: string) {
    const product = await this.mongo.products.findOne({
      _id: id,
      ...publishedProducts,
    });
    if (!product) throw new NotFoundException('Product not found');
    const ids = product.relatedProductIds ?? [];
    const rows = await this.mongo.products
      .find({ _id: { $in: ids, $ne: id }, ...publishedProducts })
      .toArray();
    const rated = await this.withRatings(rows);
    return {
      data: ids.flatMap((id) => {
        const p = rated.find((p) => p._id === id);
        return p ? [serializeProduct(p)] : [];
      }),
      page: 1,
      limit: 30,
    };
  }
}
