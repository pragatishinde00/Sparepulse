import type {
  FreshnessState,
  InventoryItem,
  MatchLabel,
  PartCategory,
  RankedMatch,
  SpecComparisonRow,
} from '../types';

export const FRESHNESS_WINDOW_HOURS = 24;

export function normalizePartNumber(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function extractBaseSeries(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-\s]/g, ' ');
  const tokens = cleaned.split(/[\s-]+/).filter((t) => t.length >= 3);
  const numericBearing = tokens.find((t) => /^\d{4,6}$/.test(t));
  return numericBearing || tokens.find((t) => /\d/.test(t)) || '';
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateEtaMinutes(distanceKm: number): number {
  return Math.max(8, Math.round(4 + distanceKm * 2.5));
}

export function computeFreshness(
  item: Pick<InventoryItem, 'status' | 'quantity' | 'reservedQty' | 'last_confirmed_at' | 'archived'>
): FreshnessState {
  if (item.archived || item.status === 'unavailable' || item.quantity <= 0) {
    return 'Unavailable';
  }
  if (item.status === 'reserved' || item.reservedQty >= item.quantity) {
    return 'Reserved';
  }
  if (!item.last_confirmed_at) return 'Confirmation Needed';
  const ts = Date.parse(item.last_confirmed_at);
  if (Number.isNaN(ts)) return 'Confirmation Needed';
  const ageHours = (Date.now() - ts) / 36e5;
  return ageHours <= FRESHNESS_WINDOW_HOURS ? 'Recently Confirmed' : 'Confirmation Needed';
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

export interface RankingQuery {
  query: string;
  partNumber?: string;
  category?: PartCategory | 'Any';
  brand?: string;
  quantity?: number;
  requiredSpecs?: Record<string, string>;
  factoryLat: number;
  factoryLng: number;
  maxRadiusKm?: number;
  freshnessFilter?: FreshnessState | 'All';
  matchTypeFilter?: MatchLabel | 'All';
  availabilityOnly?: boolean;
  maxPrice?: number;
}

function buildSpecComparison(
  requiredSpecs: Record<string, string>,
  item: InventoryItem,
  reqNormPN: string
): SpecComparisonRow[] {
  const rows: SpecComparisonRow[] = [];
  const itemNormPN = normalizePartNumber(item.partNumber || '');
  if (reqNormPN || item.partNumber) {
    rows.push({
      parameter: 'Part / Model Number',
      required: reqNormPN ? reqNormPN : 'Not specified',
      available: item.partNumber || 'Not listed',
      status:
        reqNormPN && itemNormPN === reqNormPN
          ? 'Exact Match'
          : reqNormPN && itemNormPN
            ? 'Mismatch'
            : 'Missing',
    });
  }

  const allKeys = new Set([...Object.keys(requiredSpecs), ...Object.keys(item.specs || {})]);
  allKeys.forEach((key) => {
    const reqVal = requiredSpecs[key];
    const availVal = item.specs?.[key];
    if (!reqVal && availVal) {
      rows.push({ parameter: key, required: '—', available: availVal, status: 'Compatible' });
      return;
    }
    if (reqVal && !availVal) {
      rows.push({ parameter: key, required: reqVal, available: 'Not listed', status: 'Missing' });
      return;
    }
    const r = reqVal.trim().toLowerCase();
    const a = (availVal || '').trim().toLowerCase();
    if (r === a) {
      rows.push({ parameter: key, required: reqVal, available: availVal, status: 'Exact Match' });
    } else if (a.includes(r) || r.includes(a)) {
      rows.push({ parameter: key, required: reqVal, available: availVal, status: 'Compatible' });
    } else {
      rows.push({ parameter: key, required: reqVal, available: availVal, status: 'Mismatch' });
    }
  });

  return rows;
}

/**
 * Explainable 100-Point Scoring Model:
 * - Technical Compatibility: 45 pts
 * - Availability & Quantity: 20 pts
 * - Distance (Haversine):    20 pts
 * - Stock Freshness:         10 pts
 * - Source Reliability:       5 pts
 */
export function rankInventory(items: InventoryItem[], q: RankingQuery): RankedMatch[] {
  const reqNormPN = normalizePartNumber(q.partNumber || '');
  const reqSeries = extractBaseSeries(q.partNumber || q.query || '');
  const reqTokens = tokenize(`${q.query} ${q.partNumber || ''}`);
  const reqQty = Math.max(1, q.quantity || 1);
  const maxRadius = q.maxRadiusKm && q.maxRadiusKm > 0 ? q.maxRadiusKm : 100;
  const reqSpecs = q.requiredSpecs || {};

  const results: RankedMatch[] = [];

  for (const item of items) {
    if (item.archived) continue;
    const distanceKm = haversineKm(q.factoryLat, q.factoryLng, item.lat, item.lng);
    if (distanceKm > maxRadius) continue;

    if (q.brand && q.brand !== 'All' && item.brand.toLowerCase() !== q.brand.toLowerCase()) {
      continue;
    }
    if (q.maxPrice && q.maxPrice > 0 && item.unitPrice > q.maxPrice) continue;

    const freshness = computeFreshness(item);
    const availableQty = Math.max(0, item.quantity - item.reservedQty);

    if (q.availabilityOnly && (freshness === 'Unavailable' || availableQty <= 0)) continue;
    if (q.freshnessFilter && q.freshnessFilter !== 'All' && freshness !== q.freshnessFilter) {
      continue;
    }

    const itemNormPN = normalizePartNumber(item.partNumber || '');
    const itemSeries = extractBaseSeries(`${item.partNumber} ${item.partName}`);
    const itemTokens = tokenize(
      `${item.partName} ${item.partNumber} ${item.brand} ${item.category} ${item.description} ${Object.values(item.specs || {}).join(' ')}`
    );

    const reasons: string[] = [];
    const warnings: string[] = [];

    // 1. Technical Compatibility (max 45)
    let technicalScore = 0;
    let isExactPN = false;
    let isSeriesMatch = false;

    if (reqNormPN && itemNormPN) {
      if (itemNormPN === reqNormPN) {
        technicalScore += 32;
        isExactPN = true;
        reasons.push(`Normalized part number matches exactly (${item.partNumber})`);
      } else if (itemNormPN.includes(reqNormPN) || reqNormPN.includes(itemNormPN)) {
        technicalScore += 20;
        isSeriesMatch = true;
        warnings.push(`Part number differs (${item.partNumber} vs ${q.partNumber}) — check suffix & specs.`);
      } else if (reqSeries && itemSeries && reqSeries === itemSeries) {
        technicalScore += 15;
        isSeriesMatch = true;
        warnings.push(`Same base series (${itemSeries}) with variant suffix/brand — engineering sign-off required.`);
      }
    } else if (reqSeries && itemSeries && reqSeries === itemSeries) {
      technicalScore += 18;
      isSeriesMatch = true;
      reasons.push(`Base series match (${itemSeries}) — confirm full part number.`);
    }

    const catMatches = q.category && q.category !== 'Any' && item.category === q.category;
    if (catMatches) {
      technicalScore += 6;
      reasons.push(`Category match: ${item.category}`);
    }

    if (reqTokens.size > 0) {
      let overlap = 0;
      for (const tok of reqTokens) {
        if (itemTokens.has(tok)) overlap += 1;
      }
      const ratio = overlap / reqTokens.size;
      technicalScore += Math.round(ratio * (isExactPN ? 7 : 18));
      if (overlap > 0) {
        reasons.push(`${overlap}/${reqTokens.size} technical terms matched`);
      }
    } else if (!reqNormPN) {
      technicalScore += catMatches ? 26 : 18;
    }

    const specComparison = buildSpecComparison(reqSpecs, item, reqNormPN);
    const hasSpecMismatch = specComparison.some((r) => r.status === 'Mismatch');
    if (hasSpecMismatch) {
      warnings.push('One or more specification fields differ from your requirement — verify before installation.');
    }
    technicalScore = Math.min(45, technicalScore);

    // Relevance cutoff when searching
    const hasSearchText = Boolean(q.query.trim() || reqNormPN);
    if (hasSearchText && !isExactPN && !isSeriesMatch && technicalScore < 10) {
      continue;
    }

    // 2. Availability & Quantity (max 20)
    let availabilityScore = 0;
    if (freshness === 'Unavailable' || availableQty <= 0) {
      availabilityScore = 0;
      warnings.push('Currently unavailable or zero unreserved stock.');
    } else if (availableQty >= reqQty) {
      availabilityScore = 20;
      reasons.push(`${availableQty} unit(s) ready (meets qty ${reqQty})`);
    } else {
      availabilityScore = Math.max(6, Math.round((availableQty / reqQty) * 18));
      warnings.push(`Partial stock: ${availableQty} unreserved vs ${reqQty} needed.`);
    }

    // 3. Distance (max 20)
    const distanceScore = Math.max(0, Math.round(20 * (1 - Math.min(distanceKm, 25) / 25)));
    reasons.push(`${distanceKm.toFixed(1)} km away (~${estimateEtaMinutes(distanceKm)} min ETA)`);

    // 4. Stock Freshness (max 10)
    let freshnessScore = 0;
    if (freshness === 'Recently Confirmed') {
      freshnessScore = 10;
      reasons.push('Stock confirmed within the last 24h');
    } else if (freshness === 'Reserved') {
      freshnessScore = 4;
      warnings.push('Inventory currently reserved by another buyer.');
    } else if (freshness === 'Confirmation Needed') {
      freshnessScore = 3;
      warnings.push('Confirmation is older than 24h — verify live availability first.');
    }

    // 5. Source Reliability (max 5)
    const reliabilityScore = item.verified ? 5 : 2;
    if (item.verified) {
      reasons.push('Verified industrial cluster organisation');
    }

    const totalScore = Math.min(
      100,
      technicalScore + availabilityScore + distanceScore + freshnessScore + reliabilityScore
    );

    // Honest safety-guardrail labeling
    let matchLabel: MatchLabel = 'Variant — Needs Engineering Verification';
    if (isExactPN && !hasSpecMismatch && freshness === 'Recently Confirmed' && availableQty >= reqQty) {
      matchLabel = 'Exact Match';
    } else if ((isExactPN || isSeriesMatch || technicalScore >= 24) && !hasSpecMismatch && freshness !== 'Unavailable') {
      matchLabel = 'Similar Match';
      if (!isExactPN) {
        warnings.push(
          'Similar listing only — never assume mechanical compatibility without verifying full datasheet.'
        );
      }
    } else {
      matchLabel = 'Variant — Needs Engineering Verification';
    }

    if (q.matchTypeFilter && q.matchTypeFilter !== 'All' && matchLabel !== q.matchTypeFilter) {
      continue;
    }

    results.push({
      item,
      distanceKm,
      etaMin: estimateEtaMinutes(distanceKm),
      freshness,
      matchLabel,
      score: {
        technicalScore,
        availabilityScore,
        distanceScore,
        freshnessScore,
        reliabilityScore,
        totalScore,
        reasons,
        warnings: Array.from(new Set(warnings)),
      },
      specComparison,
    });
  }

  const labelOrder: Record<MatchLabel, number> = {
    'Exact Match': 3,
    'Similar Match': 2,
    'Variant — Needs Engineering Verification': 1,
  };

  results.sort((a, b) => {
    const ld = labelOrder[b.matchLabel] - labelOrder[a.matchLabel];
    if (ld !== 0) return ld;
    if (b.score.totalScore !== a.score.totalScore) return b.score.totalScore - a.score.totalScore;
    return a.distanceKm - b.distanceKm;
  });

  return results;
}
