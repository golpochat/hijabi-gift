# Runbook — product CSV

1. Open `/admin/products`.
2. Export styles or SKUs, or download a blank template from Import CSV.
3. Import the style file first. `title` and `category` are required. The category must already exist.
4. Import the SKU file next. Each row needs `slug`, `sku`, `size`, `color`, and `price_eur`.
5. Photo URLs are optional on the style file: `photo_url_1` to `photo_url_5`, with optional `photo_color_1` to `photo_color_5`. Use one URL or several. Leave them blank and add photos later on Photos.
6. A photo URL may be `https://…`, a shop path such as `/products/everyday-chiffon-hijab.jpg`, or an existing `/api/v1/media/…` file. https photos are downloaded onto this server.
7. If a style already has photos, CSV import leaves those photos alone.
8. New styles stay unpublished unless `published` is `true`.
9. Stock quantities are not imported. Receive, transfer, adjust, or stocktake after the SKUs exist.
10. Blank cells on an existing style or SKU keep the current value.
