"use client";

/**
 * Product image gallery: main image with prev/next + click-to-advance, and a
 * thumbnail strip. Fully client-side; images are preloaded server-passed URLs.
 */
import { useState } from "react";

type Img = { url: string; alt: string };

export function ProductGallery({ images, name }: { images: Img[]; name: string }) {
  const [idx, setIdx] = useState(0);

  if (images.length === 0) {
    return (
      <div className="card aspect-square overflow-hidden">
        <span className="grid h-full place-items-center text-6xl text-muted">+</span>
      </div>
    );
  }

  const active = images[Math.min(idx, images.length - 1)];
  const go = (delta: number) => setIdx((i) => (i + delta + images.length) % images.length);

  return (
    <div className="space-y-3">
      <div className="relative card aspect-square overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={active.url} alt={active.alt || name} className="h-full w-full cursor-zoom-in object-cover"
          onClick={() => images.length > 1 && go(1)} />
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="تصویر قبلی"
              className="absolute end-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg shadow hover:bg-white">
              ›
            </button>
            <button type="button" onClick={() => go(1)} aria-label="تصویر بعدی"
              className="absolute start-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg shadow hover:bg-white">
              ‹
            </button>
            <span className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white" dir="ltr">
              {idx + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="تصاویر محصول">
          {images.map((img, i) => (
            <button key={img.url + i} type="button" role="tab" aria-selected={i === idx} aria-label={`تصویر ${i + 1}`}
              onClick={() => setIdx(i)}
              className={`h-20 w-20 shrink-0 overflow-hidden rounded-card border-2 transition ${i === idx ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
