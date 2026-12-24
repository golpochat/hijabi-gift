'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import {
  DataTable,
  FilterTabs,
  IconButton,
  JobCard,
  Modal,
  PrimaryButton,
  RowActions,
  Td,
  Toggle,
} from '@/components/dashboard-ui';
import { CatalogCsvButtons } from '@/components/catalog-csv';
import { ProductPhotos } from '@/components/product-photos';
import {
  ProductEditor,
  type AdminCategory,
  type AdminProduct,
  type StyleCreateInput,
  type StyleSaveInput,
  type StyleVariantInput,
} from '@/components/product-editor';
import { ProductHub } from '@/components/product-hub';
import { catalogPriceLabel } from '@/lib/catalog';
import { uniqueColors, uniqueSizes } from '@hijabigift/utils';
import { hasPerm } from '@/lib/rbac';
import { prepareProductImage, prepareProductVideo } from '@/lib/product-image';
import { useSession } from '@/components/session-provider';

type ProductImage = { id: string; url: string; alt: string; color?: string | null };
type Product = AdminProduct & { images?: ProductImage[]; videoUrl?: string | null };

export default function AdminProducts() {
  const { me } = useSession();
  const canWrite = hasPerm(me, 'catalog.write');
  const [filter, setFilter] = useState('all');
  const { data, error, loading, reload, setData } = useConsoleQuery<Product[]>('/admin/products', 'Could not load products');
  const cats = useConsoleQuery<AdminCategory[]>('/catalog/categories', 'Could not load categories');
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [variantFor, setVariantFor] = useState<Product | null>(null);
  const [photosFor, setPhotosFor] = useState<Product | null>(null);
  const [hubFor, setHubFor] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const openedHub = useRef(false);
  const rows = data ?? [];
  const categories = cats.data ?? [];
  const visible = useMemo(() => {
    if (filter === 'unpublished') return rows.filter((row) => !row.published);
    if (filter === 'nophoto') return rows.filter((row) => !(row.images ?? []).length);
    return rows;
  }, [filter, rows]);
  const photoProduct = photosFor ? (rows.find((row) => row.id === photosFor.id) ?? photosFor) : null;
  const hubProduct = hubFor ? (rows.find((row) => row.id === hubFor.id) ?? hubFor) : null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('filter');
    if (next === 'unpublished' || next === 'nophoto') setFilter(next);
    if (openedHub.current || !rows.length) return;
    const id = params.get('hub');
    if (!id) return;
    const row = rows.find((item) => item.id === id);
    if (row) {
      setHubFor(row);
      openedHub.current = true;
    }
  }, [rows]);

  async function createProduct(payload: StyleCreateInput) {
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const product = (await res.json().catch(() => null)) as Product | { message?: string };
    setBusy(false);
    if (!res.ok || !product || !('id' in product)) {
      setFormError(apiErrorMessage(product, 'Could not create this product.'));
      return;
    }
    setCreating(false);
    reload();
    setPhotosFor(product);
  }

  async function saveProduct(payload: StyleSaveInput) {
    if (!editing) return;
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products/${editing.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        categoryId: payload.categoryId,
        occasion: payload.occasion,
        audience: payload.audience,
        comingSoon: payload.comingSoon,
        releaseAt: payload.releaseAt,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setBusy(false);
      setFormError(apiErrorMessage(body, 'Could not update this product.'));
      return;
    }
    for (const row of payload.variants) {
      const original = editing.variants.find((item) => item.id === row.id);
      if (
        original &&
        original.sku === row.sku &&
        original.priceCents === row.priceCents &&
        (original.compareAtCents ?? null) === row.compareAtCents &&
        (original.costCents ?? 0) === row.costCents &&
        original.active === row.active &&
        (original.preorderLimit ?? 0) === row.preorderLimit
      ) {
        continue;
      }
      const variantRes = await fetch(`${API}/admin/products/${editing.id}/variants/${row.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: row.sku,
          priceCents: row.priceCents,
          compareAtCents: row.compareAtCents,
          costCents: row.costCents,
          active: row.active,
          preorderLimit: row.preorderLimit,
        }),
      });
      if (!variantRes.ok) {
        const variantBody = await variantRes.json().catch(() => null);
        setBusy(false);
        setFormError(apiErrorMessage(variantBody, 'Product saved; one SKU could not be updated.'));
        reload();
        return;
      }
    }
    setBusy(false);
    setEditing(null);
    reload();
  }

  async function addVariants(variants: StyleVariantInput[]) {
    if (!variantFor) return;
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products/${variantFor.id}/variants`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variants }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not add these SKUs.'));
      return;
    }
    setVariantFor(null);
    reload();
  }

  async function addPhotos(files: File[]) {
    if (!photosFor || !files.length) return;
    setFormError('');
    setBusy(true);
    try {
      for (const file of files) {
        const prepared = await prepareProductImage(file);
        const data = new FormData();
        data.append('file', prepared);
        data.append('alt', photosFor.title);
        const res = await fetch(`${API}/admin/products/${photosFor.id}/images`, {
          method: 'POST',
          credentials: 'include',
          body: data,
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          setFormError(apiErrorMessage(payload, 'Could not upload this photo.'));
          reload();
          return;
        }
      }
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not upload this photo.');
    } finally {
      setBusy(false);
    }
  }

  async function setPhotoColor(imageId: string, color: string) {
    if (!photosFor) return;
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products/${photosFor.id}/images/${imageId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ color: color || null }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not tag this photo.'));
      return;
    }
    reload();
  }

  async function removePhoto(imageId: string) {
    if (!photosFor) return;
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products/${photosFor.id}/images/${imageId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not remove this photo.'));
      return;
    }
    reload();
  }

  async function addVideo(file: File) {
    if (!photosFor) return;
    setFormError('');
    setBusy(true);
    try {
      const prepared = await prepareProductVideo(file);
      const data = new FormData();
      data.append('file', prepared);
      const res = await fetch(`${API}/admin/products/${photosFor.id}/video`, {
        method: 'POST',
        credentials: 'include',
        body: data,
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(apiErrorMessage(payload, 'Could not upload this video.'));
        return;
      }
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not upload this video.');
    } finally {
      setBusy(false);
    }
  }

  async function removeVideo() {
    if (!photosFor) return;
    if (!window.confirm('Remove the video from this style?')) return;
    setFormError('');
    setBusy(true);
    const res = await fetch(`${API}/admin/products/${photosFor.id}/video`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not remove this video.'));
      return;
    }
    reload();
  }

  async function removeAllPhotos() {
    if (!photosFor) return;
    const images = photoProduct?.images ?? [];
    if (!images.length) return;
    if (!window.confirm('Remove all photos from this style?')) return;
    setFormError('');
    setBusy(true);
    for (const image of images) {
      const res = await fetch(`${API}/admin/products/${photosFor.id}/images/${image.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setBusy(false);
        setFormError(apiErrorMessage(payload, 'Could not remove these photos.'));
        reload();
        return;
      }
    }
    setBusy(false);
    reload();
  }

  async function setPublished(product: Product, published: boolean) {
    setFormError('');
    if (published && product.variants.filter((row) => row.active).length === 0) {
      setFormError('Add at least one SKU before publishing.');
      return;
    }
    setData((current) =>
      (current ?? []).map((row) => (row.id === product.id ? { ...row, published } : row)),
    );
    const res = await fetch(`${API}/admin/products/${product.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ published }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setData((current) =>
        (current ?? []).map((row) => (row.id === product.id ? { ...row, published: product.published } : row)),
      );
      setFormError(apiErrorMessage(payload, 'Could not update this product.'));
    }
  }

  return (
    <div>
      <PageHeader
        title="Products"
        description="Add a style, tap sizes and colours, and SKUs fill in. Publish when it is ready to sell. Print hang tags from Labels. Stock is on Inventory."
        actions={
          <>
            <CatalogCsvButtons canWrite={canWrite} onImported={() => void reload()} />
            {canWrite ? (
              <PrimaryButton type="button" onClick={() => { setFormError(''); setCreating(true); }}>
                Add product
              </PrimaryButton>
            ) : null}
          </>
        }
      />
      {formError && !creating && !editing && !variantFor && !photosFor && !hubFor ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {formError}
        </p>
      ) : error && rows.length ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mb-4">
        <FilterTabs
          ariaLabel="Product jobs"
          current={filter}
          onChange={(id) => {
            setFilter(id);
            const url = id === 'all' ? '/admin/products' : `/admin/products?filter=${id}`;
            window.history.replaceState(null, '', url);
          }}
          items={[
            { id: 'all', label: 'All' },
            { id: 'unpublished', label: 'Unpublished' },
            { id: 'nophoto', label: 'No photo' },
          ]}
        />
      </div>
      <ConsoleSection
        loading={loading}
        error={rows.length ? '' : error}
        onRetry={reload}
        empty={visible.length === 0}
        emptyTitle={filter === 'unpublished' ? 'No unpublished styles' : filter === 'nophoto' ? 'Every style has a photo' : 'No products'}
        emptyBody={filter === 'all' ? 'Add a product to put it on the Dublin ledger.' : 'Jobs from Overview land on these filters.'}
      >
        <DataTable
          headers={['Title', 'Category', 'SKUs', 'Published', 'Action']}
          cards={visible.map((r) => (
            <JobCard
              key={r.id}
              title={r.title}
              meta={`${r.category?.name ?? 'Uncategorised'}${r.published ? '' : ' · unpublished'}${r.comingSoon ? ' · coming soon' : ''}`}
              actions={
                <RowActions>
                  <IconButton label="Open style" icon="eye" onClick={() => setHubFor(r)} />
                </RowActions>
              }
            />
          ))}
        >
          {visible.map((r) => {
            const sizes = uniqueSizes(r.variants);
            const colors = uniqueColors(r.variants);
            return (
              <tr key={r.id} className="hover:bg-ink/5">
                <Td>
                  <button type="button" className="text-left" onClick={() => setHubFor(r)}>
                    {r.title}
                    <span className="mt-1 block text-xs text-ink/45">
                      {r.slug}
                      {r.comingSoon ? ' · coming soon' : ''}
                    </span>
                  </button>
                </Td>
                <Td muted>{r.category?.name ?? '—'}</Td>
                <Td>
                  {r.variants.length ? (
                    <>
                      <span>
                        {r.variants.length} SKU{r.variants.length === 1 ? '' : 's'} · {catalogPriceLabel(r.variants)}
                      </span>
                      <span className="mt-1 block text-xs text-ink/45">
                        {sizes.join(', ')} / {colors.join(', ')}
                      </span>
                    </>
                  ) : (
                    'None'
                  )}
                </Td>
                <Td nowrap>
                  {canWrite ? (
                    <Toggle
                      checked={r.published}
                      onChange={(next) => void setPublished(r, next)}
                      label={r.published ? 'Unpublish product' : 'Publish product'}
                      showLabel={false}
                    />
                  ) : null}
                </Td>
                <Td nowrap>
                  <RowActions>
                    <IconButton label="Open style" icon="eye" onClick={() => setHubFor(r)} />
                    <IconButton label="Print labels" icon="barcode" href={`/admin/labels?product=${r.id}`} />
                    {canWrite ? (
                      <>
                        <IconButton label="Edit product" icon="edit" onClick={() => { setFormError(''); setEditing(r); }} />
                        <IconButton label="Add SKUs" icon="plus" onClick={() => { setFormError(''); setVariantFor(r); }} />
                        <IconButton label="Photos" icon="photo" onClick={() => { setFormError(''); setPhotosFor(r); }} />
                      </>
                    ) : null}
                  </RowActions>
                </Td>
              </tr>
            );
          })}
        </DataTable>
      </ConsoleSection>

      {hubProduct && !creating && !editing && !variantFor && !photosFor ? (
        <ProductHub
          product={hubProduct}
          canWrite={canWrite}
          onClose={() => setHubFor(null)}
          onEdit={() => {
            setFormError('');
            setEditing(hubProduct);
            setHubFor(null);
          }}
          onAddSkus={() => {
            setFormError('');
            setVariantFor(hubProduct);
            setHubFor(null);
          }}
          onPhotos={() => {
            setFormError('');
            setPhotosFor(hubProduct);
            setHubFor(null);
          }}
        />
      ) : null}

      {creating ? (
        <ProductEditor
          mode="create"
          categories={categories}
          canAddCategory={canWrite}
          busy={busy}
          error={formError}
          onClose={() => setCreating(false)}
          onCreate={(payload) => void createProduct(payload)}
          onSave={() => undefined}
          onAddSkus={() => undefined}
          onCategoryCreated={() => cats.reload()}
        />
      ) : null}

      {editing ? (
        <ProductEditor
          mode="edit"
          product={editing}
          categories={categories}
          canAddCategory={canWrite}
          busy={busy}
          error={formError}
          onClose={() => setEditing(null)}
          onCreate={() => undefined}
          onSave={(payload) => void saveProduct(payload)}
          onAddSkus={() => undefined}
          onCategoryCreated={() => cats.reload()}
        />
      ) : null}

      {variantFor ? (
        <ProductEditor
          mode="add-skus"
          product={variantFor}
          categories={categories}
          busy={busy}
          error={formError}
          onClose={() => setVariantFor(null)}
          onCreate={() => undefined}
          onSave={() => undefined}
          onAddSkus={(payload) => void addVariants(payload)}
        />
      ) : null}

      {photoProduct ? (
        <Modal title={`Photos · ${photoProduct.title}`} onClose={() => setPhotosFor(null)} wide>
          <ProductPhotos
            title={photoProduct.title}
            images={photoProduct.images ?? []}
            colors={uniqueColors(photoProduct.variants)}
            videoUrl={photoProduct.videoUrl}
            busy={busy}
            error={formError}
            onAdd={(files) => void addPhotos(files)}
            onRemove={(imageId) => void removePhoto(imageId)}
            onRemoveAll={() => void removeAllPhotos()}
            onColor={(imageId, color) => void setPhotoColor(imageId, color)}
            onAddVideo={(file) => void addVideo(file)}
            onRemoveVideo={() => void removeVideo()}
            onClose={() => setPhotosFor(null)}
          />
        </Modal>
      ) : null}
    </div>
  );
}
