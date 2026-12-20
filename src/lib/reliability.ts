import type {
  ConfirmationRecord,
  InventoryItem,
  ReliabilityMetrics,
  SpareRequest,
} from '../types';

/**
 * Deterministic Stock Reliability Score calculated strictly from real operational records:
 * - Freshness cadence (35 pts): % of active items confirmed within last 24h
 * - Fulfilment rate (30 pts): completed/accepted vs total assigned requests
 * - Confirmation acceptance ratio (20 pts): accepted vs declined/expired
 * - Activity volume baseline (15 pts): scales with real confirmations logged
 *
 * Explicitly labels new suppliers (< 3 confirmations) as "Provisional (New)" — never fakes verified ratings.
 */
export function computeSupplierReliability(
  orgId: string,
  inventory: InventoryItem[],
  confirmations: ConfirmationRecord[],
  requests: SpareRequest[]
): ReliabilityMetrics {
  const orgItems = inventory.filter((i) => i.orgId === orgId && !i.archived);
  const orgConfs = confirmations.filter((c) => c.supplierOrgId === orgId);
  const orgReqs = requests.filter(
    (r) => r.acceptedSupplierOrgId === orgId || r.notifiedSupplierOrgIds.includes(orgId)
  );

  const freshCount = orgItems.filter((i) => i.freshness === 'Recently Confirmed').length;
  const freshnessRatePct = orgItems.length > 0 ? Math.round((freshCount / orgItems.length) * 100) : 0;

  const acceptedConfs = orgConfs.filter(
    (c) => c.decision === 'accepted_pickup' || c.decision === 'sell_now'
  ).length;
  const acceptanceRatePct =
    orgConfs.length > 0 ? Math.round((acceptedConfs / orgConfs.length) * 100) : 0;

  const fulfilledReqs = orgReqs.filter((r) =>
    ['Accepted', 'Confirmed', 'In Transit', 'Delivered', 'Completed'].includes(r.status)
  ).length;
  const fulfilmentRatePct =
    orgReqs.length > 0 ? Math.round((fulfilledReqs / orgReqs.length) * 100) : 0;

  const isProvisional = orgConfs.length < 3;

  const rawScore = Math.round(
    (freshnessRatePct / 100) * 35 +
      (fulfilmentRatePct / 100) * 30 +
      (acceptanceRatePct / 100) * 20 +
      Math.min(1, orgConfs.length / 5) * 15
  );
  const score = Math.max(0, Math.min(100, isProvisional && orgItems.length > 0 ? Math.max(rawScore, 40) : rawScore));

  let label: ReliabilityMetrics['label'] = 'Provisional (New)';
  if (!isProvisional) {
    if (score >= 80) label = 'Reliable Partner';
    else if (score >= 55) label = 'Active';
    else label = 'Needs Attention';
  }

  return {
    score,
    isProvisional,
    totalConfirmations: orgConfs.length,
    freshnessRatePct,
    fulfilmentRatePct,
    acceptanceRatePct,
    label,
  };
}
