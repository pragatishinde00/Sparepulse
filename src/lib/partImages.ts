import type { ImageAngle, InventoryItem, PartCategory, PartImage } from '../types';

/**
 * Generates crisp, offline-safe SVG technical angle diagrams for multi-image part galleries
 * (front, side/raceway, etched marking, packaging box). Zero external CDN fetches.
 */
export function makeAngleSvg(opts: {
  title: string;
  code: string;
  angle: ImageAngle;
  accent: string;
  detail: string;
  bg?: string;
}): string {
  const { title, code, angle, accent, detail, bg = '#0F172A' } = opts;

  const diagram =
    angle === 'front'
      ? `<circle cx="160" cy="96" r="56" fill="none" stroke="${accent}" stroke-width="10"/>
         <circle cx="160" cy="96" r="30" fill="none" stroke="#E2E8F0" stroke-width="6"/>
         <circle cx="160" cy="96" r="14" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="4 3"/>`
      : angle === 'side'
        ? `<rect x="86" y="54" width="148" height="84" rx="8" fill="none" stroke="${accent}" stroke-width="6"/>
           <line x1="86" y1="78" x2="234" y2="78" stroke="#94A3B8" stroke-width="3"/>
           <line x1="86" y1="114" x2="234" y2="114" stroke="#94A3B8" stroke-width="3"/>
           <line x1="74" y1="54" x2="74" y2="138" stroke="#38BDF8" stroke-width="2"/>
           <line x1="86" y1="152" x2="234" y2="152" stroke="#38BDF8" stroke-width="2"/>`
        : angle === 'marking'
          ? `<rect x="64" y="60" width="192" height="72" rx="10" fill="#1E293B" stroke="${accent}" stroke-width="2.5"/>
             <text x="160" y="92" text-anchor="middle" fill="#F8FAFC" font-family="monospace" font-size="18" font-weight="700">${escapeXml(code)}</text>
             <text x="160" y="114" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="11">${escapeXml(detail)}</text>`
          : `<rect x="78" y="48" width="164" height="96" rx="6" fill="#1E293B" stroke="${accent}" stroke-width="3"/>
             <rect x="78" y="48" width="164" height="26" rx="6" fill="${accent}"/>
             <text x="160" y="65" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="700">OEM PACKAGING</text>
             <text x="160" y="102" text-anchor="middle" fill="#F8FAFC" font-family="monospace" font-size="14" font-weight="700">${escapeXml(code)}</text>
             <text x="160" y="122" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="10">${escapeXml(detail)}</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="640" height="400">
    <rect width="320" height="200" fill="${bg}"/>
    <path d="M0 40H320M0 80H320M0 120H320M0 160H320M64 0V200M128 0V200M192 0V200M256 0V200" stroke="#1E293B" stroke-width="1"/>
    ${diagram}
    <rect x="12" y="12" width="84" height="20" rx="10" fill="${accent}"/>
    <text x="54" y="25" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="9" font-weight="700">${angle.toUpperCase()}</text>
    <text x="160" y="182" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="11" font-weight="600">${escapeXml(title)}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (ch) => {
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '&') return '&amp;';
    if (ch === "'") return '&apos;';
    return '&quot;';
  });
}

export function getPartImages(
  item: Pick<InventoryItem, 'images' | 'partName' | 'partNumber' | 'category' | 'dimensions'>,
  fallbackByCategory: Record<PartCategory, string>
): PartImage[] {
  if (item.images && item.images.length > 0) {
    const primaryIdx = item.images.findIndex((img) => img.isPrimary);
    if (primaryIdx > 0) {
      return [
        item.images[primaryIdx],
        ...item.images.slice(0, primaryIdx),
        ...item.images.slice(primaryIdx + 1),
      ];
    }
    return item.images;
  }
  return [
    {
      url: fallbackByCategory[item.category],
      label: `${item.partName} — Front`,
      angle: 'front',
      isPrimary: true,
    },
    {
      url: makeAngleSvg({
        title: item.partName.slice(0, 34),
        code: item.partNumber || 'PART-CODE',
        angle: 'marking',
        accent: '#2563EB',
        detail: item.dimensions || item.category,
      }),
      label: 'Etched Marking Reference',
      angle: 'marking',
    },
  ];
}

/**
 * Compresses a user-selected image file into a compact JPEG data URL for Firestore-safe storage.
 */
export function compressImageToDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable.'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
