'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { imagesForSelectedColor } from '@hijabigift/utils';
import { PDP_IMAGE_SIZES, StorefrontImage } from '@/components/storefront-image';
import { ProductStatusBadge, type ProductStatus } from '@/components/product-status-badge';

export function ProductGallery({
  images,
  videoUrl,
  status,
  color,
}: {
  images: { url: string; alt: string; color?: string | null }[];
  videoUrl?: string | null;
  status?: ProductStatus | null;
  color?: string | null;
}) {
  const visibleImages = useMemo(
    () => imagesForSelectedColor(images, color),
    [images, color],
  );
  const slides: { url: string; alt: string; video: boolean }[] = [
    ...visibleImages.map((image) => ({ ...image, video: false })),
    ...(videoUrl ? [{ url: videoUrl, alt: 'Product video', video: true }] : []),
  ];
  const videoIndex = videoUrl ? visibleImages.length : 0;
  const [index, setIndex] = useState(videoUrl ? videoIndex : 0);
  const [lightbox, setLightbox] = useState(false);
  const startX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const colorRef = useRef(color ?? '');
  const current = slides[index] ?? slides[0];
  const count = slides.length;
  const showingVideo = Boolean(current?.video);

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
      if (event.pointerType !== 'mouse' && !showingVideo) setLightbox(true);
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
    if ((event.key === 'Enter' || event.key === ' ') && !showingVideo) {
      event.preventDefault();
      setLightbox(true);
    }
  }

  useEffect(() => {
    const nextColor = color ?? '';
    if (colorRef.current === nextColor) return;
    colorRef.current = nextColor;
    setIndex(0);
    setLightbox(false);
  }, [color]);

  useEffect(() => {
    if (index >= count) setIndex(Math.max(0, count - 1));
  }, [count, index]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showingVideo) return;
    video.muted = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    void video.play().catch(() => undefined);
  }, [showingVideo, current?.url]);

  useEffect(() => {
    if (!lightbox) return;
    function onEsc(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setLightbox(false);
      if (event.key === 'ArrowRight') setIndex((currentIndex) => (currentIndex + 1) % count);
      if (event.key === 'ArrowLeft') setIndex((currentIndex) => (currentIndex - 1 + count) % count);
    }
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [lightbox, index, count]);

  return (
    <div>
      <div
        ref={stageRef}
        className={`relative aspect-[3/4] overflow-hidden rounded-3xl bg-ink/5 ${showingVideo ? '' : 'pdp-zoom-stage'}`}
        tabIndex={0}
        role="group"
        aria-label={count > 1 ? `Product media, ${index + 1} of ${count}` : showingVideo ? 'Product video' : 'Product photo'}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerMove={onMouseMove}
        onKeyDown={onKey}
      >
        {current?.video ? (
          <video
            ref={videoRef}
            className="pdp-video absolute inset-0 h-full w-full"
            src={current.url}
            muted
            playsInline
            loop
            controls
          />
        ) : current ? (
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
              aria-label="Previous media"
              onClick={() => go(index - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink md:flex"
              aria-label="Next media"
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
          {slides.map((slide, i) => (
            <li key={`${slide.url}-${i}`}>
              <button
                type="button"
                className={`relative aspect-square w-full overflow-hidden rounded-xl border ${i === index ? 'border-accent' : 'border-ink/10'}`}
                aria-label={slide.video ? 'View video' : `View image ${i + 1}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                {slide.video ? (
                  <span className="flex h-full items-center justify-center bg-ink text-xs text-cream">Video</span>
                ) : (
                  <StorefrontImage src={slide.url} alt={slide.alt} sizes="20vw" />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {lightbox && current && !current.video ? (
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
