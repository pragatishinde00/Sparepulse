# SparePulse

Hyperlocal industrial spare-part discovery (Hingna MIDC / MIHAN Nagpur demo cluster) built with **React + Vite + Tailwind CSS v4 + Firebase (Auth & Firestore) + Leaflet.js OpenStreetMap**.

## Key Features
- **Crisp Industrial Workspace & Theme Toggle**: Deep-navy sidebar, light-slate canvas, electric-blue AI match tags, emerald-green verified/confirmed badges, red/orange **Line Down** emergency alerts, plus live **Light / Dark / High-Contrast** theme toggle and **Connected / Syncing / Demo Mode** connection indicator.
- **Strict Role Separation & Security**:
  - Separate login/signup flows: `/auth/factory` (Buyer) and `/auth/supplier` (Seller / Dealer / Repair Shop).
  - Route guards block Factories from accessing `/supplier` and Suppliers from submitting Factory SOS requests.
  - Contact phone numbers are isolated in `organisationContacts/{orgId}` and gated behind authentication plus an explicit **Contact** action.
  - Production-grade Cloud Firestore Security Rules in `firestore.rules` enforce role, org ownership, immutability, and forward status transitions.
- **Real Leaflet.js OpenStreetMap**: Interactive `L.map`, custom markers, search radius circle, click-to-focus popups, and a safe fallback banner if tiles fail to load.
- **Explainable Ranking & Honest Match Labels**:
  - Deterministic weighting: Exact part number (40), specs/category (25), Haversine distance (15), stock freshness (12), verification (8).
  - Honest labels: **Exact Match**, **Possible Match**, and **Needs Verification** — never falsely claims compatibility.
- **Live Inventory & Freshness**:
  - Supplier inventory CRUD, mark unavailable, **CSV import** with sample template download and validation preview.
  - Separate `last_confirmed_at` and `updated_at` timestamps with **Recently Confirmed**, **Confirmation Needed**, **Reserved**, and **Unavailable** freshness states.
  - Real-time incoming SOS alerts (`onSnapshot` in Firebase mode, `BroadcastChannel` cross-tab live sync in Demo Mode).
- **Transactions Pipeline & Cluster Analytics**: `open` → `source_contacted` → `sourced` / `declined` with 4 crisp KPIs and clearly labeled Hingna MIDC demo cluster stats.

## Run Locally
```bash
npm install
npm run dev
```

## Connect Live Firebase (Optional)
1. Copy `.env.example` to `.env.local` and fill in your Firebase web app config (`VITE_FIREBASE_*`).
2. Enable **Email/Password** in Firebase Authentication.
3. Deploy security rules & indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

When `.env.local` is omitted, SparePulse automatically runs in **Demo Mode** with realistic Hingna MIDC / MIHAN seed data and real-time cross-tab sync via `BroadcastChannel` so you can test both Factory and Supplier portals side by side.
