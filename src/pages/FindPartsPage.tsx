import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Columns3,
  Heart,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Mic,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { CATEGORY_IMAGES, MIDC_ZONE_PRESETS, PART_CATEGORIES } from '../data/seedData';
import { getPartImages } from '../lib/partImages';
import { rankInventory } from '../lib/ranking';
import { formatInr, formatRelativeTime } from '../lib/format';
import {
  analyzeProductImageDraft,
  lookupBrokenPartPhoto,
  parseVoiceRequest,
  SAMPLE_VOICE_PROMPTS,
  type SuggestedAngleSlot,
} from '../services/aiService';
import { ClusterMap } from '../components/map/ClusterMap';
import { ImageGallery } from '../components/catalog/ImageGallery';
import { PhotoLookupModal, type PhotoLookupBundle } from '../components/catalog/PhotoLookupModal';
import { ProductDetailModal } from '../components/catalog/ProductDetailModal';
import { ConditionBadge, FreshnessBadge, MatchLabelBadge } from '../components/ui/Badges';
import type { FreshnessState, MatchLabel, PartCategory, PartCondition, RankedMatch } from '../types';

type SortOption = 'best_match' | 'lowest_price' | 'nearest' | 'highest_qty' | 'recently_updated';

export function FindPartsPage() {
  const { inventory, organisations, organisation, wishlists, toggleWishlist, pushToast } = useSparePulse();
  const navigate = useNavigate();

  const originLat = organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat;
  const originLng = organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng;
  const originLabel = organisation?.address ?? MIDC_ZONE_PRESETS[0].label;

  const [query, setQuery] = useState('SKF 6205 bearing');
  const [partNumber, setPartNumber] = useState('SKF-6205-2RS1');
  const [category, setCategory] = useState<PartCategory | 'Any'>('Any');
  const [brand, setBrand] = useState('All');
  const [dimensionFilter, setDimensionFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState<PartCondition | 'All'>('All');
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [availabilityOnly, setAvailabilityOnly] = useState(false);
  const [freshnessFilter, setFreshnessFilter] = useState<FreshnessState | 'All'>('All');
  const [matchTypeFilter, setMatchTypeFilter] = useState<MatchLabel | 'All'>('All');
  const [maxPrice, setMaxPrice] = useState<number>(0);

  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('best_match');
  const [showMap, setShowMap] = useState(true);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [detailMatch, setDetailMatch] = useState<RankedMatch | null>(null);
  const [photoLookupBundle, setPhotoLookupBundle] = useState<PhotoLookupBundle | null>(null);
  const [assistantText, setAssistantText] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareDrawerOpen, setCompareDrawerOpen] = useState(false);

  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const brands = useMemo(() => ['All', ...Array.from(new Set(inventory.map((i) => i.brand))).sort()], [inventory]);
  const dimensions = useMemo(
    () =>
      ['All', ...Array.from(new Set(inventory.map((i) => i.dimensions).filter(Boolean) as string[])).sort()],
    [inventory]
  );

  const ranked = useMemo(() => {
    const base = rankInventory(inventory, {
      query,
      partNumber,
      category,
      brand,
      quantity: 2,
      requiredSpecs: partNumber.toUpperCase().includes('6205')
        ? { Bore: '25 mm', OD: '52 mm', Width: '15 mm', Seal: '2RS1 Rubber Contact' }
        : {},
      factoryLat: originLat,
      factoryLng: originLng,
      maxRadiusKm: radiusKm,
      freshnessFilter,
      matchTypeFilter,
      availabilityOnly,
      maxPrice,
    });
    const filtered = base.filter((m) => {
      if (dimensionFilter !== 'All' && m.item.dimensions !== dimensionFilter) return false;
      if (conditionFilter !== 'All' && m.item.condition !== conditionFilter) return false;
      return true;
    });
    if (sortBy === 'lowest_price') filtered.sort((a, b) => a.item.unitPrice - b.item.unitPrice);
    else if (sortBy === 'nearest') filtered.sort((a, b) => a.distanceKm - b.distanceKm);
    else if (sortBy === 'highest_qty') {
      filtered.sort(
        (a, b) => (b.item.quantity - b.item.reservedQty) - (a.item.quantity - a.item.reservedQty)
      );
    } else if (sortBy === 'recently_updated') {
      filtered.sort((a, b) => Date.parse(b.item.updated_at) - Date.parse(a.item.updated_at));
    }
    return filtered;
  }, [
    inventory,
    query,
    partNumber,
    category,
    brand,
    dimensionFilter,
    conditionFilter,
    sortBy,
    originLat,
    originLng,
    radiusKm,
    freshnessFilter,
    matchTypeFilter,
    availabilityOnly,
    maxPrice,
  ]);

  const compareItems = useMemo(
    () => compareIds.map((id) => ranked.find((r) => r.item.id === id)).filter(Boolean) as RankedMatch[],
    [compareIds, ranked]
  );

  // "Frequently Replaced Together" — complementary parts stocked by the top match's supplier
  const complementaryParts = useMemo(() => {
    const topMatch = ranked[0];
    if (!topMatch) return [];
    return inventory
      .filter((i) => i.orgId === topMatch.item.orgId && i.id !== topMatch.item.id && i.category !== topMatch.item.category)
      .slice(0, 3);
  }, [ranked, inventory]);

  // "Close Dimensional Alternatives" flagged "Needs Engineering Verification"
  const dimensionalAlternatives = useMemo(
    () =>
      ranked.filter(
        (m) => m.matchLabel === 'Variant — Needs Engineering Verification' || m.matchLabel === 'Similar Match'
      ).slice(0, 3),
    [ranked]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        pushToast('You can compare up to 3 parts side-by-side.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleVoicePrompt = async (text: string, lang: 'en' | 'hi' | 'mr') => {
    setVoiceBusy(true);
    try {
      const parsed = await parseVoiceRequest(text, lang);
      setQuery(parsed.partName);
      setPartNumber(parsed.partNumber);
      setCategory(parsed.category);
      setAiNote(`Voice parsed (${lang.toUpperCase()} · ${parsed.source === 'gemini' ? 'Gemini AI' : 'Demo Parser'}): "${text}"`);
      setVoiceModalOpen(false);
      pushToast(`Applied voice search: ${parsed.partName}`, 'success');
    } finally {
      setVoiceBusy(false);
    }
  };

  const openPhotoLookupResults = (opts: {
    label: string;
    partName: string;
    partNumber: string;
    category: PartCategory | 'Any';
    banner: string;
    source: 'gemini' | 'demo_parser';
    previewUrl?: string;
    suggestedAngles?: SuggestedAngleSlot[];
  }) => {
    setQuery(opts.partName);
    setPartNumber(opts.partNumber);
    setCategory(opts.category);
    // Pull real matching candidates from live inventory (zero fabricated rows)
    const candidates = rankInventory(inventory, {
      query: opts.partName,
      partNumber: opts.partNumber,
      category: opts.category,
      quantity: 2,
      requiredSpecs: opts.partNumber.includes('6205')
        ? { Bore: '25 mm', OD: '52 mm', Width: '15 mm', Seal: '2RS1 Rubber Contact' }
        : {},
      factoryLat: originLat,
      factoryLng: originLng,
      maxRadiusKm: 40,
    }).slice(0, 4);

    setAiNote(`Photo lookup (${opts.source === 'gemini' ? 'Gemini Vision' : 'Demo Vision'}): ${opts.banner}`);
    setPhotoLookupBundle({
      queryLabel: opts.label,
      previewUrl: opts.previewUrl,
      confidenceBanner: opts.banner,
      source: opts.source,
      suggestedAngles: opts.suggestedAngles,
      candidates,
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const previewUrl = URL.createObjectURL(file);
      const [res, draft] = await Promise.all([
        lookupBrokenPartPhoto(file),
        analyzeProductImageDraft(file.name, file),
      ]);
      const isBearing = res.category === 'Bearings' || res.partNumber.includes('6205');
      openPhotoLookupResults({
        label: file.name,
        partName: isBearing ? '6205 Ball Bearing' : res.partName,
        partNumber: isBearing ? '6205' : res.partNumber,
        category: res.category,
        banner: isBearing
          ? 'Demo vision match (25x52x15mm series) — always verify etched marking & seal type before install.'
          : res.confidenceNote,
        source: res.source,
        previewUrl,
        suggestedAngles: draft.suggestedAngles,
      });
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handleSampleBearingLookup = async () => {
    const draft = await analyzeProductImageDraft('SKF 6205 bearing');
    openPhotoLookupResults({
      label: 'Sample 6205-series bearing photo',
      partName: '6205 Ball Bearing',
      partNumber: '6205',
      category: 'Bearings',
      banner: draft.verificationWarning,
      source: 'demo_parser',
      previewUrl: CATEGORY_IMAGES.Bearings,
      suggestedAngles: draft.suggestedAngles,
    });
  };

  const clearAll = () => {
    setQuery('');
    setPartNumber('');
    setCategory('Any');
    setBrand('All');
    setDimensionFilter('All');
    setConditionFilter('All');
    setRadiusKm(25);
    setAvailabilityOnly(false);
    setFreshnessFilter('All');
    setMatchTypeFilter('All');
    setMaxPrice(0);
    setAiNote(null);
  };

  const getAvgResponse = (orgId: string) =>
    organisations.find((o) => o.id === orgId)?.avgResponseMin ?? 12;

  const modeLabel = (mode?: string) =>
    mode === 'borrow_replace' ? 'Borrow & Replace' : mode === 'both' ? 'Buy / Borrow' : 'Buy Now';

  return (
    <div className={`space-y-5 ${compareIds.length > 0 ? 'pb-24' : ''}`}>
      {/* Header + Search */}
      <section className="sp-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">Smart Parts Catalog</h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
              100-pt explainable ranking: Technical (45) · Availability (20) · Distance (20) · Freshness (10) · Reliability (5)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setVoiceModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-blue)', backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}
            >
              <Mic className="w-3.5 h-3.5" /> Voice (EN/HI/MR)
            </button>
            <label
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}
            >
              <Camera className="w-3.5 h-3.5" />
              {photoBusy ? 'Scanning...' : 'Photo Lookup'}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
            </label>
            <button
              type="button"
              onClick={handleSampleBearingLookup}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-amber)', backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}
              title="Preview multi-candidate 25x52x15mm photo lookup"
            >
              <Sparkles className="w-3.5 h-3.5" /> Sample 6205 Photo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--sp-text-muted)' }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Part name, model, or dimensions..."
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            />
          </div>
          <div className="md:col-span-4">
            <input
              type="text"
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              placeholder="Part Code (e.g. SKF-6205-2RS1)"
              className="w-full rounded-xl border px-3 py-2 text-sm font-mono"
              style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            />
          </div>
          <div className="md:col-span-3 flex items-center gap-1.5 justify-end">
            <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
              <button type="button" onClick={() => setLayoutMode('grid')} className="p-1.5 rounded cursor-pointer" style={{ backgroundColor: layoutMode === 'grid' ? 'var(--sp-surface)' : 'transparent' }} aria-label="Grid view">
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setLayoutMode('list')} className="p-1.5 rounded cursor-pointer" style={{ backgroundColor: layoutMode === 'list' ? 'var(--sp-surface)' : 'transparent' }} aria-label="List view">
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowMap(!showMap)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer"
              style={{
                borderColor: showMap ? 'var(--sp-blue)' : 'var(--sp-border)',
                backgroundColor: showMap ? 'var(--sp-blue-soft)' : 'var(--sp-surface)',
                color: showMap ? 'var(--sp-blue-text)' : 'var(--sp-text-secondary)',
              }}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
            <button type="button" onClick={clearAll} className="text-xs font-semibold underline cursor-pointer" style={{ color: 'var(--sp-text-muted)' }}>
              Reset
            </button>
          </div>
        </div>

        {aiNote && (
          <div className="rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}>
            <span>{aiNote}</span>
            <button type="button" onClick={() => setAiNote(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Faceted Spec Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={category} onChange={(e) => setCategory(e.target.value as PartCategory | 'Any')} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="Any">All Categories</option>
            {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={brand} onChange={(e) => setBrand(e.target.value)} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            {brands.map((b) => <option key={b} value={b}>{b === 'All' ? 'All Brands' : b}</option>)}
          </select>
          <select value={dimensionFilter} onChange={(e) => setDimensionFilter(e.target.value)} className="rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            {dimensions.map((d) => <option key={d} value={d}>{d === 'All' ? 'All Sizes/Dims' : d}</option>)}
          </select>
          <select value={conditionFilter} onChange={(e) => setConditionFilter(e.target.value as PartCondition | 'All')} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Conditions</option>
            <option value="New">New</option>
            <option value="Unused Surplus">Unused Surplus</option>
            <option value="Refurbished">Refurbished</option>
          </select>
          <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--sp-border)' }}>
            {[5, 10, 25].map((km) => (
              <button key={km} type="button" onClick={() => setRadiusKm(km)} className="px-2.5 py-1.5 font-mono font-bold cursor-pointer" style={{ backgroundColor: radiusKm === km ? 'var(--sp-blue)' : 'var(--sp-surface)', color: radiusKm === km ? '#fff' : 'var(--sp-text-secondary)' }}>
                {km}km
              </button>
            ))}
          </div>
          <select value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value={0}>Any Price</option>
            <option value={500}>Under ₹500</option>
            <option value={1500}>Under ₹1,500</option>
            <option value={4000}>Under ₹4,000</option>
          </select>
          <select value={freshnessFilter} onChange={(e) => setFreshnessFilter(e.target.value as FreshnessState | 'All')} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Freshness</option>
            <option value="Recently Confirmed">Recently Confirmed</option>
            <option value="Confirmation Needed">Confirmation Needed</option>
            <option value="Reserved">Reserved</option>
            <option value="Unavailable">Unavailable</option>
          </select>
          <select value={matchTypeFilter} onChange={(e) => setMatchTypeFilter(e.target.value as MatchLabel | 'All')} className="rounded-lg border px-2.5 py-1.5 font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Match Types</option>
            <option value="Exact Match">Exact Match</option>
            <option value="Similar Match">Similar Match</option>
            <option value="Variant — Needs Engineering Verification">Needs Verification</option>
          </select>
          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
            <input type="checkbox" checked={availabilityOnly} onChange={(e) => setAvailabilityOnly(e.target.checked)} className="accent-emerald-600" />
            In Stock
          </label>
          <select aria-label="Sort results" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)} className="rounded-lg border px-2.5 py-1.5 font-bold ml-auto" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-blue)', color: 'var(--sp-blue-text)' }}>
            <option value="best_match">Sort: Best Match</option>
            <option value="lowest_price">Sort: Lowest Price</option>
            <option value="nearest">Sort: Nearest Supplier</option>
            <option value="highest_qty">Sort: Highest Availability</option>
            <option value="recently_updated">Sort: Recently Updated</option>
          </select>
        </div>

        {/* SparePulse Procurement Assistant (natural-language parser over real stock) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!assistantText.trim()) return;
            void handleVoicePrompt(assistantText.trim(), 'en');
            setAssistantText('');
          }}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--sp-border)' }}
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0" style={{ color: 'var(--sp-blue-text)' }}>
            <Sparkles className="w-3.5 h-3.5" /> Procurement Assistant:
          </span>
          <input
            value={assistantText}
            onChange={(e) => setAssistantText(e.target.value)}
            placeholder='Try: "urgent 4 SKF 6205 bearings Hingna Gate 2"'
            className="flex-1 min-w-[200px] rounded-lg border px-3 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
          />
          <button
            type="submit"
            disabled={voiceBusy}
            className="rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--sp-blue)' }}
          >
            Parse &amp; Match
          </button>
        </form>
      </section>

      {/* Catalog + Map Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className={showMap ? 'xl:col-span-7 space-y-5' : 'xl:col-span-12 space-y-5'}>
          {ranked.length === 0 ? (
            <div className="sp-card rounded-2xl p-10 text-center space-y-3">
              <Search className="w-8 h-8 mx-auto" style={{ color: 'var(--sp-text-muted)' }} />
              <h3 className="text-sm font-bold">No matching spares inside {radiusKm} km</h3>
              <div className="flex flex-wrap justify-center gap-2">
                {radiusKm < 25 && (
                  <button type="button" onClick={() => setRadiusKm(25)} className="rounded-lg px-3.5 py-2 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-blue)' }}>
                    Expand Radius to 25 km
                  </button>
                )}
                <button type="button" onClick={clearAll} className="rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer" style={{ borderColor: 'var(--sp-border-strong)' }}>
                  Show All Parts
                </button>
              </div>
            </div>
          ) : (
            <div className={layoutMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
              {ranked.map((m) => {
                const isSel = selectedItemId === m.item.id;
                const isCmp = compareIds.includes(m.item.id);
                const isExp = expandedId === m.item.id;
                const avail = Math.max(0, m.item.quantity - m.item.reservedQty);
                const isConfirmed = m.freshness === 'Recently Confirmed';

                return (
                  <article
                    key={m.item.id}
                    onClick={() => setSelectedItemId(m.item.id)}
                    className="sp-card rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between"
                    style={{
                      borderColor: isSel ? 'var(--sp-blue)' : 'var(--sp-border)',
                      boxShadow: isSel ? '0 0 0 2px var(--sp-blue-soft)' : undefined,
                    }}
                  >
                    <div>
                      <div className={layoutMode === 'grid' ? 'relative' : 'hidden'}>
                        <ImageGallery
                          images={getPartImages(m.item, CATEGORY_IMAGES)}
                          alt={m.item.partName}
                          heightClass="h-36"
                          compact
                          showThumbnails
                        />
                        <div className="absolute top-2 left-2 flex flex-wrap gap-1 z-10 pointer-events-none">
                          <MatchLabelBadge label={m.matchLabel} />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompare(m.item.id);
                          }}
                          className="absolute top-2 right-2 rounded-lg px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow z-10"
                          style={{
                            backgroundColor: isCmp ? 'var(--sp-blue)' : 'rgba(15,23,42,0.82)',
                            color: '#fff',
                          }}
                        >
                          {isCmp ? <Check className="w-3 h-3" /> : <Columns3 className="w-3 h-3" />}
                          {isCmp ? 'Selected' : 'Compare'}
                        </button>
                        <div className="absolute top-[110px] left-2 font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900/85 text-white pointer-events-none">
                          Score {m.score.totalScore}/100
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5">
                        {layoutMode === 'list' && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <MatchLabelBadge label={m.matchLabel} />
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-extrabold">{m.score.totalScore}/100</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCompare(m.item.id);
                                }}
                                className="rounded px-2 py-0.5 text-[10px] font-bold border cursor-pointer"
                                style={{
                                  backgroundColor: isCmp ? 'var(--sp-blue)' : 'var(--sp-surface-subtle)',
                                  color: isCmp ? '#fff' : 'var(--sp-text)',
                                  borderColor: isCmp ? 'var(--sp-blue)' : 'var(--sp-border)',
                                }}
                              >
                                {isCmp ? 'Compared' : '+ Compare'}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="text-sm font-extrabold leading-snug">{m.item.partName}</h2>
                            <div className="font-mono text-[11px] font-semibold mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
                              {m.item.partNumber || 'No P/N'}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-sm font-extrabold">{formatInr(m.item.unitPrice)}</div>
                            <div className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>{avail} avail</div>
                          </div>
                        </div>

                        {/* Chips: Size/Dimensions, Condition, Exchange Mode, Freshness */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.item.dimensions && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)' }}>
                              {m.item.dimensions}
                            </span>
                          )}
                          <ConditionBadge condition={m.item.condition} />
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}>
                            {modeLabel(m.item.listingMode)}
                          </span>
                          <FreshnessBadge state={m.freshness} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--sp-text-secondary)' }}>
                          <span className="inline-flex items-center gap-1 font-semibold truncate">
                            {m.item.supplierName}
                            {m.item.verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                          </span>
                          <span className="font-mono inline-flex items-center gap-1 shrink-0">
                            <MapPin className="w-3 h-3" />
                            {m.distanceKm.toFixed(1)} km · ~{m.etaMin}m
                          </span>
                        </div>

                        <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                          Confirmed: {formatRelativeTime(m.item.last_confirmed_at)}
                        </div>

                        {m.score.warnings.length > 0 && (
                          <div className="rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 text-[10px] leading-snug" style={{ backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}>
                            <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                            <span>{m.score.warnings[0]}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="px-4 py-2.5 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailMatch(m)}
                          className="text-[11px] font-bold underline cursor-pointer"
                          style={{ color: 'var(--sp-text)' }}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleWishlist(m.item.id)}
                          className="p-1 rounded cursor-pointer"
                          aria-label="Save to wishlist"
                        >
                          <Heart className={`w-3.5 h-3.5 ${wishlists.some((w) => w.inventoryItemId === m.item.id) ? 'fill-red-500 text-red-500' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExp ? null : m.item.id)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer"
                          style={{ color: 'var(--sp-blue-text)' }}
                        >
                          Score {isExp ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigate('/request/urgent', {
                            state: {
                              partName: m.item.partName,
                              partNumber: m.item.partNumber,
                              category: m.item.category,
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer hover:opacity-95"
                        style={{ backgroundColor: isConfirmed ? 'var(--sp-emerald)' : 'var(--sp-orange)' }}
                      >
                        <Send className="w-3 h-3" />
                        {isConfirmed ? 'Quick Reserve' : 'Request Instant Confirm'}
                      </button>
                    </div>

                    {isExp && (
                      <div className="px-4 py-2.5 border-t text-[10px] font-mono grid grid-cols-5 text-center gap-1" style={{ borderColor: 'var(--sp-border)' }} onClick={(e) => e.stopPropagation()}>
                        <div>Tech<br /><strong>{m.score.technicalScore}/45</strong></div>
                        <div>Avail<br /><strong>{m.score.availabilityScore}/20</strong></div>
                        <div>Dist<br /><strong>{m.score.distanceScore}/20</strong></div>
                        <div>Fresh<br /><strong>{m.score.freshnessScore}/10</strong></div>
                        <div>Trust<br /><strong>{m.score.reliabilityScore}/5</strong></div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Frequently Replaced Together */}
          {complementaryParts.length > 0 && (
            <section className="sp-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Wrench className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
                <span>Frequently Replaced Together — Same Supplier ({ranked[0]?.item.supplierName})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {complementaryParts.map((cp) => (
                  <div key={cp.id} className="rounded-xl border p-3 flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                    <div className="min-w-0">
                      <div className="font-bold truncate">{cp.partName}</div>
                      <div className="font-mono text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                        {cp.dimensions || cp.partNumber} · {formatInr(cp.unitPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/request/urgent', { state: { partName: cp.partName, partNumber: cp.partNumber, category: cp.category } })}
                      className="text-[10px] font-bold px-2 py-1 rounded text-white shrink-0 cursor-pointer"
                      style={{ backgroundColor: 'var(--sp-blue)' }}
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Close Dimensional Alternatives Shelf */}
          {dimensionalAlternatives.length > 0 && (
            <section className="sp-card rounded-2xl p-4 space-y-3 border" style={{ borderColor: 'var(--sp-amber)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--sp-amber-text)' }}>
                  <Sparkles className="w-4 h-4" />
                  <span>Close Dimensional Alternatives — Needs Engineering Verification</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {dimensionalAlternatives.map((alt) => (
                  <div key={alt.item.id} className="rounded-xl border p-3 space-y-2 text-xs" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                    <div className="font-bold leading-snug">{alt.item.partName}</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                      {alt.item.dimensions || alt.item.partNumber} · {alt.distanceKm.toFixed(1)} km · {formatInr(alt.item.unitPrice)}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/request/urgent', {
                          state: {
                            partName: `VERIFY FIT: ${alt.item.partName}`,
                            partNumber: alt.item.partNumber,
                            category: alt.item.category,
                          },
                        })
                      }
                      className="w-full rounded-lg border px-2 py-1.5 text-[10px] font-bold cursor-pointer"
                      style={{ borderColor: 'var(--sp-amber)', backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}
                    >
                      Ask Supplier to Verify Fit
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Synchronized Real Leaflet Map */}
        {showMap && (
          <div className="xl:col-span-5 xl:sticky xl:top-20">
            <ClusterMap
              centerLat={originLat}
              centerLng={originLng}
              centerLabel={originLabel}
              radiusKm={radiusKm}
              matches={ranked}
              selectedItemId={selectedItemId}
              onSelectMatch={(id) => setSelectedItemId(id)}
            />
          </div>
        )}
      </div>

      {/* Sticky "Compare Parts" Bottom Drawer */}
      {compareItems.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-40 border-t shadow-2xl px-4 py-3 lg:pl-72"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-blue)' }}
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--sp-blue-text)' }}>
                <Columns3 className="w-4 h-4" /> Compare ({compareItems.length}/3):
              </span>
              {compareItems.map((ci) => (
                <span key={ci.item.id} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border" style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                  {ci.item.partNumber || ci.item.partName.slice(0, 14)}
                  <button type="button" onClick={() => toggleCompare(ci.item.id)} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCompareIds([])} className="text-xs font-semibold underline cursor-pointer" style={{ color: 'var(--sp-text-muted)' }}>Clear</button>
              <button type="button" onClick={() => setCompareDrawerOpen(true)} className="rounded-lg px-4 py-1.5 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-blue)' }}>
                Compare Side-by-Side
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Compare Modal */}
      {compareDrawerOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="sp-card-elevated rounded-2xl max-w-4xl w-full p-6 space-y-4 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Compare Selected Parts Side-by-Side</h3>
              <button type="button" onClick={() => setCompareDrawerOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--sp-border)' }}>
                  <th className="py-2 pr-4 font-bold" style={{ color: 'var(--sp-text-muted)' }}>Attribute</th>
                  {compareItems.map((ci) => (
                    <th key={ci.item.id} className="py-2 px-3 font-extrabold">{ci.item.partName}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold">Gallery</td>
                  {compareItems.map((ci) => (
                    <td key={ci.item.id} className="py-2.5 px-3 min-w-[180px]">
                      <ImageGallery
                        images={getPartImages(ci.item, CATEGORY_IMAGES)}
                        alt={ci.item.partName}
                        heightClass="h-24"
                        compact
                        showThumbnails
                      />
                    </td>
                  ))}
                </tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Match Label</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3"><MatchLabelBadge label={ci.matchLabel} /></td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Dimensions</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono">{ci.item.dimensions || '—'}</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">HSN / SKU</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono">{ci.item.hsnCode || '—'}</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">MOQ</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono">{ci.item.moq ?? 1} unit{(ci.item.moq ?? 1) === 1 ? '' : 's'}</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Warranty</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3">{ci.item.warranty || '—'}</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Unit Price</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono font-bold">{formatInr(ci.item.unitPrice)}</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Distance</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono">{ci.distanceKm.toFixed(1)} km (~{ci.etaMin}m)</td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Freshness</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3"><FreshnessBadge state={ci.freshness} /></td>)}</tr>
                <tr><td className="py-2.5 pr-4 font-semibold">Avg Reply Time</td>{compareItems.map((ci) => <td key={ci.item.id} className="py-2.5 px-3 font-mono">{getAvgResponse(ci.item.orgId)} min</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Multi-Candidate Photo Lookup Matches Modal */}
      {photoLookupBundle && (
        <PhotoLookupModal
          bundle={photoLookupBundle}
          onClose={() => setPhotoLookupBundle(null)}
          onCompare={(id) => {
            toggleCompare(id);
            pushToast('Added candidate to Compare drawer.', 'success');
          }}
        />
      )}

      {/* Product Detail Modal */}
      {detailMatch && (
        <ProductDetailModal match={detailMatch} onClose={() => setDetailMatch(null)} />
      )}

      {/* Voice Search Modal */}
      {voiceModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="sp-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold flex items-center gap-2"><Mic className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} /> Voice Search (EN / हिंदी / मराठी)</h3>
              <button type="button" onClick={() => setVoiceModalOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2.5">
              {SAMPLE_VOICE_PROMPTS.map((vp) => (
                <button
                  key={vp.lang}
                  type="button"
                  disabled={voiceBusy}
                  onClick={() => handleVoicePrompt(vp.text, vp.lang)}
                  className="w-full text-left rounded-xl border p-3 cursor-pointer hover:border-blue-500"
                  style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}
                >
                  <div className="text-[11px] font-bold mb-1" style={{ color: 'var(--sp-blue-text)' }}>{vp.label}</div>
                  <div className="text-xs">{vp.text}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
