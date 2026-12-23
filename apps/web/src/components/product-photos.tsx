'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { IconButton, PrimaryButton, SecondaryButton, Select } from '@/components/dashboard-ui';
import {
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_MAX,
  PRODUCT_VIDEO_ACCEPT,
  filesFromDataTransfer,
  isProductImageFile,
} from '@/lib/product-image';

export type ProductPhoto = { id: string; url: string; alt: string; color?: string | null };

export function ProductPhotos({
  title,
  images,
  colors,
  videoUrl,
  busy,
  error,
  onAdd,
  onRemove,
  onRemoveAll,
  onColor,
  onAddVideo,
  onRemoveVideo,
  onClose,
}: {
  title: string;
  images: ProductPhoto[];
  colors: string[];
  videoUrl?: string | null;
  busy: boolean;
  error: string;
  onAdd: (files: File[]) => void;
  onRemove: (imageId: string) => void;
  onRemoveAll: () => void;
  onColor: (imageId: string, color: string) => void;
  onAddVideo: (file: File) => void;
  onRemoveVideo: () => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');
  const remaining = Math.max(0, PRODUCT_IMAGE_MAX - images.length);
  const atLimit = remaining === 0;

  useEffect(() => {
    setLocalError('');
  }, [images.length, busy]);

  function takeFiles(list: File[]) {
    setLocalError('');
    if (busy) return;
    if (atLimit) {
      setLocalError(`A style can have up to ${PRODUCT_IMAGE_MAX} photos.`);
      return;
    }
    const imagesOnly = list.filter(isProductImageFile);
    if (!imagesOnly.length) {
      setLocalError('Use JPEG, PNG, or WebP photos.');
      return;
    }
    const next = imagesOnly.slice(0, remaining);
    if (imagesOnly.length > remaining) {
      setLocalError(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added.`);
    }
    onAdd(next);
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    const files = filesFromDataTransfer(event.clipboardData);
    if (!files.length) return;
    event.preventDefault();
    takeFiles(files);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    takeFiles(filesFromDataTransfer(event.dataTransfer));
  }

  return (
    <div onPaste={onPaste}>
      {error || localError ? (
        <p className="mb-3 text-sm text-red-700" role="alert">
          {error || localError}
        </p>
      ) : null}
      <p className="mb-3 text-sm text-ink/70">
        JPEG, PNG, or WebP. Photos are resized to 2 MB or smaller. Up to {PRODUCT_IMAGE_MAX} photos. The first photo is the
        storefront image. Tag a colour so the product page can change with the colour choice. Shared photos stay visible
        for every colour. Paste, drop, or use the camera.
      </p>

      {images.length ? (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, index) => (
            <li key={image.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-accent/5">
              <div className="relative">
                <img src={image.url} alt={image.alt || title} className="aspect-square w-full object-cover" />
                {index === 0 ? (
                  <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs text-cream">Cover</span>
                ) : null}
                <div className="absolute right-1 top-1 rounded-lg bg-white/90">
                  <IconButton
                    label="Remove photo"
                    icon="trash"
                    tone="danger"
                    disabled={busy}
                    onClick={() => onRemove(image.id)}
                  />
                </div>
              </div>
              <label className="block p-2 text-xs text-ink/70">
                Colour
                <Select
                  className="mt-1"
                  value={image.color ?? ''}
                  disabled={busy}
                  placeholder="Shared"
                  options={[{ value: '', label: 'Shared' }, ...colors.map((color) => ({ value: color, label: color }))]}
                  onChange={(value) => onColor(image.id, value)}
                />
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-ink/55">No photos yet.</p>
      )}

      <div
        tabIndex={0}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`mb-4 rounded-2xl border border-dashed px-4 py-6 text-center outline-none ${
          dragging ? 'border-accent bg-accent/10' : 'border-ink/20 bg-accent/5'
        } ${atLimit ? 'opacity-60' : ''}`}
      >
        <p className="text-sm text-ink/70">
          {atLimit
            ? `This style already has ${PRODUCT_IMAGE_MAX} photos.`
            : `Drop or paste photos here. ${remaining} slot${remaining === 1 ? '' : 's'} left.`}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <PrimaryButton type="button" disabled={busy || atLimit} onClick={() => fileRef.current?.click()}>
            {busy ? 'Uploading…' : 'Add photos'}
          </PrimaryButton>
          <SecondaryButton type="button" disabled={busy || atLimit} onClick={() => cameraRef.current?.click()}>
            Take photo
          </SecondaryButton>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={PRODUCT_IMAGE_ACCEPT}
          multiple
          className="sr-only"
          onChange={(event) => {
            takeFiles([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = '';
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="sr-only"
          onChange={(event) => {
            takeFiles([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = '';
          }}
        />
      </div>

      <div className="mb-4 rounded-2xl border border-ink/10 bg-white p-4">
        <p className="text-sm text-ink/70">Optional silent MP4, about 10 seconds, up to 20 MB. Make this in Photoroom, then upload it here.</p>
        {videoUrl ? (
          <video className="mt-3 max-h-64 w-full rounded-2xl bg-ink object-cover" src={videoUrl} muted playsInline controls />
        ) : (
          <p className="mt-3 text-sm text-ink/55">No video yet.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <SecondaryButton type="button" disabled={busy} onClick={() => videoRef.current?.click()}>
            {videoUrl ? 'Replace video' : 'Add video'}
          </SecondaryButton>
          {videoUrl ? (
            <SecondaryButton type="button" disabled={busy} onClick={onRemoveVideo}>
              Remove video
            </SecondaryButton>
          ) : null}
        </div>
        <input
          ref={videoRef}
          type="file"
          accept={PRODUCT_VIDEO_ACCEPT}
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) onAddVideo(file);
          }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {images.length ? (
          <SecondaryButton type="button" disabled={busy} onClick={onRemoveAll}>
            Remove all
          </SecondaryButton>
        ) : null}
        <SecondaryButton type="button" onClick={onClose}>
          Done
        </SecondaryButton>
      </div>
    </div>
  );
}
