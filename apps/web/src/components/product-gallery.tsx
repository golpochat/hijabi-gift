'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { PDP_IMAGE_SIZES, StorefrontImage } from '@/components/storefront-image';
import { ProductStatusBadge, type ProductStatus } from '@/components/product-status-badge';

export function ProductGallery({
  images,
  status,
}: {
  images: { url: string; alt: string }[];
  status?: ProductStatus | null;
}) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const startX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const current = images[index] ?? images[0];
  const count = images.length;

  function go(next: number) {
    if (!count) return;
    setIndex((next + count) % count);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    startX.current = event.clientX;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (startX.current == null) return;
    const delta = event.clientX - startX.current;
    startX.current = null;
    if (Math.abs(delta) < 40) {
      if (event.pointerType !== 'mouse') setLightbox(true);
      return;
    }
    go(delta < 0 ? index + 1 : index - 1);
  }

  function onMouseMove(event: PointerEvent<HTMLDivElement>) {
    const stage = stageRef.current;
    if (!stage) return;
    const box = stage.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    stage.style.setProperty('--pdp-zoom-x', `${Math.min(100, Math.max(0, x))}%`);
    stage.style.setProperty('--pdp-zoom-y', `${Math.min(100, Math.max(0, y))}%`);
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(index + 1);
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(index - 1);
    }
    if (event.key === 'Escape') setLightbox(false);
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setLightbox(true);
    }
  }

  useEffect(() => {
    if (!lightbox) return;
    function onEsc(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setLightbox(false);
      if (event.key === 'ArrowRight') setIndex((current) => (current + 1) % count);
      if (event.key === 'ArrowLeft') setIndex((current) => (current - 1 + count) % count);
    }
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [lightbox, index, count]);

  return (
    <div>
      <div
        ref={stageRef}
        className="pdp-zoom-stage relative aspect-[3/4] overflow-hidden rounded-3xl bg-ink/5"
        tabIndex={0}
        role="group"
        aria-label={count > 1 ? `Product photos, ${index + 1} of ${count}` : 'Product photo'}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerMove={onMouseMove}
        onKeyDown={onKey}
      >
        {current ? (
          <div className="pdp-zoom-image absolute inset-0">
            <StorefrontImage src={current.url} alt={current.alt} sizes={PDP_IMAGE_SIZES} priority />
          </div>
        ) : null}
        {status ? <ProductStatusBadge status={status} size="pdp" /> : null}
        {count > 1 ? (
          <>
            <button
              type="button"
              className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink md:flex"
              aria-label="Previous photo"
              onClick={() => go(index - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink md:flex"
              aria-label="Next photo"
              onClick={() => go(index + 1)}
            >
              ›
            </button>
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-xs text-ink">
              {index + 1} / {count}
            </p>
          </>
        ) : null}
      </div>
      {count > 1 ? (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {images.map((image, i) => (
            <li key={`${image.url}-${i}`}>
              <button
                type="button"
                className={`relative aspect-square w-full overflow-hidden rounded-xl border ${i === index ? 'border-accent' : 'border-ink/10'}`}
                aria-label={`View image ${i + 1}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                <StorefrontImage src={image.url} alt={image.alt} sizes="20vw" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {lightbox && current ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/80 p-4" role="dialog" aria-modal="true" aria-label="Enlarged product photo">
          <button type="button" className="absolute inset-0" aria-label="Close photo" onClick={() => setLightbox(false)} />
          <div
            className="pdp-lightbox relative z-10 aspect-[3/4] w-full max-w-lg overflow-hidden rounded-3xl bg-ink"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
          >
            <StorefrontImage src={current.url} alt={current.alt} sizes="100vw" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
