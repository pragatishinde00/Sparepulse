import { useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { PartImage } from '../../types';

interface ImageGalleryProps {
  images: PartImage[];
  alt: string;
  heightClass?: string;
  compact?: boolean;
  showThumbnails?: boolean;
}

export function ImageGallery({
  images,
  alt,
  heightClass = 'h-40',
  compact = false,
  showThumbnails = true,
}: ImageGalleryProps) {
  const [index, setIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());

  const safeImages = images.length > 0 ? images : [];
  const clampedIdx = safeImages.length > 0 ? Math.min(index, safeImages.length - 1) : 0;
  const active = safeImages[clampedIdx];
  const hasMultiple = safeImages.length > 1;

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((i) => (i - 1 + safeImages.length) % safeImages.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((i) => (i + 1) % safeImages.length);
  };

  if (!active) {
    return (
      <div
        className={`w-full ${heightClass} flex flex-col items-center justify-center gap-1 text-xs`}
        style={{ backgroundColor: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)' }}
      >
        <ImageOff className="w-6 h-6 opacity-50" aria-hidden="true" />
        <span>No image</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className={`relative w-full ${heightClass} overflow-hidden bg-slate-900`}>
        {failedUrls.has(active.url) ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-xs text-slate-300">
            <ImageOff className="w-6 h-6 opacity-60" />
            <span>{active.label || alt}</span>
          </div>
        ) : (
          <img
            src={active.url}
            alt={active.label || alt}
            onError={() => setFailedUrls((prev) => new Set(prev).add(active.url))}
            className="w-full h-full object-cover"
          />
        )}

        {/* Angle + count pill */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1">
          {active.angle && (
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-slate-900/85 text-white">
              {active.angle}
            </span>
          )}
          {hasMultiple && (
            <span className="rounded px-1.5 py-0.5 text-[9px] font-mono font-bold bg-slate-900/85 text-white">
              {clampedIdx + 1}/{safeImages.length}
            </span>
          )}
        </div>

        {/* Prev / Next arrows */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image angle"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image angle"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Clickable angle thumbnails */}
      {showThumbnails && hasMultiple && (
        <div
          className={`flex items-center gap-1.5 overflow-x-auto ${compact ? 'px-2.5 py-1.5' : 'px-4 py-2'} border-b`}
          style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {safeImages.map((img, i) => {
            const isActive = i === clampedIdx;
            return (
              <button
                key={`${img.label}-${i}`}
                type="button"
                onClick={() => setIndex(i)}
                title={img.label}
                className={`relative shrink-0 overflow-hidden rounded border-2 cursor-pointer ${
                  compact ? 'w-9 h-7' : 'w-14 h-10'
                }`}
                style={{
                  borderColor: isActive ? 'var(--sp-blue)' : 'var(--sp-border)',
                  opacity: isActive ? 1 : 0.72,
                }}
              >
                <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
              </button>
            );
          })}
          {!compact && (
            <span className="text-[11px] font-medium truncate ml-1" style={{ color: 'var(--sp-text-muted)' }}>
              {active.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
