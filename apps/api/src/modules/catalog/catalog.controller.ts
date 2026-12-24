import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { productNotifySchema } from '@hijabigift/validation';
import { CatalogService } from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Get('collections')
  collections() {
    return this.catalog.collections();
  }

  @Get('size-charts')
  sizeCharts() {
    return this.catalog.sizeCharts(true);
  }

  @Get('products')
  products(
    @Query('category') category?: string,
    @Query('collection') collection?: string,
    @Query('q') q?: string,
    @Query('occasion') occasion?: string,
    @Query('audience') audience?: string,
    @Query('sort') sort?: string,
    @Query('sku') sku?: string,
    @Query('size') size?: string,
    @Query('color') color?: string,
    @Query('inStock') inStock?: string,
    @Query('forSale') forSale?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const parsed = limit ? Number(limit) : undefined;
    return this.catalog.list({
      category,
      collection,
      q,
      occasion,
      audience,
      sort,
      sku,
      size,
      color,
      inStock: inStock === '1' || inStock === 'true',
      forSale: forSale === '1' || forSale === 'true',
      cursor,
      limit: Number.isFinite(parsed) ? parsed : undefined,
    });
  }

  @Get('products/:slug')
  product(@Param('slug') slug: string) {
    return this.catalog.bySlug(slug);
  }

  @Post('products/:slug/notify')
  notify(@Param('slug') slug: string, @Body() body: unknown) {
    const dto = productNotifySchema.parse(body);
    return this.catalog.notify(slug, dto.email, dto.variantId);
  }
}
