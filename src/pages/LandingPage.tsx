import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Factory,
  MapPin,
  Repeat2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { CATEGORY_IMAGES, HERO_IMAGE } from '../data/seedData';
import { MULTI_IMAGE_CATALOG_SEED } from '../data/catalogSeed';
import { getPartImages } from '../lib/partImages';
import { formatInr } from '../lib/format';
import { analyzeProductImageDraft, type ProductImageDraftResult } from '../services/aiService';
import { ImageGallery } from '../components/catalog/ImageGallery';
import { DemoDataBadge, FreshnessBadge, SyncStatusDot } from '../components/ui/Badges';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { SparePulseLogo } from '../components/ui/SparePulseLogo';
import { useSparePulse } from '../context/SparePulseContext';

const SAMPLE_PREVIEW_CHIPS = [
  { id: 'bearing', label: '6205 Bearing (25×52×15mm)', hint: '6205 bearing', category: 'Bearings' as const },
  { id: 'sensor', label: 'M12 Inductive Sensor', hint: 'omron sensor m12', category: 'Sensors' as const },
  { id: 'valve', label: 'Solenoid Valve (G1/4)', hint: 'solenoid valve festo', category: 'Pneumatics' as const },
  { id: 'motor', label: '3-Phase Motor 2.2 kW', hint: 'siemens motor 3-phase', category: 'Motors' as const },
];

export function LandingPage() {
  const { connectionState, isDemoSession, user } = useSparePulse();
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [workflowRole, setWorkflowRole] = useState<'factory' | 'supplier'>('factory');

  // Pre-login interactive Photo Lookup Preview widget state
  const [previewBusy, setPreviewBusy] = useState(false);
  const [activeHint, setActiveHint] = useState<string>('6205 bearing');
  const [activeCategory, setActiveCategory] = useState<'Bearings' | 'Sensors' | 'Pneumatics' | 'Motors'>('Bearings');
  const [draftPreview, setDraftPreview] = useState<ProductImageDraftResult>({
    draft: {
      partName: 'SKF 6205-2RS1 Deep Groove Ball Bearing',
      partNumber: 'SKF-6205-2RS1',
      brand: 'SKF',
      category: 'Bearings',
      dimensions: '25×52×15mm',
      condition: 'New',
      hsnCode: '84821011',
      tags: ['6205', '25x52x15', 'ball-bearing'],
    },
    suggestedAngles: [
      { angle: 'marking', label: 'Etched Bearing Marking', reason: 'Verify Open vs 2RS vs ZZ suffix' },
      { angle: 'side', label: 'Seal / Face & Width', reason: 'Confirm rubber seal vs metal shield' },
      { angle: 'packaging', label: 'OEM Box / Batch Label', reason: 'Confirm authenticity & lot stamp' },
    ],
    verificationWarning:
      'Demo vision match (25x52x15mm series) — always verify etched marking & seal type before install.',
    source: 'demo_vision',
  });

  const clusterStats = useMemo(() => {
    const zones = ['Hingna MIDC', 'Ambad MIDC', 'MIHAN'];
    return zones.map((z) => {
      const items = MULTI_IMAGE_CATALOG_SEED.filter((i) => i.zone.toLowerCase().includes(z.toLowerCase().split(' ')[0]));
      const fresh = items.filter((i) => i.freshness === 'Recently Confirmed').length;
      return { zone: z, total: items.length, fresh };
    });
  }, []);

  const previewCandidates = useMemo(
    () =>
      MULTI_IMAGE_CATALOG_SEED.filter((item) => item.category === activeCategory).slice(0, 3),
    [activeCategory]
  );

  const runSamplePreview = async (hint: string, cat: 'Bearings' | 'Sensors' | 'Pneumatics' | 'Motors', file?: File) => {
    setActiveHint(hint);
    setActiveCategory(cat);
    setPreviewBusy(true);
    try {
      const res = await analyzeProductImageDraft(hint, file);
      setDraftPreview(res);
      if (res.draft.category === 'Bearings' || res.draft.category === 'Sensors' || res.draft.category === 'Pneumatics' || res.draft.category === 'Motors') {
        setActiveCategory(res.draft.category);
      }
    } finally {
      setPreviewBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--sp-bg)' }}>
      {/* Header */}
      <header
        className="sticky top-0 z-30 h-16 px-4 sm:px-8 flex items-center justify-between border-b backdrop-blur"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}
      >
        <Link to="/" className="hover:opacity-90">
          <SparePulseLogo size={36} showText subtitle="Fast. Local. Back Online." />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold" style={{ color: 'var(--sp-text-secondary)' }}>
          <a href="#photo-preview" className="hover:opacity-75">Photo Lookup</a>
          <a href="#how-it-works" className="hover:opacity-75">Workflow</a>
          <a href="#trust" className="hover:opacity-75">Trust &amp; Safety</a>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:block">
            <SyncStatusDot state={connectionState} isDemo={isDemoSession} />
          </div>
          <ThemeToggle compact />
          {user ? (
            <Link to="/overview" className="rounded-lg px-3.5 py-2 text-xs font-bold text-white" style={{ backgroundColor: 'var(--sp-blue)' }}>
              Dashboard
            </Link>
          ) : (
            <Link to="/login/factory" className="rounded-lg px-3 py-2 text-xs font-bold border" style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
              Sign In
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-10 lg:pt-14">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold border" style={{ backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)', borderColor: 'var(--sp-blue)' }}>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hingna MIDC · Ambad MIDC · MIHAN</span>
                </div>
                <DemoDataBadge label="Sample Seed Cluster" />
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06]">
                Stop Waiting Days for a{' '}
                <span style={{ color: 'var(--sp-urgent)' }}>₹400 Part.</span>
              </h1>

              <p className="text-base sm:text-lg leading-relaxed max-w-2xl" style={{ color: 'var(--sp-text-secondary)' }}>
                SparePulse connects nearby factories, dealers, and repair shops in real time to
                eliminate unplanned production downtime — with multi-angle visual part verification,
                explainable 100-pt ranking, and time-bound emergency handshakes.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/login/factory"
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm hover:opacity-95"
                  style={{ backgroundColor: 'var(--sp-blue)' }}
                >
                  <span>Find Spare Parts</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold border cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
                >
                  Register Your Business
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="sp-card-elevated rounded-2xl overflow-hidden">
                <div className="relative h-60 sm:h-68">
                  <img src={HERO_IMAGE} alt="Industrial spare parts organized in a factory store" className="w-full h-full object-cover" />
                  <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.9) 100%)' }} />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">
                      Fast. Local. Back Online.
                    </div>
                    <p className="text-sm font-bold leading-snug">
                      {MULTI_IMAGE_CATALOG_SEED.length} seeded multi-image industrial SKUs across Bearings, Motors, Sensors, Valves, Belts, Electrical &amp; Hydraulics.
                    </p>
                  </div>
                </div>
                <div className="p-4 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="text-lg font-extrabold font-mono">15/20m</div>
                    <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>Order / SOS SLA</div>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold font-mono" style={{ color: 'var(--sp-emerald-text)' }}>
                      {MULTI_IMAGE_CATALOG_SEED.length}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>Seed SKUs</div>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold font-mono" style={{ color: 'var(--sp-blue-text)' }}>3+</div>
                    <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>Angles / Part</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cluster Radar Summary Strip */}
          <div className="mt-8 sp-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4" style={{ color: 'var(--sp-emerald)' }} />
              <span className="text-xs font-extrabold uppercase tracking-wider">Cluster Radar</span>
              <DemoDataBadge label="Sample Seed Data" />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {clusterStats.map((cs) => (
                <div key={cs.zone} className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <strong className="font-bold">{cs.zone}:</strong>
                  <span className="font-mono">{cs.total} SKUs</span>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--sp-emerald-text)' }}>({cs.fresh} fresh)</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Pre-Login Photo Lookup Preview Widget */}
        <section id="photo-preview" className="py-12 border-y" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
                  <Camera className="w-5 h-5" style={{ color: 'var(--sp-blue)' }} />
                  Try Photo Lookup Before Signing In
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
                  Pick a sample part or upload a photo to preview multi-angle candidate cards, AI-suggested verification angles, and honest dimensional warnings.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-blue)' }}>
                <Camera className="w-3.5 h-3.5" />
                {previewBusy ? 'Analyzing...' : 'Upload Part Photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void runSamplePreview(f.name, activeCategory, f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_PREVIEW_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => void runSamplePreview(chip.hint, chip.category)}
                  className="rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: activeHint === chip.hint ? 'var(--sp-blue)' : 'var(--sp-surface-subtle)',
                    borderColor: activeHint === chip.hint ? 'var(--sp-blue)' : 'var(--sp-border-strong)',
                    color: activeHint === chip.hint ? '#fff' : 'var(--sp-text)',
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Non-Dismissible Verification Callout + AI Suggested Angles */}
            <div className="rounded-2xl border-2 p-4 grid lg:grid-cols-12 gap-4 items-center" style={{ borderColor: 'var(--sp-urgent)', backgroundColor: 'var(--sp-urgent-soft)' }}>
              <div className="lg:col-span-6 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--sp-urgent-text)' }}>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Non-Dismissible Engineering Verification ({draftPreview.source === 'gemini' ? 'Gemini Vision' : 'Demo Vision'})
                </div>
                <p className="text-xs font-semibold" style={{ color: 'var(--sp-urgent-text)' }}>
                  {draftPreview.verificationWarning}
                </p>
                <div className="text-[11px] font-mono pt-1" style={{ color: 'var(--sp-text)' }}>
                  Draft: <strong>{draftPreview.draft.partName}</strong> · {draftPreview.draft.dimensions} · HSN {draftPreview.draft.hsnCode}
                </div>
              </div>
              <div className="lg:col-span-6 grid sm:grid-cols-3 gap-2">
                {draftPreview.suggestedAngles.map((slot) => (
                  <div key={slot.angle} className="rounded-lg border p-2 text-[10px]" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
                    <div className="font-bold">{slot.label}</div>
                    <div style={{ color: 'var(--sp-text-muted)' }}>{slot.reason}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Multi-Angle Preview Candidate Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {previewCandidates.map((item) => (
                <article key={item.id} className="sp-card rounded-2xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <ImageGallery
                      images={getPartImages(item, CATEGORY_IMAGES)}
                      alt={item.partName}
                      heightClass="h-36"
                      compact
                      showThumbnails
                    />
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold leading-snug">{item.partName}</h3>
                          <p className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                            {item.partNumber} · {item.zone}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-extrabold shrink-0">{formatInr(item.unitPrice)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {item.dimensions && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--sp-border-strong)' }}>
                            {item.dimensions}
                          </span>
                        )}
                        <FreshnessBadge state={item.freshness} />
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 border-t flex items-center justify-between" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>
                      MOQ {item.moq || 1} · {item.quantity} in stock
                    </span>
                    <Link to="/login/factory" className="text-[11px] font-bold inline-flex items-center gap-1" style={{ color: 'var(--sp-blue-text)' }}>
                      Login to Compare / SOS <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Factory vs Supplier Workflow Toggle */}
        <section id="how-it-works" className="py-12 max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">How SparePulse Works</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
                Switch between buyer and seller workflows — strict role separation keeps both sides protected.
              </p>
            </div>
            <div className="inline-flex rounded-xl border p-1" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
              <button
                type="button"
                onClick={() => setWorkflowRole('factory')}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: workflowRole === 'factory' ? 'var(--sp-blue)' : 'transparent', color: workflowRole === 'factory' ? '#fff' : 'var(--sp-text-muted)' }}
              >
                <Factory className="w-3.5 h-3.5" /> Factory (Buyer)
              </button>
              <button
                type="button"
                onClick={() => setWorkflowRole('supplier')}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: workflowRole === 'supplier' ? 'var(--sp-emerald)' : 'transparent', color: workflowRole === 'supplier' ? '#fff' : 'var(--sp-text-muted)' }}
              >
                <Building2 className="w-3.5 h-3.5" /> Supplier (Seller)
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {(workflowRole === 'factory'
              ? [
                  { step: '01', title: 'Search, Voice, or Photo Lookup', body: 'Find parts by SKU, dimensions, EN/HI/MR voice note, or multi-angle photo lookup across Hingna MIDC, Ambad MIDC & MIHAN.' },
                  { step: '02', title: 'Compare Specs & Guardrails', body: 'Side-by-side comparison drawer with honest Exact / Similar / Variant warnings so no wrong bearing or coil ever shuts a line twice.' },
                  { step: '03', title: 'Atomic 15/20-Min Handshake', body: 'Send a live order or Borrow & Replace request with delivery gate snapshot, real countdown timer, and instant fallback escalation.' },
                ]
              : [
                  { step: '01', title: 'Upload CSV, XLSX, or Register Photo', body: 'Strict Review & Approval Gate validates negative quantities, duplicates, and missing fields — with AI-suggested photo angles.' },
                  { step: '02', title: 'Confirm Freshness Separately', body: 'last_confirmed_at never fakes freshness on description edits; one-click Confirm keeps your digital storefront ranked at the top.' },
                  { step: '03', title: 'Accept Alerts via runTransaction', body: 'Answer incoming Line-Down alerts with full factory gate address, Open-on-Map link, and atomic stock reservation.' },
                ]
            ).map((s) => (
              <div key={s.step} className="sp-card rounded-2xl p-6 space-y-2.5">
                <span
                  className="font-mono text-xs font-bold px-2 py-0.5 rounded"
                  style={{
                    backgroundColor: workflowRole === 'factory' ? 'var(--sp-blue-soft)' : 'var(--sp-emerald-soft)',
                    color: workflowRole === 'factory' ? 'var(--sp-blue-text)' : 'var(--sp-emerald-text)',
                  }}
                >
                  STEP {s.step}
                </span>
                <h3 className="text-base font-bold">{s.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust & Safety Bar */}
        <section id="trust" className="pb-14 max-w-7xl mx-auto px-4 sm:px-8">
          <div className="sp-card rounded-2xl p-6 grid sm:grid-cols-3 gap-6">
            {[
              { icon: Clock, title: 'Stock Freshness Integrity', body: 'last_confirmed_at stays strictly separate from updated_at; newly imported batches default to confirmation_needed.' },
              { icon: ShieldCheck, title: 'Atomic Reservations', body: 'Firestore runTransaction blocks overselling, double-confirmation, negative quantities, and expired accepts.' },
              { icon: Repeat2, title: 'Engineering Verification', body: 'Visual matches & dimensional variants always carry explicit verification guardrails before installation.' },
            ].map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)' }}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-sm font-bold">{p.title}</h4>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--sp-text-muted)' }}>{p.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t py-6 px-4 sm:px-8" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
          <div className="font-semibold inline-flex items-center gap-2" style={{ color: 'var(--sp-text)' }}>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            SparePulse · Hingna MIDC · Ambad MIDC · MIHAN (Demo Seed Cluster)
          </div>
          <div className="flex items-center gap-5">
            <a href="#photo-preview" className="hover:underline">Photo Lookup</a>
            <a href="#how-it-works" className="hover:underline">Workflow</a>
            <a href="#trust" className="hover:underline">Trust &amp; Safety</a>
          </div>
        </div>
      </footer>

      {roleModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="sp-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Choose Your Business Role</h3>
              <button type="button" onClick={() => setRoleModalOpen(false)} className="p-1 cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <Link to="/register/factory" className="flex items-center gap-3 rounded-xl border p-4 hover:border-blue-500" style={{ borderColor: 'var(--sp-border-strong)' }}>
                <Factory className="w-6 h-6 shrink-0" style={{ color: 'var(--sp-blue)' }} />
                <div>
                  <div className="text-sm font-bold">Factory / Manufacturing Unit</div>
                  <div className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>Source parts &amp; raise emergency SOS requests</div>
                </div>
              </Link>
              <Link to="/register/supplier" className="flex items-center gap-3 rounded-xl border p-4 hover:border-emerald-500" style={{ borderColor: 'var(--sp-border-strong)' }}>
                <Building2 className="w-6 h-6 shrink-0" style={{ color: 'var(--sp-emerald)' }} />
                <div>
                  <div className="text-sm font-bold">Supplier, Dealer or Repair Shop</div>
                  <div className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>List inventory &amp; answer live factory alerts</div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
