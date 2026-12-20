export type UserRole = 'factory' | 'supplier';

export type OrgType = 'factory' | 'dealer' | 'repair_shop';

export type VerificationStatus = 'pending' | 'verified';

export type ThemeMode = 'light' | 'dark' | 'high-contrast';

export type ConnectionState = 'connected' | 'syncing' | 'reconnecting' | 'offline';

export type PartCategory =
  | 'Bearings'
  | 'Sensors'
  | 'Pneumatics'
  | 'Electrical'
  | 'Belts & Drives'
  | 'Hydraulics'
  | 'Seals & Couplings'
  | 'Motors';

export type ImageAngle = 'front' | 'side' | 'marking' | 'packaging';

export interface PartImage {
  url: string;
  label: string;
  angle?: ImageAngle;
  isPrimary?: boolean;
}

export type PartCondition = 'New' | 'Refurbished' | 'Unused Surplus';

export type StockStatus = 'available' | 'reserved' | 'unavailable';

export type FreshnessState =
  | 'Recently Confirmed'
  | 'Confirmation Needed'
  | 'Reserved'
  | 'Unavailable';

export type MatchLabel =
  | 'Exact Match'
  | 'Similar Match'
  | 'Variant — Needs Engineering Verification';

export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical — Line Stopped';

export type ExchangeMode = 'buy_now' | 'borrow_replace';

export type RequestStatus =
  | 'Open'
  | 'Supplier Notified'
  | 'Accepted'
  | 'Confirmed'
  | 'In Transit'
  | 'Delivered'
  | 'Completed'
  | 'Declined'
  | 'Rejected'
  | 'Expired'
  | 'Cancelled'
  | 'Escalated';

export type ConfirmationDecision = 'accepted_pickup' | 'sell_now' | 'declined';

export type ListingMode = 'sell' | 'borrow_replace' | 'both';

export interface StructuredAddress {
  plotStreet: string;
  area: string;
  city: string;
  pin: string;
  gateNotes: string;
}

export interface NotificationPrefs {
  inApp: boolean;
  email: boolean;
  whatsapp: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  businessName: string;
  role: UserRole;
  orgId: string;
  phone: string;
  themePreference?: ThemeMode;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface Organisation {
  id: string;
  name: string;
  role: UserRole;
  orgType: OrgType;
  ownerUid: string;
  city: string;
  zone: string;
  address: string;
  structuredAddress?: StructuredAddress;
  lat: number;
  lng: number;
  gstin: string;
  verificationStatus: VerificationStatus;
  rating: number;
  avgResponseMin: number;
  availablePartCount: number;
  workingHours?: string;
  tagline?: string;
  notifications?: NotificationPrefs;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganisationContact {
  orgId: string;
  contactPerson: string;
  phone: string;
  email: string;
  whatsapp?: string;
}

export interface InventoryItem {
  id: string;
  orgId: string;
  supplierName: string;
  orgType: OrgType;
  partName: string;
  partNumber: string;
  category: PartCategory;
  brand: string;
  quantity: number;
  unitPrice: number;
  reservedQty: number;
  condition: PartCondition;
  listingMode?: ListingMode;
  paused?: boolean;
  dimensions?: string;
  hsnCode?: string;
  moq?: number;
  tags?: string[];
  warranty?: string;
  qualityNotes?: string;
  images?: PartImage[];
  status: StockStatus;
  freshness: FreshnessState;
  freshness_status?: 'recently_confirmed' | 'confirmation_needed' | 'reserved' | 'unavailable';
  importBatchId?: string;
  specs: Record<string, string>;
  description: string;
  zone: string;
  city: string;
  lat: number;
  lng: number;
  verified: boolean;
  daysIdle: number;
  archived: boolean;
  last_confirmed_at: string | null;
  updated_at: string;
  isDemo: boolean;
}

export type BorrowReturnStatus = 'pending_return' | 'returned' | 'overdue' | 'completed';

export interface SpareRequest {
  id: string;
  factoryOrgId: string;
  factoryName: string;
  createdByUid: string;
  partName: string;
  partNumber: string;
  category: PartCategory | 'Any';
  requiredSpecs: Record<string, string>;
  quantity: number;
  urgency: UrgencyLevel;
  exchangeMode: ExchangeMode;
  borrowReturnDate?: string;
  borrowReturnStatus?: BorrowReturnStatus;
  neededBy: string;
  locationLabel: string;
  deliveryAddress?: StructuredAddress;
  lat: number;
  lng: number;
  notes: string;
  status: RequestStatus;
  notifiedSupplierOrgIds: string[];
  acceptedSupplierOrgId: string | null;
  selectedInventoryId: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MatchRecord {
  id: string;
  requestId: string;
  inventoryItemId: string;
  factoryOrgId: string;
  supplierOrgId: string;
  supplierName: string;
  matchLabel: MatchLabel;
  totalScore: number;
  status: 'pending' | 'notified' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
  updatedAt: string;
}

export interface ConfirmationRecord {
  id: string;
  requestId: string;
  matchId: string | null;
  supplierOrgId: string;
  supplierName: string;
  responderUid: string;
  inventoryItemId: string | null;
  decision: ConfirmationDecision;
  confirmedQty: number;
  quotedPrice: number | null;
  condition: PartCondition;
  etaMin: number | null;
  note: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  orgId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'request' | 'inventory' | 'confirmation' | 'contact' | 'settings' | 'auth';
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface SpecComparisonRow {
  parameter: string;
  required: string;
  available: string;
  status: 'Exact Match' | 'Compatible' | 'Mismatch' | 'Missing';
}

export interface ScoreBreakdown {
  technicalScore: number; // max 45
  availabilityScore: number; // max 20
  distanceScore: number; // max 20
  freshnessScore: number; // max 10
  reliabilityScore: number; // max 5
  totalScore: number; // 0..100
  reasons: string[];
  warnings: string[];
}

export interface RankedMatch {
  item: InventoryItem;
  distanceKm: number;
  etaMin: number;
  freshness: FreshnessState;
  matchLabel: MatchLabel;
  score: ScoreBreakdown;
  specComparison: SpecComparisonRow[];
}

export interface ZonePreset {
  id: string;
  label: string;
  zone: string;
  city: string;
  lat: number;
  lng: number;
}

export type ImportReviewStatus = 'valid' | 'warning' | 'error';

export type DuplicateAction = 'skip' | 'merge_qty' | 'replace';

export interface ExtractedInventoryRow {
  id: string;
  rowIndex: number;
  part_name: string;
  part_number: string;
  manufacturer: string;
  category: PartCategory;
  qty: string; // raw editable string so invalid/empty/negative input is caught cleanly
  unit_price: string; // raw editable string
  condition: PartCondition;
  specs: string;
  reviewStatus: ImportReviewStatus;
  issues: { level: 'error' | 'warning'; message: string }[];
  warnings: string[];
  isDuplicateInFile: boolean;
  isDuplicateInDb: boolean;
  existingItemId?: string;
  existingQty?: number;
  duplicateAction: DuplicateAction;
  excluded: boolean;
}

export interface WishlistItem {
  id: string;
  orgId: string;
  userUid: string;
  inventoryItemId: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  orgId: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  linkTo: string;
  read: boolean;
  severity: 'info' | 'success' | 'urgent';
  createdAt: string;
}

export interface ReliabilityMetrics {
  score: number; // 0..100
  isProvisional: boolean;
  totalConfirmations: number;
  freshnessRatePct: number;
  fulfilmentRatePct: number;
  acceptanceRatePct: number;
  label: 'Reliable Partner' | 'Active' | 'Provisional (New)' | 'Needs Attention';
}

export interface StockImportBatch {
  id: string;
  orgId: string;
  filename: string;
  sourceType: 'csv' | 'xlsx' | 'ocr';
  reviewerUid: string;
  reviewerName: string;
  totalRows: number;
  createdCount: number;
  mergedCount: number;
  replacedCount: number;
  skippedCount: number;
  excludedCount: number;
  affectedItemIds: string[];
  status: 'published' | 'undone';
  createdAt: string;
  undoneAt: string | null;
}
