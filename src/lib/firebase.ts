import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getFirestore,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { makeId } from './format';
import type {
  Organisation,
  OrganisationContact,
  OrgType,
  UserProfile,
  UserRole,
} from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.warn('[SparePulse] Firebase initialization failed; falling back to Demo Mode.', err);
    app = null;
    auth = null;
    db = null;
  }
}

export interface SignupHelperInput {
  email: string;
  password: string;
  role: UserRole; // strictly 'factory' | 'supplier'
  businessName: string;
  displayName: string;
  phone: string;
  city: string;
  zone: string;
  address: string;
  orgType: OrgType;
  gstin: string;
  lat: number;
  lng: number;
}

/**
 * Modular signup helper that creates:
 *  - users/{uid} with { uid, email, role, orgId, businessName, displayName, phone, verificationStatus, createdAt }
 *  - organisations/{orgId} (non-PII directory profile)
 *  - organisationContacts/{orgId} (auth-gated contact details)
 * atomically inside a single Firestore writeBatch.
 */
export async function signupWithRole(input: SignupHelperInput): Promise<{
  profile: UserProfile;
  organisation: Organisation;
  contact: OrganisationContact;
}> {
  if (!auth || !db) {
    throw new Error('Firebase is not initialized. Provide VITE_FIREBASE_* values in .env first.');
  }
  if (input.role !== 'factory' && input.role !== 'supplier') {
    throw new Error('Invalid role: must be strictly "factory" or "supplier".');
  }

  const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
  const uid = cred.user.uid;
  const orgId = makeId(`org-${input.role}`);
  const now = new Date().toISOString();

  const profile: UserProfile = {
    uid,
    email: input.email.trim(),
    displayName: input.displayName.trim(),
    businessName: input.businessName.trim(),
    role: input.role,
    orgId,
    phone: input.phone.trim(),
    verificationStatus: 'pending',
    createdAt: now,
  };

  const organisation: Organisation = {
    id: orgId,
    name: input.businessName.trim(),
    role: input.role,
    orgType: input.role === 'factory' ? 'factory' : input.orgType,
    ownerUid: uid,
    city: input.city.trim(),
    zone: input.zone,
    address: input.address.trim(),
    lat: input.lat,
    lng: input.lng,
    gstin: input.gstin.trim().toUpperCase(),
    verificationStatus: 'pending',
    rating: 5.0,
    avgResponseMin: 12,
    availablePartCount: 0,
    notifications: { inApp: true, email: true, whatsapp: true },
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };

  const contact: OrganisationContact = {
    orgId,
    contactPerson: input.displayName.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    whatsapp: input.phone.replace(/\D/g, ''),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), profile);
  batch.set(doc(db, 'organisations', orgId), organisation);
  batch.set(doc(db, 'organisationContacts', orgId), contact);
  await batch.commit();

  return { profile, organisation, contact };
}

export { app, auth, db };
