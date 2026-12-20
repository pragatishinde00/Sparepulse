import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, signupWithRole } from '../lib/firebase';
import {
  DEMO_ACCOUNTS,
  MIDC_ZONE_PRESETS,
  SEED_AUDIT_LOGS,
  SEED_CONFIRMATIONS,
  SEED_CONTACTS,
  SEED_INVENTORY,
  SEED_MATCHES,
  SEED_ORGANISATIONS,
  SEED_REQUESTS,
} from '../data/seedData';
import { makeId } from '../lib/format';
import { computeFreshness, rankInventory } from '../lib/ranking';
import { parseSpecsString } from '../lib/spreadsheet';
import type {
  AuditLogEntry,
  ConfirmationDecision,
  ConfirmationRecord,
  ConnectionState,
  ExchangeMode,
  ExtractedInventoryRow,
  BorrowReturnStatus,
  InventoryItem,
  ListingMode,
  MatchRecord,
  NotificationPrefs,
  NotificationRecord,
  Organisation,
  OrganisationContact,
  OrgType,
  PartCategory,
  PartCondition,
  PartImage,
  RequestStatus,
  SpareRequest,
  StockImportBatch,
  StockStatus,
  StructuredAddress,
  ThemeMode,
  UrgencyLevel,
  UserProfile,
  UserRole,
  WishlistItem,
} from '../types';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'urgent' | 'error';
}

export interface RegisterPayload {
  role: UserRole;
  orgType: OrgType;
  businessName: string;
  displayName: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  address: string;
  structuredAddress?: StructuredAddress;
  zone: string;
  gstin: string;
  lat: number;
  lng: number;
}

export interface CreateRequestInput {
  partName: string;
  partNumber: string;
  category: PartCategory | 'Any';
  requiredSpecs: Record<string, string>;
  quantity: number;
  urgency: UrgencyLevel;
  exchangeMode: ExchangeMode;
  neededBy: string;
  locationLabel: string;
  deliveryAddress?: StructuredAddress;
  lat: number;
  lng: number;
  notes: string;
}

export interface InventoryFormInput {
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
  images?: PartImage[];
  status: StockStatus;
  specs: Record<string, string>;
  description: string;
}

interface DemoStore {
  organisations: Organisation[];
  contacts: OrganisationContact[];
  inventory: InventoryItem[];
  requests: SpareRequest[];
  matches: MatchRecord[];
  confirmations: ConfirmationRecord[];
  stockImports?: StockImportBatch[];
  wishlists?: WishlistItem[];
  notifications?: NotificationRecord[];
  auditLogs: AuditLogEntry[];
}

const DEMO_STORE_KEY = 'sparepulse_v2_store';
const DEMO_SESSION_KEY = 'sparepulse_v2_session';
const CHANNEL_NAME = 'sparepulse_v2_realtime';

function defaultDemoStore(): DemoStore {
  return {
    organisations: SEED_ORGANISATIONS,
    contacts: SEED_CONTACTS,
    inventory: SEED_INVENTORY,
    requests: SEED_REQUESTS,
    matches: SEED_MATCHES,
    confirmations: SEED_CONFIRMATIONS,
    stockImports: [],
    wishlists: [],
    notifications: [],
    auditLogs: SEED_AUDIT_LOGS,
  };
}

function loadDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      if (parsed && Array.isArray(parsed.inventory) && Array.isArray(parsed.requests)) {
        // Ensure newly added multi-image catalog seed items exist in returning Demo sessions
        const existingIds = new Set(parsed.inventory.map((i) => i.id));
        const missing = SEED_INVENTORY.filter((s) => !existingIds.has(s.id));
        if (missing.length > 0) {
          parsed.inventory = [...missing, ...parsed.inventory];
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return defaultDemoStore();
}

function persistDemoStore(store: DemoStore) {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

interface SparePulseContextValue {
  isFirebaseConfigured: boolean;
  isLiveFirestore: boolean;
  isDemoSession: boolean;
  connectionState: ConnectionState;
  lastSyncedAt: string | null;
  authLoading: boolean;
  dataLoading: boolean;
  error: string | null;
  clearError: () => void;

  user: UserProfile | null;
  organisation: Organisation | null;
  organisations: Organisation[];
  inventory: InventoryItem[];
  requests: SpareRequest[];
  matches: MatchRecord[];
  confirmations: ConfirmationRecord[];
  stockImports: StockImportBatch[];
  wishlists: WishlistItem[];
  notifications: NotificationRecord[];
  auditLogs: AuditLogEntry[];

  revealedContacts: Record<string, OrganisationContact>;
  toasts: ToastItem[];
  pushToast: (msg: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  loginWithEmail: (email: string, password: string, expectedRole: UserRole) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginDemoRole: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;

  createUrgentRequest: (input: CreateRequestInput) => Promise<SpareRequest>;
  updateRequestStatus: (requestId: string, nextStatus: RequestStatus) => Promise<void>;
  updateBorrowReturnStatus: (requestId: string, status: BorrowReturnStatus) => Promise<void>;
  escalateRequest: (requestId: string) => Promise<void>;
  revealContact: (orgId: string, contextEntityId?: string) => Promise<OrganisationContact>;

  submitConfirmation: (params: {
    requestId: string;
    decision: ConfirmationDecision;
    confirmedQty: number;
    quotedPrice: number | null;
    condition: PartCondition;
    etaMin: number | null;
    note: string;
    inventoryItemId?: string | null;
  }) => Promise<void>;

  addInventoryItem: (input: InventoryFormInput) => Promise<void>;
  updateInventoryItem: (itemId: string, patch: Partial<InventoryFormInput>) => Promise<void>;
  archiveInventoryItem: (itemId: string) => Promise<void>;
  confirmInventoryStock: (itemId: string) => Promise<void>;
  adjustInventoryQty: (itemId: string, delta: number) => Promise<void>;
  toggleInventoryPaused: (itemId: string) => Promise<void>;
  persistThemePreference: (theme: ThemeMode) => Promise<void>;
  toggleWishlist: (inventoryItemId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  publishReviewedImport: (params: {
    filename: string;
    sourceType: 'csv' | 'xlsx' | 'ocr';
    rows: ExtractedInventoryRow[];
    validOnly: boolean;
  }) => Promise<StockImportBatch>;
  undoImportBatch: (batchId: string) => Promise<void>;

  updateOrganisationSettings: (patch: {
    name?: string;
    address?: string;
    city?: string;
    zone?: string;
    gstin?: string;
    lat?: number;
    lng?: number;
    notifications?: NotificationPrefs;
  }) => Promise<void>;

  resetDemoData: () => void;
}

const SparePulseContext = createContext<SparePulseContextValue | null>(null);

export function SparePulseProvider({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    isFirebaseConfigured ? 'syncing' : navigator.onLine ? 'connected' : 'offline'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);

  const [demoStore, setDemoStore] = useState<DemoStore>(() => loadDemoStore());
  const [fbOrgs, setFbOrgs] = useState<Organisation[]>([]);
  const [fbInventory, setFbInventory] = useState<InventoryItem[]>([]);
  const [fbRequests, setFbRequests] = useState<SpareRequest[]>([]);
  const [fbMatches, setFbMatches] = useState<MatchRecord[]>([]);
  const [fbConfirmations, setFbConfirmations] = useState<ConfirmationRecord[]>([]);
  const [fbStockImports, setFbStockImports] = useState<StockImportBatch[]>([]);
  const [fbWishlists, setFbWishlists] = useState<WishlistItem[]>([]);
  const [fbNotifications, setFbNotifications] = useState<NotificationRecord[]>([]);
  const [fbLogs, setFbLogs] = useState<AuditLogEntry[]>([]);

  const [revealedContacts, setRevealedContacts] = useState<Record<string, OrganisationContact>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastRequestStampRef = useRef<Map<string, number>>(new Map());

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const commitDemo = useCallback((updater: (prev: DemoStore) => DemoStore) => {
    setDemoStore((prev) => {
      const next = updater(prev);
      persistDemoStore(next);
      channelRef.current?.postMessage({ type: 'SYNC_V2', payload: next });
      return next;
    });
  }, []);

  // Track browser online/offline status for the top-bar sync indicator
  useEffect(() => {
    const onOnline = () => {
      setConnectionState('reconnecting');
      window.setTimeout(() => {
        setConnectionState('connected');
        setLastSyncedAt(new Date().toISOString());
      }, 900);
    };
    const onOffline = () => setConnectionState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Real-time BroadcastChannel sync across browser tabs in Demo Mode
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'SYNC_V2' && ev.data.payload) {
        setDemoStore(ev.data.payload as DemoStore);
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, []);

  // Auth restoration & Firebase Auth listener
  useEffect(() => {
    const restoreDemo = () => {
      try {
        const raw = localStorage.getItem(DEMO_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as UserProfile;
          if (parsed?.uid && (parsed.role === 'factory' || parsed.role === 'supplier')) {
            setUser(parsed);
            setIsDemoSession(true);
            return true;
          }
        }
      } catch {
        // ignore
      }
      return false;
    };

    if (!isFirebaseConfigured || !auth || !db) {
      restoreDemo();
      setConnectionState(navigator.onLine ? 'connected' : 'offline');
      setAuthLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (!restoreDemo()) {
          setUser(null);
          setIsDemoSession(false);
        }
        setConnectionState(navigator.onLine ? 'connected' : 'offline');
        setAuthLoading(false);
        return;
      }

      try {
        setConnectionState('syncing');
        const snap = await getDoc(doc(db!, 'users', fbUser.uid));
        if (snap.exists()) {
          setUser(snap.data() as UserProfile);
          setIsDemoSession(false);
          setConnectionState('connected');
        } else {
          setError('User profile document not found in Firestore.');
          setUser(null);
        }
      } catch {
        setError('Could not read user profile from Firestore. Check security rules.');
        setConnectionState('offline');
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isLiveFirestore = isFirebaseConfigured && Boolean(db) && Boolean(user) && !isDemoSession;

  // Real-time Firestore onSnapshot listeners when signed in via live Firebase
  useEffect(() => {
    if (!isLiveFirestore || !db || !user) return;
    setDataLoading(true);
    setConnectionState('syncing');
    const unsubs: Unsubscribe[] = [];
    let ready = 0;
    const done = () => {
      ready += 1;
      if (ready >= 3) {
        setDataLoading(false);
        setConnectionState('connected');
        setLastSyncedAt(new Date().toISOString());
      }
    };
    const onErr = (name: string) => (err: unknown) => {
      console.error(`[SparePulse] Listener error (${name}):`, err);
      setError(`Sync error for ${name}. Check Firestore rules & network.`);
      setDataLoading(false);
      setConnectionState('offline');
    };

    unsubs.push(
      onSnapshot(
        collection(db, 'organisations'),
        (s) => {
          setFbOrgs(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Organisation));
          done();
        },
        onErr('organisations')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'inventory_items'),
        (s) => {
          setFbInventory(s.docs.map((d) => ({ id: d.id, ...d.data() }) as InventoryItem));
          done();
        },
        onErr('inventory_items')
      )
    );

    const reqQuery =
      user.role === 'factory'
        ? query(collection(db, 'requests'), where('factoryOrgId', '==', user.orgId))
        : collection(db, 'requests');
    unsubs.push(
      onSnapshot(
        reqQuery,
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }) as SpareRequest);
          rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setFbRequests(rows);
          done();
        },
        onErr('requests')
      )
    );

    const matchQuery =
      user.role === 'factory'
        ? query(collection(db, 'matches'), where('factoryOrgId', '==', user.orgId))
        : query(collection(db, 'matches'), where('supplierOrgId', '==', user.orgId));
    unsubs.push(
      onSnapshot(
        matchQuery,
        (s) => setFbMatches(s.docs.map((d) => ({ id: d.id, ...d.data() }) as MatchRecord)),
        onErr('matches')
      )
    );

    if (user.role === 'supplier') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'confirmations'), where('supplierOrgId', '==', user.orgId)),
          (s) =>
            setFbConfirmations(
              s.docs.map((d) => ({ id: d.id, ...d.data() }) as ConfirmationRecord)
            ),
          onErr('confirmations')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'stock_imports'), where('orgId', '==', user.orgId)),
          (s) => {
            const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }) as StockImportBatch);
            rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            setFbStockImports(rows);
          },
          onErr('stock_imports')
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'audit_logs'), where('orgId', '==', user.orgId)),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLogEntry);
          rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setFbLogs(rows);
        },
        onErr('audit_logs')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('orgId', '==', user.orgId)),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }) as NotificationRecord);
          rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setFbNotifications(rows);
        },
        onErr('notifications')
      )
    );
    if (user.role === 'factory') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wishlists'), where('orgId', '==', user.orgId)),
          (s) => setFbWishlists(s.docs.map((d) => ({ id: d.id, ...d.data() }) as WishlistItem)),
          onErr('wishlists')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [isLiveFirestore, user]);

  const organisations = useMemo(
    () => (isLiveFirestore ? fbOrgs : demoStore.organisations),
    [isLiveFirestore, fbOrgs, demoStore.organisations]
  );

  const inventory = useMemo(
    () =>
      (isLiveFirestore ? fbInventory : demoStore.inventory)
        .filter((i) => !i.archived && (user?.role === 'supplier' || !i.paused))
        .map((i) => ({ ...i, freshness: computeFreshness(i) })),
    [isLiveFirestore, fbInventory, demoStore.inventory, user?.role]
  );

  const requests = useMemo(() => {
    const src = isLiveFirestore ? fbRequests : demoStore.requests;
    const sorted = [...src].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (!user) return [];
    return user.role === 'factory'
      ? sorted.filter((r) => r.factoryOrgId === user.orgId)
      : sorted;
  }, [isLiveFirestore, fbRequests, demoStore.requests, user]);

  const matches = useMemo(
    () => (isLiveFirestore ? fbMatches : demoStore.matches),
    [isLiveFirestore, fbMatches, demoStore.matches]
  );

  const confirmations = useMemo(
    () => (isLiveFirestore ? fbConfirmations : demoStore.confirmations),
    [isLiveFirestore, fbConfirmations, demoStore.confirmations]
  );

  const stockImports = useMemo(() => {
    const src = isLiveFirestore ? fbStockImports : demoStore.stockImports || [];
    return [...src].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [isLiveFirestore, fbStockImports, demoStore.stockImports]);

  const wishlists = useMemo(() => {
    const src = isLiveFirestore ? fbWishlists : demoStore.wishlists || [];
    return user ? src.filter((w) => w.orgId === user.orgId) : [];
  }, [isLiveFirestore, fbWishlists, demoStore.wishlists, user]);

  const notifications = useMemo(() => {
    const src = isLiveFirestore ? fbNotifications : demoStore.notifications || [];
    const list = user ? src.filter((n) => n.orgId === user.orgId) : [];
    return [...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [isLiveFirestore, fbNotifications, demoStore.notifications, user]);

  const auditLogs = useMemo(() => {
    const src = isLiveFirestore ? fbLogs : demoStore.auditLogs;
    return [...src].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [isLiveFirestore, fbLogs, demoStore.auditLogs]);

  const organisation = useMemo(
    () => (user ? organisations.find((o) => o.id === user.orgId) || null : null),
    [organisations, user]
  );

  const appendAudit = useCallback(
    async (
      action: string,
      entityType: AuditLogEntry['entityType'],
      entityId: string,
      summary: string
    ) => {
      if (!user) return;
      const entry: AuditLogEntry = {
        id: makeId('log'),
        orgId: user.orgId,
        actorUid: user.uid,
        actorName: user.displayName,
        actorRole: user.role,
        action,
        entityType,
        entityId,
        summary,
        createdAt: new Date().toISOString(),
      };
      if (isLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'audit_logs', entry.id), entry);
        } catch {
          // non-blocking
        }
      } else {
        commitDemo((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs].slice(0, 60) }));
      }
    },
    [user, isLiveFirestore, commitDemo]
  );

  // ── AUTH ──
  const loginDemoRole = useCallback(
    async (role: UserRole) => {
      setError(null);
      const acct = DEMO_ACCOUNTS[role];
      const profile: UserProfile = {
        ...acct,
        createdAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
      setUser(profile);
      setIsDemoSession(true);
      setRevealedContacts({});
      pushToast(
        `Signed in as Demo ${role === 'factory' ? 'Factory (Nagpur Precision Gears)' : 'Supplier (Vidarbha Bearings)'}.`,
        'info'
      );
    },
    [pushToast]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, expectedRole: UserRole) => {
      setError(null);
      if (!isFirebaseConfigured || !auth || !db) {
        throw new Error(
          'Live Firebase keys are not configured in .env.local yet. Click the Demo Sign-In button below to enter this portal immediately.'
        );
      }
      setConnectionState('syncing');
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!snap.exists()) {
        await fbSignOut(auth);
        throw new Error('Account profile missing in Firestore.');
      }
      const profile = snap.data() as UserProfile;
      if (profile.role !== expectedRole) {
        await fbSignOut(auth);
        throw new Error(
          `This email belongs to a ${profile.role === 'factory' ? 'Factory (Buyer)' : 'Supplier (Seller)'} account. Use the matching login portal.`
        );
      }
      try {
        localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // ignore
      }
      setUser(profile);
      setIsDemoSession(false);
      setRevealedContacts({});
      setConnectionState('connected');
      pushToast(`Welcome back, ${profile.displayName}.`, 'success');
    },
    [pushToast]
  );

  const registerWithEmail = useCallback(
    async (payload: RegisterPayload) => {
      setError(null);
      const now = new Date().toISOString();
      const preset = MIDC_ZONE_PRESETS[0];

      if (!isFirebaseConfigured || !auth || !db) {
        const uid = makeId(`demo-${payload.role}`);
        const orgId = makeId(`org-${payload.role}`);
        const profile: UserProfile = {
          uid,
          email: payload.email.trim(),
          displayName: payload.displayName.trim(),
          businessName: payload.businessName.trim(),
          role: payload.role,
          orgId,
          phone: payload.phone.trim(),
          verificationStatus: 'pending',
          createdAt: now,
        };
        const org: Organisation = {
          id: orgId,
          name: payload.businessName.trim(),
          role: payload.role,
          orgType: payload.role === 'factory' ? 'factory' : payload.orgType,
          ownerUid: uid,
          city: payload.city.trim() || preset.city,
          zone: payload.zone || preset.zone,
          address: payload.address.trim() || preset.label,
          lat: payload.lat || preset.lat,
          lng: payload.lng || preset.lng,
          gstin: payload.gstin.trim().toUpperCase(),
          verificationStatus: 'pending',
          rating: 5.0,
          avgResponseMin: 12,
          availablePartCount: 0,
          notifications: { inApp: true, email: true, whatsapp: true },
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        };
        const contact: OrganisationContact = {
          orgId,
          contactPerson: payload.displayName.trim(),
          phone: payload.phone.trim(),
          email: payload.email.trim(),
          whatsapp: payload.phone.replace(/\D/g, ''),
        };
        commitDemo((prev) => ({
          ...prev,
          organisations: [...prev.organisations, org],
          contacts: [...prev.contacts, contact],
        }));
        try {
          localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
        } catch {
          // ignore
        }
        setUser(profile);
        setIsDemoSession(true);
        setRevealedContacts({});
        pushToast(`Registered ${org.name} (verification pending).`, 'success');
        return;
      }

      setConnectionState('syncing');
      const { profile, organisation: org } = await signupWithRole({
        email: payload.email,
        password: payload.password,
        role: payload.role,
        businessName: payload.businessName,
        displayName: payload.displayName,
        phone: payload.phone,
        city: payload.city || preset.city,
        zone: payload.zone || preset.zone,
        address: payload.address || preset.label,
        orgType: payload.role === 'factory' ? 'factory' : payload.orgType,
        gstin: payload.gstin,
        lat: payload.lat || preset.lat,
        lng: payload.lng || preset.lng,
      });

      try {
        localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // ignore
      }
      setUser(profile);
      setIsDemoSession(false);
      setRevealedContacts({});
      setConnectionState('connected');
      pushToast(`Account created for ${org.name}.`, 'success');
    },
    [commitDemo, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
    if (isFirebaseConfigured && auth && !isDemoSession) {
      await fbSignOut(auth);
    }
    setUser(null);
    setIsDemoSession(false);
    setRevealedContacts({});
    pushToast('Signed out safely.', 'info');
  }, [isDemoSession, pushToast]);

  // ── FACTORY ACTIONS ──
  const createUrgentRequest = useCallback(
    async (input: CreateRequestInput): Promise<SpareRequest> => {
      if (!user || user.role !== 'factory') {
        throw new Error('Role guard: Only Factory accounts can create urgent spare-part requests.');
      }
      // Duplicate submission protection (same part + number within 10s)
      const dupKey = `${input.partName.trim().toLowerCase()}|${input.partNumber.trim().toUpperCase()}`;
      const prevTs = lastRequestStampRef.current.get(dupKey) || 0;
      if (Date.now() - prevTs < 10_000) {
        throw new Error('Duplicate submission blocked: an identical request was just raised.');
      }
      lastRequestStampRef.current.set(dupKey, Date.now());

      const now = new Date().toISOString();
      // 15-minute Borrow & Replace emergency handshake vs 20-minute standard order confirmation window
      const windowMins =
        input.exchangeMode === 'borrow_replace' || input.urgency === 'Critical — Line Stopped'
          ? 15
          : 20;
      const expiresAt = new Date(Date.now() + windowMins * 60 * 1000).toISOString();

      // Auto-rank closest matching suppliers for immediate notification
      const ranked = rankInventory(inventory, {
        query: input.partName,
        partNumber: input.partNumber,
        category: input.category,
        quantity: input.quantity,
        requiredSpecs: input.requiredSpecs,
        factoryLat: input.lat,
        factoryLng: input.lng,
        maxRadiusKm: 25,
        availabilityOnly: true,
      }).slice(0, 3);

      const notifiedIds = Array.from(new Set(ranked.map((m) => m.item.orgId)));

      const req: SpareRequest = {
        id: makeId('req'),
        factoryOrgId: user.orgId,
        factoryName: organisation?.name || 'Factory Unit',
        createdByUid: user.uid,
        partName: input.partName.trim(),
        partNumber: input.partNumber.trim().toUpperCase(),
        category: input.category,
        requiredSpecs: input.requiredSpecs,
        quantity: Math.max(1, input.quantity),
        urgency: input.urgency,
        exchangeMode: input.exchangeMode,
        neededBy: input.neededBy || expiresAt,
        locationLabel: input.locationLabel,
        ...(input.deliveryAddress || organisation?.structuredAddress
          ? { deliveryAddress: input.deliveryAddress || organisation?.structuredAddress }
          : {}),
        lat: input.lat,
        lng: input.lng,
        notes: input.notes.trim(),
        status: notifiedIds.length > 0 ? 'Supplier Notified' : 'Open',
        notifiedSupplierOrgIds: notifiedIds,
        acceptedSupplierOrgId: null,
        selectedInventoryId: ranked[0]?.item.id || null,
        expiresAt,
        confirmedAt: null,
        isDemo: isDemoSession,
        createdAt: now,
        updatedAt: now,
      };

      const newMatches: MatchRecord[] = ranked.map((r) => ({
        id: makeId('mat'),
        requestId: req.id,
        inventoryItemId: r.item.id,
        factoryOrgId: user.orgId,
        supplierOrgId: r.item.orgId,
        supplierName: r.item.supplierName,
        matchLabel: r.matchLabel,
        totalScore: r.score.totalScore,
        status: 'notified',
        createdAt: now,
        updatedAt: now,
      }));

      if (isLiveFirestore && db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        batch.set(doc(firestore, 'requests', req.id), req);
        newMatches.forEach((m) => batch.set(doc(firestore, 'matches', m.id), m));
        notifiedIds.forEach((supOrgId) => {
          const notif: NotificationRecord = {
            id: makeId('notif'),
            orgId: supOrgId,
            recipientRole: 'supplier',
            title:
              req.urgency === 'Critical — Line Stopped'
                ? `LINE DOWN: ${req.partName}`
                : `New Request: ${req.partName}`,
            message: `${req.factoryName} needs ${req.quantity} unit(s) (${windowMins}:00 window).`,
            linkTo: '/supplier/alerts',
            read: false,
            severity: req.urgency === 'Critical — Line Stopped' ? 'urgent' : 'info',
            createdAt: now,
          };
          batch.set(doc(firestore, 'notifications', notif.id), notif);
        });
        await batch.commit();
      } else {
        const newNotifs: NotificationRecord[] = notifiedIds.map((supOrgId) => ({
          id: makeId('notif'),
          orgId: supOrgId,
          recipientRole: 'supplier',
          title:
            req.urgency === 'Critical — Line Stopped'
              ? `LINE DOWN: ${req.partName}`
              : `New Request: ${req.partName}`,
          message: `${req.factoryName} needs ${req.quantity} unit(s) (${windowMins}:00 window).`,
          linkTo: '/supplier/alerts',
          read: false,
          severity: req.urgency === 'Critical — Line Stopped' ? 'urgent' : 'info',
          createdAt: now,
        }));
        commitDemo((prev) => ({
          ...prev,
          requests: [req, ...prev.requests],
          matches: [...newMatches, ...prev.matches],
          notifications: [...newNotifs, ...(prev.notifications || [])].slice(0, 60),
        }));
      }

      await appendAudit(
        'REQUEST_CREATED',
        'request',
        req.id,
        `Raised ${req.urgency} request for ${req.quantity}× ${req.partName}. Notified ${notifiedIds.length} nearby supplier(s).`
      );
      pushToast(
        `Request broadcast (${windowMins}:00 timer) — notified ${notifiedIds.length} nearby source(s).`,
        req.urgency === 'Critical — Line Stopped' ? 'urgent' : 'success'
      );
      return req;
    },
    [user, organisation, inventory, isDemoSession, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const updateRequestStatus = useCallback(
    async (requestId: string, nextStatus: RequestStatus) => {
      if (!user) throw new Error('Authentication required.');
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'requests', requestId), { status: nextStatus, updatedAt: now });
      } else {
        commitDemo((prev) => ({
          ...prev,
          requests: prev.requests.map((r) =>
            r.id === requestId ? { ...r, status: nextStatus, updatedAt: now } : r
          ),
        }));
      }
      await appendAudit(
        'REQUEST_STATUS_UPDATED',
        'request',
        requestId,
        `Updated request status to ${nextStatus}.`
      );
      pushToast(`Status updated to ${nextStatus}.`, 'success');
    },
    [user, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const updateBorrowReturnStatus = useCallback(
    async (requestId: string, borrowReturnStatus: BorrowReturnStatus) => {
      if (!user) throw new Error('Authentication required.');
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'requests', requestId), {
          borrowReturnStatus,
          ...(borrowReturnStatus === 'completed' ? { status: 'Completed' } : {}),
          updatedAt: now,
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          requests: prev.requests.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  borrowReturnStatus,
                  ...(borrowReturnStatus === 'completed' ? { status: 'Completed' as RequestStatus } : {}),
                  updatedAt: now,
                }
              : r
          ),
        }));
      }
      await appendAudit(
        'BORROW_RETURN_UPDATED',
        'request',
        requestId,
        `Updated Borrow & Replace return status to ${borrowReturnStatus}.`
      );
      pushToast(`Borrow & Replace status: ${borrowReturnStatus.replace('_', ' ')}.`, 'success');
    },
    [user, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const escalateRequest = useCallback(
    async (requestId: string) => {
      if (!user || user.role !== 'factory') return;
      const req = requests.find((r) => r.id === requestId);
      if (!req) return;
      const ranked = rankInventory(inventory, {
        query: req.partName,
        partNumber: req.partNumber,
        category: req.category,
        quantity: req.quantity,
        factoryLat: req.lat,
        factoryLng: req.lng,
        maxRadiusKm: 50,
      }).filter((m) => !req.notifiedSupplierOrgIds.includes(m.item.orgId));

      const nextSupplier = ranked[0];
      const now = new Date().toISOString();
      const newExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const updatedIds = nextSupplier
        ? [...req.notifiedSupplierOrgIds, nextSupplier.item.orgId]
        : req.notifiedSupplierOrgIds;

      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'requests', req.id), {
          status: 'Escalated',
          notifiedSupplierOrgIds: updatedIds,
          expiresAt: newExpiry,
          updatedAt: now,
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          requests: prev.requests.map((r) =>
            r.id === req.id
              ? { ...r, status: 'Escalated', notifiedSupplierOrgIds: updatedIds, expiresAt: newExpiry, updatedAt: now }
              : r
          ),
        }));
      }
      await appendAudit(
        'REQUEST_ESCALATED',
        'request',
        req.id,
        nextSupplier
          ? `Escalated & notified next closest match: ${nextSupplier.item.supplierName} (${nextSupplier.distanceKm.toFixed(1)} km).`
          : 'Escalated request — widened cluster search to 50 km.'
      );
      pushToast(
        nextSupplier
          ? `Escalated! Notified ${nextSupplier.item.supplierName} with fresh 15:00 timer.`
          : 'Escalated across wider 50 km radius.',
        'urgent'
      );
    },
    [user, requests, inventory, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const revealContact = useCallback(
    async (orgId: string, contextEntityId?: string): Promise<OrganisationContact> => {
      if (!user) throw new Error('Sign in required to reveal direct contact details.');
      let contact: OrganisationContact | undefined = revealedContacts[orgId];
      if (!contact && isLiveFirestore && db) {
        const snap = await getDoc(doc(db, 'organisationContacts', orgId));
        if (snap.exists()) contact = snap.data() as OrganisationContact;
      }
      if (!contact && !isLiveFirestore) {
        contact = demoStore.contacts.find((c) => c.orgId === orgId);
      }
      if (!contact) {
        const org = organisations.find((o) => o.id === orgId);
        contact = {
          orgId,
          contactPerson: org?.name || 'Verified Desk',
          phone: 'Contact pending verification',
          email: 'desk@sparepulse.demo',
        };
      }
      setRevealedContacts((prev) => ({ ...prev, [orgId]: contact! }));
      await appendAudit(
        'CONTACT_REVEALED',
        'contact',
        contextEntityId || orgId,
        `Unlocked direct phone/WhatsApp contact for ${organisations.find((o) => o.id === orgId)?.name || orgId}.`
      );
      pushToast('Direct contact unlocked & logged to audit trail.', 'success');
      return contact;
    },
    [user, revealedContacts, isLiveFirestore, demoStore.contacts, organisations, appendAudit, pushToast]
  );

  // ── SUPPLIER CONFIRMATION ──
  const submitConfirmation = useCallback(
    async (params: {
      requestId: string;
      decision: ConfirmationDecision;
      confirmedQty: number;
      quotedPrice: number | null;
      condition: PartCondition;
      etaMin: number | null;
      note: string;
      inventoryItemId?: string | null;
    }) => {
      if (!user || user.role !== 'supplier') {
        throw new Error('Role guard: Only Suppliers can respond to incoming alerts.');
      }
      const req = requests.find((r) => r.id === params.requestId);
      if (!req) throw new Error('Request not found.');
      // Prevent double-confirmation
      if (req.status === 'Accepted' && req.acceptedSupplierOrgId === user.orgId) {
        throw new Error('This request is already accepted by your organisation.');
      }
      if (params.confirmedQty < 0) {
        throw new Error('Confirmed quantity cannot be negative.');
      }

      const now = new Date().toISOString();
      const conf: ConfirmationRecord = {
        id: makeId('conf'),
        requestId: req.id,
        matchId: null,
        supplierOrgId: user.orgId,
        supplierName: organisation?.name || 'Supplier Yard',
        responderUid: user.uid,
        inventoryItemId: params.inventoryItemId || null,
        decision: params.decision,
        confirmedQty: params.confirmedQty,
        quotedPrice: params.quotedPrice,
        condition: params.condition,
        etaMin: params.etaMin,
        note: params.note.trim(),
        createdAt: now,
      };

      const isAccept = params.decision === 'accepted_pickup' || params.decision === 'sell_now';
      if (isAccept && (req.status === 'Expired' || Date.parse(req.expiresAt) <= Date.now())) {
        throw new Error('Request expired — confirmation window has elapsed.');
      }
      const nextReqStatus: RequestStatus = isAccept ? 'Accepted' : 'Declined';

      if (isLiveFirestore && db) {
        const firestore = db;
        await runTransaction(firestore, async (tx) => {
          const reqRef = doc(firestore, 'requests', req.id);
          const reqSnap = await tx.get(reqRef);
          if (!reqSnap.exists()) throw new Error('Request no longer exists.');
          const latestReq = reqSnap.data() as SpareRequest;
          if (isAccept && (latestReq.status === 'Expired' || Date.parse(latestReq.expiresAt) <= Date.now())) {
            tx.update(reqRef, { status: 'Expired', updatedAt: now });
            throw new Error('Confirmation window expired — this request can no longer be accepted.');
          }
          if (isAccept && latestReq.status === 'Accepted') {
            throw new Error('Already accepted by a supplier (double-confirmation prevented).');
          }

          if (params.inventoryItemId && isAccept) {
            const invRef = doc(firestore, 'inventory_items', params.inventoryItemId);
            const invSnap = await tx.get(invRef);
            if (invSnap.exists()) {
              const latestItem = invSnap.data() as InventoryItem;
              if (latestItem.orgId !== user.orgId) {
                throw new Error('Cannot reserve another organisation’s stock.');
              }
              const avail = latestItem.quantity - latestItem.reservedQty;
              if (avail < params.confirmedQty) {
                throw new Error(`Insufficient stock: only ${avail} unreserved unit(s) available.`);
              }
              const newReserved = latestItem.reservedQty + params.confirmedQty;
              tx.update(invRef, {
                last_confirmed_at: now,
                reservedQty: newReserved,
                status: newReserved >= latestItem.quantity ? 'reserved' : latestItem.status,
                freshness: newReserved >= latestItem.quantity ? 'Reserved' : 'Recently Confirmed',
              });
            }
          }

          tx.set(doc(firestore, 'confirmations', conf.id), conf);
          if (isAccept) {
            tx.update(reqRef, {
              status: 'Accepted',
              acceptedSupplierOrgId: user.orgId,
              confirmedAt: now,
              updatedAt: now,
              ...(req.exchangeMode === 'borrow_replace'
                ? {
                    borrowReturnStatus: 'pending_return',
                    borrowReturnDate: new Date(Date.now() + 24 * 36e5).toISOString(),
                  }
                : {}),
            });
          }
          const notifId = makeId('notif');
          tx.set(doc(firestore, 'notifications', notifId), {
            id: notifId,
            orgId: req.factoryOrgId,
            recipientRole: 'factory',
            title: isAccept
              ? `Order Accepted: ${req.partName}`
              : `Declined by ${organisation?.name || 'Supplier'}`,
            message: isAccept
              ? `${organisation?.name || 'Supplier'} confirmed ${params.confirmedQty} unit(s) (ETA ~${params.etaMin ?? 15} min).`
              : `Marked unavailable. Other matching suppliers remain active.`,
            linkTo: '/request/urgent',
            read: false,
            severity: isAccept ? 'success' : 'urgent',
            createdAt: now,
          });
          const txAuditId = makeId('log');
          tx.set(doc(firestore, 'audit_logs', txAuditId), {
            id: txAuditId,
            orgId: user.orgId,
            actorUid: user.uid,
            actorName: user.displayName,
            actorRole: user.role,
            action: isAccept ? 'CONFIRMATION_ACCEPTED_TX' : 'CONFIRMATION_DECLINED_TX',
            entityType: 'confirmation',
            entityId: conf.id,
            summary: isAccept
              ? `Atomic runTransaction accepted ${params.confirmedQty}× ${req.partName}.`
              : `Declined ${req.partName}.`,
            createdAt: now,
          });
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          confirmations: [conf, ...prev.confirmations],
          requests: prev.requests.map((r) => {
            if (r.id !== req.id) return r;
            if (isAccept) {
              return {
                ...r,
                status: 'Accepted',
                acceptedSupplierOrgId: user.orgId,
                confirmedAt: now,
                updatedAt: now,
              };
            }
            // Declining removes only this candidate without breaking buyer's other options
            return {
              ...r,
              notifiedSupplierOrgIds: r.notifiedSupplierOrgIds.filter((id) => id !== user.orgId),
              updatedAt: now,
            };
          }),
          matches: prev.matches.map((m) =>
            m.requestId === req.id && m.supplierOrgId === user.orgId
              ? { ...m, status: isAccept ? 'accepted' : 'declined', updatedAt: now }
              : m
          ),
          inventory: prev.inventory.map((i) => {
            if (i.id !== params.inventoryItemId || i.orgId !== user.orgId) return i;
            if (!isAccept) return i;
            const newReserved = Math.min(i.quantity, i.reservedQty + params.confirmedQty);
            return {
              ...i,
              last_confirmed_at: now,
              reservedQty: newReserved,
              status: newReserved >= i.quantity ? 'reserved' : i.status,
              freshness: newReserved >= i.quantity ? 'Reserved' : 'Recently Confirmed',
            };
          }),
        }));
      }

      await appendAudit(
        `CONFIRMATION_${params.decision.toUpperCase()}`,
        'confirmation',
        conf.id,
        isAccept
          ? `Confirmed ${params.confirmedQty}× ${req.partName} (${params.decision === 'sell_now' ? 'Sell Now' : 'Pickup Ready'}).`
          : `Declined request ${req.id} (${req.partName}); other candidates remain active.`
      );
      pushToast(
        isAccept
          ? `Request accepted! Stock confirmation timestamp updated (${nextReqStatus}).`
          : 'Marked unavailable. Buyer’s other matching suppliers remain active.',
        isAccept ? 'success' : 'info'
      );
    },
    [user, requests, organisation, inventory, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  // ── SUPPLIER INVENTORY CRUD ──
  const assertSupplier = useCallback(() => {
    if (!user || user.role !== 'supplier') {
      throw new Error('Role guard: Only Supplier accounts can modify inventory.');
    }
  }, [user]);

  const addInventoryItem = useCallback(
    async (input: InventoryFormInput) => {
      assertSupplier();
      if (input.quantity < 0 || input.unitPrice < 0) {
        throw new Error('Quantity and price must be non-negative.');
      }
      const now = new Date().toISOString();
      const qty = Math.max(0, input.quantity);
      const reservedQty = Math.max(0, Math.min(qty, input.reservedQty));
      const item: InventoryItem = {
        id: makeId('inv'),
        orgId: user!.orgId,
        supplierName: organisation?.name || 'Supplier Yard',
        orgType: organisation?.orgType || 'dealer',
        partName: input.partName.trim(),
        partNumber: input.partNumber.trim().toUpperCase(),
        category: input.category,
        brand: input.brand.trim() || 'Generic',
        quantity: qty,
        unitPrice: Math.max(0, input.unitPrice),
        reservedQty,
        condition: input.condition,
        status: qty === 0 ? 'unavailable' : input.status,
        freshness: qty === 0 ? 'Unavailable' : reservedQty >= qty ? 'Reserved' : 'Recently Confirmed',
        ...(input.hsnCode ? { hsnCode: input.hsnCode.trim() } : {}),
        ...(input.moq ? { moq: Math.max(1, input.moq) } : {}),
        ...(input.tags && input.tags.length > 0 ? { tags: input.tags.slice(0, 12) } : {}),
        specs: input.specs,
        images: input.images || [],
        description: input.description.trim(),
        zone: organisation?.zone || 'Hingna MIDC',
        city: organisation?.city || 'Nagpur',
        lat: organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat,
        lng: organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng,
        verified: organisation?.verificationStatus === 'verified',
        daysIdle: 0,
        archived: false,
        last_confirmed_at: now,
        updated_at: now,
        isDemo: isDemoSession,
      };
      if (isLiveFirestore && db) {
        await setDoc(doc(db, 'inventory_items', item.id), item);
      } else {
        commitDemo((prev) => ({ ...prev, inventory: [item, ...prev.inventory] }));
      }
      await appendAudit('INVENTORY_ADDED', 'inventory', item.id, `Added ${item.partName} (${qty} units).`);
      pushToast(`Added "${item.partName}" to inventory.`, 'success');
    },
    [assertSupplier, user, organisation, isDemoSession, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const updateInventoryItem = useCallback(
    async (itemId: string, patch: Partial<InventoryFormInput>) => {
      assertSupplier();
      const target = inventory.find((i) => i.id === itemId);
      if (!target || target.orgId !== user!.orgId) {
        throw new Error('Org guard: Cannot edit another organisation’s inventory.');
      }
      if (patch.quantity !== undefined && patch.quantity < 0) {
        throw new Error('Quantity cannot be negative.');
      }
      // Strictly preserves last_confirmed_at — ONLY updates updated_at!
      const now = new Date().toISOString();
      const qty = patch.quantity !== undefined ? Math.max(0, patch.quantity) : target.quantity;
      const reservedQty =
        patch.reservedQty !== undefined ? Math.max(0, Math.min(qty, patch.reservedQty)) : Math.min(qty, target.reservedQty);
      const status = qty === 0 ? 'unavailable' : patch.status ?? target.status;
      const updateObj = {
        ...patch,
        partNumber: patch.partNumber !== undefined ? patch.partNumber.trim().toUpperCase() : target.partNumber,
        quantity: qty,
        reservedQty,
        status,
        updated_at: now,
      };
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'inventory_items', itemId), updateObj);
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) => (i.id === itemId ? { ...i, ...updateObj } : i)),
        }));
      }
      await appendAudit('INVENTORY_EDITED', 'inventory', itemId, `Edited ${target.partName} (confirmation timestamp preserved).`);
      pushToast('Item updated — last_confirmed_at preserved separately.', 'info');
    },
    [assertSupplier, inventory, user, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const archiveInventoryItem = useCallback(
    async (itemId: string) => {
      assertSupplier();
      const target = inventory.find((i) => i.id === itemId);
      if (!target || target.orgId !== user!.orgId) {
        throw new Error('Org guard: Cannot archive another organisation’s inventory.');
      }
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'inventory_items', itemId), { archived: true, updated_at: now });
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) =>
            i.id === itemId ? { ...i, archived: true, updated_at: now } : i
          ),
        }));
      }
      await appendAudit('INVENTORY_ARCHIVED', 'inventory', itemId, `Soft-archived ${target.partName}.`);
      pushToast(`Archived "${target.partName}".`, 'info');
    },
    [assertSupplier, inventory, user, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const confirmInventoryStock = useCallback(
    async (itemId: string) => {
      assertSupplier();
      const target = inventory.find((i) => i.id === itemId);
      if (!target || target.orgId !== user!.orgId) {
        throw new Error('Org guard: Cannot confirm another organisation’s stock.');
      }
      const now = new Date().toISOString();
      const nextStatus: StockStatus = target.quantity > 0 ? 'available' : 'unavailable';
      const nextFresh = target.quantity > 0 ? 'Recently Confirmed' : 'Unavailable';
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'inventory_items', itemId), {
          last_confirmed_at: now,
          status: nextStatus,
          freshness: nextFresh,
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) =>
            i.id === itemId
              ? { ...i, last_confirmed_at: now, status: nextStatus, freshness: nextFresh }
              : i
          ),
        }));
      }
      await appendAudit('STOCK_CONFIRMED', 'inventory', itemId, `Confirmed availability for ${target.partNumber || target.partName}.`);
      pushToast(`Confirmed live stock for ${target.partNumber || target.partName}.`, 'success');
    },
    [assertSupplier, inventory, user, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const adjustInventoryQty = useCallback(
    async (itemId: string, delta: number) => {
      assertSupplier();
      const target = inventory.find((i) => i.id === itemId && i.orgId === user!.orgId);
      if (!target) throw new Error('Item not found or outside your organisation.');
      const nextQty = target.quantity + delta;
      if (nextQty < 0) {
        throw new Error('Negative stock quantity is not allowed.');
      }
      const nextReserved = Math.min(target.reservedQty, nextQty);
      const nextStatus: StockStatus = nextQty === 0 ? 'unavailable' : nextReserved >= nextQty ? 'reserved' : 'available';
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'inventory_items', itemId), {
          quantity: nextQty,
          reservedQty: nextReserved,
          status: nextStatus,
          updated_at: now,
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) =>
            i.id === itemId
              ? { ...i, quantity: nextQty, reservedQty: nextReserved, status: nextStatus, updated_at: now }
              : i
          ),
        }));
      }
      pushToast(`Quantity updated to ${nextQty} (confirmation timestamp preserved).`, 'info');
    },
    [assertSupplier, inventory, user, isLiveFirestore, commitDemo, pushToast]
  );

  const toggleInventoryPaused = useCallback(
    async (itemId: string) => {
      assertSupplier();
      const target = inventory.find((i) => i.id === itemId && i.orgId === user!.orgId);
      if (!target) return;
      const nextPaused = !target.paused;
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'inventory_items', itemId), {
          paused: nextPaused,
          updated_at: now,
        });
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) =>
            i.id === itemId ? { ...i, paused: nextPaused, updated_at: now } : i
          ),
        }));
      }
      pushToast(nextPaused ? 'Listing paused (hidden from buyers).' : 'Listing active in catalog.', 'info');
    },
    [assertSupplier, inventory, user, isLiveFirestore, commitDemo, pushToast]
  );

  const persistThemePreference = useCallback(
    async (nextTheme: ThemeMode) => {
      if (!user || !isLiveFirestore || !db) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), { themePreference: nextTheme });
      } catch {
        // non-blocking
      }
    },
    [user, isLiveFirestore]
  );

  const toggleWishlist = useCallback(
    async (inventoryItemId: string) => {
      if (!user || user.role !== 'factory') {
        throw new Error('Wishlist is available to Factory (Buyer) accounts.');
      }
      const existing = wishlists.find((w) => w.inventoryItemId === inventoryItemId);
      if (existing) {
        if (isLiveFirestore && db) {
          await deleteDoc(doc(db, 'wishlists', existing.id));
        } else {
          commitDemo((prev) => ({
            ...prev,
            wishlists: (prev.wishlists || []).filter((w) => w.id !== existing.id),
          }));
        }
        pushToast('Removed from Wishlist.', 'info');
      } else {
        const w: WishlistItem = {
          id: makeId('wish'),
          orgId: user.orgId,
          userUid: user.uid,
          inventoryItemId,
          createdAt: new Date().toISOString(),
        };
        if (isLiveFirestore && db) {
          await setDoc(doc(db, 'wishlists', w.id), w);
        } else {
          commitDemo((prev) => ({
            ...prev,
            wishlists: [w, ...(prev.wishlists || [])],
          }));
        }
        pushToast('Saved to Wishlist.', 'success');
      }
    },
    [user, wishlists, isLiveFirestore, commitDemo, pushToast]
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      if (!user) return;
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'notifications', notifId), { read: true });
      } else {
        commitDemo((prev) => ({
          ...prev,
          notifications: (prev.notifications || []).map((n) =>
            n.id === notifId ? { ...n, read: true } : n
          ),
        }));
      }
    },
    [user, isLiveFirestore, commitDemo]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (isLiveFirestore && db) {
      const firestore = db;
      const batch = writeBatch(firestore);
      unread.forEach((n) => batch.update(doc(firestore, 'notifications', n.id), { read: true }));
      await batch.commit();
    } else {
      commitDemo((prev) => ({
        ...prev,
        notifications: (prev.notifications || []).map((n) =>
          n.orgId === user.orgId ? { ...n, read: true } : n
        ),
      }));
    }
  }, [user, notifications, isLiveFirestore, commitDemo]);

  const publishReviewedImport = useCallback(
    async (params: {
      filename: string;
      sourceType: 'csv' | 'xlsx' | 'ocr';
      rows: ExtractedInventoryRow[];
      validOnly: boolean;
    }): Promise<StockImportBatch> => {
      assertSupplier();
      const { filename, sourceType, rows, validOnly } = params;
      const now = new Date().toISOString();
      const batchId = makeId('impbatch');

      const blockingErrors = rows.filter((r) => !r.excluded && r.reviewStatus === 'error');
      if (blockingErrors.length > 0 && !validOnly) {
        throw new Error(
          `Blocked: ${blockingErrors.length} error row(s) remain. Fix or exclude them, or enable "Publish valid rows only".`
        );
      }

      const excludedCount = rows.filter((r) => r.excluded).length;
      const candidateRows = rows.filter((r) => !r.excluded && (!validOnly || r.reviewStatus !== 'error'));

      const createdItems: InventoryItem[] = [];
      const mergedUpdates: { id: string; nextQty: number; nextStatus: StockStatus }[] = [];
      const replacedUpdates: { id: string; patch: Partial<InventoryItem> }[] = [];
      const affectedItemIds: string[] = [];
      let skippedCount = rows.filter((r) => !r.excluded && validOnly && r.reviewStatus === 'error').length;

      for (const r of candidateRows) {
        const parsedQty = Math.max(0, Math.round(Number(r.qty) || 0));
        const parsedPrice = Math.max(0, Number(r.unit_price) || 0);
        const specsObj = parseSpecsString(r.specs);

        if (r.isDuplicateInDb && r.existingItemId) {
          const existing = inventory.find((i) => i.id === r.existingItemId && i.orgId === user!.orgId);
          if (!existing || r.duplicateAction === 'skip') {
            skippedCount += 1;
            continue;
          }
          if (r.duplicateAction === 'merge_qty') {
            const nextQty = existing.quantity + parsedQty;
            mergedUpdates.push({
              id: existing.id,
              nextQty,
              nextStatus: nextQty > 0 ? (existing.reservedQty >= nextQty ? 'reserved' : 'available') : 'unavailable',
            });
            affectedItemIds.push(existing.id);
            continue;
          }
          if (r.duplicateAction === 'replace') {
            replacedUpdates.push({
              id: existing.id,
              patch: {
                partName: r.part_name.trim(),
                partNumber: r.part_number.trim().toUpperCase(),
                category: r.category,
                brand: r.manufacturer.trim() || 'Generic',
                quantity: parsedQty,
                unitPrice: parsedPrice,
                condition: r.condition,
                status: parsedQty > 0 ? 'available' : 'unavailable',
                freshness: parsedQty > 0 ? 'Confirmation Needed' : 'Unavailable',
                freshness_status: parsedQty > 0 ? 'confirmation_needed' : 'unavailable',
                specs: Object.keys(specsObj).length > 0 ? specsObj : existing.specs,
                importBatchId: batchId,
                updated_at: now,
                // NOTE: last_confirmed_at deliberately untouched!
              },
            });
            affectedItemIds.push(existing.id);
            continue;
          }
        }

        const item: InventoryItem = {
          id: makeId('inv'),
          orgId: user!.orgId,
          supplierName: organisation?.name || 'Supplier Yard',
          orgType: organisation?.orgType === 'repair_shop' ? 'repair_shop' : 'dealer',
          partName: r.part_name.trim(),
          partNumber: r.part_number.trim().toUpperCase(),
          category: r.category,
          brand: r.manufacturer.trim() || 'Generic',
          quantity: parsedQty,
          unitPrice: parsedPrice,
          reservedQty: 0,
          condition: r.condition,
          status: parsedQty > 0 ? 'available' : 'unavailable',
          freshness: parsedQty > 0 ? 'Confirmation Needed' : 'Unavailable',
          freshness_status: parsedQty > 0 ? 'confirmation_needed' : 'unavailable',
          importBatchId: batchId,
          specs: specsObj,
          description: `Imported from ${filename} (batch ${batchId}) — awaiting explicit confirmation.`,
          zone: organisation?.zone || 'Hingna MIDC',
          city: organisation?.city || 'Nagpur',
          lat: organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat,
          lng: organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng,
          verified: organisation?.verificationStatus === 'verified',
          daysIdle: 0,
          archived: false,
          last_confirmed_at: null,
          updated_at: now,
          isDemo: isDemoSession,
        };
        createdItems.push(item);
        affectedItemIds.push(item.id);
      }

      const batchRecord: StockImportBatch = {
        id: batchId,
        orgId: user!.orgId,
        filename: filename.slice(0, 200),
        sourceType,
        reviewerUid: user!.uid,
        reviewerName: user!.displayName,
        totalRows: rows.length,
        createdCount: createdItems.length,
        mergedCount: mergedUpdates.length,
        replacedCount: replacedUpdates.length,
        skippedCount,
        excludedCount,
        affectedItemIds: affectedItemIds.slice(0, 500),
        status: 'published',
        createdAt: now,
        undoneAt: null,
      };

      const auditEntry: AuditLogEntry = {
        id: makeId('log'),
        orgId: user!.orgId,
        actorUid: user!.uid,
        actorName: user!.displayName,
        actorRole: user!.role,
        action: 'STOCK_IMPORT_PUBLISHED',
        entityType: 'inventory',
        entityId: batchId,
        summary: `Approved & published "${filename}" (${createdItems.length} new, ${mergedUpdates.length} merged, ${replacedUpdates.length} replaced, ${skippedCount} skipped, ${excludedCount} excluded).`,
        createdAt: now,
      };

      if (isLiveFirestore && db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        createdItems.forEach((it) => batch.set(doc(firestore, 'inventory_items', it.id), it));
        mergedUpdates.forEach((u) =>
          batch.update(doc(firestore, 'inventory_items', u.id), {
            quantity: u.nextQty,
            status: u.nextStatus,
            importBatchId: batchId,
            updated_at: now,
          })
        );
        replacedUpdates.forEach((u) =>
          batch.update(doc(firestore, 'inventory_items', u.id), u.patch)
        );
        batch.set(doc(firestore, 'stock_imports', batchRecord.id), batchRecord);
        batch.set(doc(firestore, 'audit_logs', auditEntry.id), auditEntry);
        await batch.commit();
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: [
            ...createdItems,
            ...prev.inventory.map((it) => {
              const m = mergedUpdates.find((u) => u.id === it.id);
              if (m) {
                return {
                  ...it,
                  quantity: m.nextQty,
                  status: m.nextStatus,
                  importBatchId: batchId,
                  updated_at: now,
                };
              }
              const rep = replacedUpdates.find((u) => u.id === it.id);
              if (rep) return { ...it, ...rep.patch };
              return it;
            }),
          ],
          stockImports: [batchRecord, ...(prev.stockImports || [])],
          auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 60),
        }));
      }

      pushToast(
        `Published batch: ${createdItems.length} created, ${mergedUpdates.length} merged, ${replacedUpdates.length} replaced.`,
        'success'
      );
      return batchRecord;
    },
    [assertSupplier, user, organisation, inventory, isDemoSession, isLiveFirestore, commitDemo, pushToast]
  );

  const undoImportBatch = useCallback(
    async (batchId: string) => {
      assertSupplier();
      const targetBatch = stockImports.find((b) => b.id === batchId && b.orgId === user!.orgId);
      if (!targetBatch || targetBatch.status === 'undone') return;
      const now = new Date().toISOString();

      const createdByBatch = inventory.filter(
        (i) => i.orgId === user!.orgId && i.importBatchId === batchId && i.last_confirmed_at === null
      );

      const auditEntry: AuditLogEntry = {
        id: makeId('log'),
        orgId: user!.orgId,
        actorUid: user!.uid,
        actorName: user!.displayName,
        actorRole: user!.role,
        action: 'STOCK_IMPORT_UNDONE',
        entityType: 'inventory',
        entityId: batchId,
        summary: `Undid/archived import batch "${targetBatch.filename}" (${createdByBatch.length} unconfirmed item(s) archived).`,
        createdAt: now,
      };

      if (isLiveFirestore && db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        createdByBatch.forEach((it) =>
          batch.update(doc(firestore, 'inventory_items', it.id), { archived: true, updated_at: now })
        );
        batch.update(doc(firestore, 'stock_imports', batchId), {
          status: 'undone',
          undoneAt: now,
        });
        batch.set(doc(firestore, 'audit_logs', auditEntry.id), auditEntry);
        await batch.commit();
      } else {
        commitDemo((prev) => ({
          ...prev,
          inventory: prev.inventory.map((i) =>
            createdByBatch.some((c) => c.id === i.id) ? { ...i, archived: true, updated_at: now } : i
          ),
          stockImports: (prev.stockImports || []).map((b) =>
            b.id === batchId ? { ...b, status: 'undone', undoneAt: now } : b
          ),
          auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 60),
        }));
      }

      pushToast(`Archived ${createdByBatch.length} item(s) from batch "${targetBatch.filename}".`, 'info');
    },
    [assertSupplier, stockImports, inventory, user, isLiveFirestore, commitDemo, pushToast]
  );

  // ── SETTINGS ──
  const updateOrganisationSettings = useCallback(
    async (patch: {
      name?: string;
      address?: string;
      city?: string;
      zone?: string;
      gstin?: string;
      lat?: number;
      lng?: number;
      notifications?: NotificationPrefs;
    }) => {
      if (!user || !organisation) return;
      const now = new Date().toISOString();
      if (isLiveFirestore && db) {
        await updateDoc(doc(db, 'organisations', organisation.id), { ...patch, updatedAt: now });
      } else {
        commitDemo((prev) => ({
          ...prev,
          organisations: prev.organisations.map((o) =>
            o.id === organisation.id ? { ...o, ...patch, updatedAt: now } : o
          ),
        }));
      }
      await appendAudit('SETTINGS_UPDATED', 'settings', organisation.id, 'Updated organisation profile & preferences.');
      pushToast('Settings saved successfully.', 'success');
    },
    [user, organisation, isLiveFirestore, commitDemo, appendAudit, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = defaultDemoStore();
    setDemoStore(fresh);
    persistDemoStore(fresh);
    channelRef.current?.postMessage({ type: 'SYNC_V2', payload: fresh });
    pushToast('Demo cluster data reset.', 'info');
  }, [pushToast]);

  return (
    <SparePulseContext.Provider
      value={{
        isFirebaseConfigured,
        isLiveFirestore,
        isDemoSession,
        connectionState,
        lastSyncedAt,
        authLoading,
        dataLoading,
        error,
        clearError: () => setError(null),
        user,
        organisation,
        organisations,
        inventory,
        requests,
        matches,
        confirmations,
        stockImports,
        wishlists,
        notifications,
        auditLogs,
        revealedContacts,
        toasts,
        pushToast,
        dismissToast,
        loginWithEmail,
        registerWithEmail,
        loginDemoRole,
        logout,
        createUrgentRequest,
        updateRequestStatus,
        updateBorrowReturnStatus,
        escalateRequest,
        revealContact,
        submitConfirmation,
        addInventoryItem,
        updateInventoryItem,
        archiveInventoryItem,
        confirmInventoryStock,
        adjustInventoryQty,
        toggleInventoryPaused,
        persistThemePreference,
        toggleWishlist,
        markNotificationRead,
        markAllNotificationsRead,
        publishReviewedImport,
        undoImportBatch,
        updateOrganisationSettings,
        resetDemoData,
      }}
    >
      {children}
    </SparePulseContext.Provider>
  );
}

export function useSparePulse() {
  const ctx = useContext(SparePulseContext);
  if (!ctx) throw new Error('useSparePulse must be used inside SparePulseProvider');
  return ctx;
}
