import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  Edit3,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { PART_CATEGORIES } from '../data/seedData';
import { formatInr, formatRelativeTime, formatShortDateTime } from '../lib/format';
import { ConditionBadge, FreshnessBadge } from '../components/ui/Badges';
import { MultiImageUploader } from '../components/catalog/MultiImageUploader';
import type { ProductImageDraftResult } from '../services/aiService';
import type { FreshnessState, InventoryItem, ListingMode, PartCategory, PartCondition, PartImage, StockStatus } from '../types';

type SortKey = 'partName' | 'quantity' | 'unitPrice' | 'last_confirmed_at';

export function MyInventoryPage() {
  const {
    user,
    inventory,
    addInventoryItem,
    updateInventoryItem,
    archiveInventoryItem,
    confirmInventoryStock,
    adjustInventoryQty,
    toggleInventoryPaused,
    pushToast,
  } = useSparePulse();

  const mine = useMemo(
    () => inventory.filter((i) => i.orgId === user?.orgId),
    [inventory, user?.orgId]
  );

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<PartCategory | 'All'>('All');
  const [freshFilter, setFreshFilter] = useState<FreshnessState | 'All'>('All');
  const [sortKey, setSortKey] = useState<SortKey>('last_confirmed_at');
  const [sortAsc, setSortAsc] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [category, setCategory] = useState<PartCategory>('Bearings');
  const [brand, setBrand] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [reservedQty, setReservedQty] = useState(0);
  const [unitPrice, setUnitPrice] = useState(400);
  const [condition, setCondition] = useState<PartCondition>('New');
  const [listingMode, setListingMode] = useState<ListingMode>('both');
  const [dimensions, setDimensions] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [moq, setMoq] = useState(1);
  const [tagsText, setTagsText] = useState('');
  const [images, setImages] = useState<PartImage[]>([]);
  const [status, setStatus] = useState<StockStatus>('available');
  const [description, setDescription] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortAsc(!sortAsc);
    else {
      setSortKey(k);
      setSortAsc(k === 'partName');
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mine.filter((i) => {
      if (catFilter !== 'All' && i.category !== catFilter) return false;
      if (freshFilter !== 'All' && i.freshness !== freshFilter) return false;
      if (q && !`${i.partName} ${i.partNumber} ${i.brand}`.toLowerCase().includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'partName') cmp = a.partName.localeCompare(b.partName);
      else if (sortKey === 'quantity') cmp = a.quantity - b.quantity;
      else if (sortKey === 'unitPrice') cmp = a.unitPrice - b.unitPrice;
      else {
        const at = a.last_confirmed_at ? Date.parse(a.last_confirmed_at) : 0;
        const bt = b.last_confirmed_at ? Date.parse(b.last_confirmed_at) : 0;
        cmp = at - bt;
      }
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [mine, search, catFilter, freshFilter, sortKey, sortAsc]);

  const openAdd = () => {
    setEditing(null);
    setPartName('');
    setPartNumber('');
    setCategory('Bearings');
    setBrand('');
    setQuantity(10);
    setReservedQty(0);
    setUnitPrice(400);
    setCondition('New');
    setListingMode('both');
    setDimensions('');
    setHsnCode('');
    setMoq(1);
    setTagsText('');
    setImages([]);
    setStatus('available');
    setDescription('');
    setFormErr(null);
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setPartName(item.partName);
    setPartNumber(item.partNumber);
    setCategory(item.category);
    setBrand(item.brand);
    setQuantity(item.quantity);
    setReservedQty(item.reservedQty);
    setUnitPrice(item.unitPrice);
    setCondition(item.condition);
    setListingMode(item.listingMode || 'both');
    setDimensions(item.dimensions || '');
    setHsnCode(item.hsnCode || '');
    setMoq(item.moq ?? 1);
    setTagsText((item.tags || []).join(', '));
    setImages(item.images || []);
    setStatus(item.status);
    setDescription(item.description);
    setFormErr(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    try {
      const parsedTags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);
      const payload = {
        partName,
        partNumber,
        category,
        brand,
        quantity,
        reservedQty,
        unitPrice,
        condition,
        listingMode,
        dimensions,
        ...(hsnCode.trim() ? { hsnCode: hsnCode.trim() } : {}),
        moq: Math.max(1, Math.min(100000, Math.round(moq) || 1)),
        ...(parsedTags.length > 0 ? { tags: parsedTags } : {}),
        images,
        status,
        description,
        specs: editing?.specs || {},
      };
      if (editing) await updateInventoryItem(editing.id, payload);
      else await addInventoryItem(payload);
      setModalOpen(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">My Inventory</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
            <code>last_confirmed_at</code> is stored separately from <code>updated_at</code>. Editing details never fakes live stock confirmation.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--sp-blue)' }}
        >
          <Plus className="w-4 h-4" /> Add Spare Part
        </button>
      </div>

      <section className="sp-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b flex flex-wrap items-center gap-3" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--sp-text-muted)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search part name, SKU, manufacturer..."
              className="w-full rounded-lg border pl-9 pr-3 py-1.5 text-xs"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
            />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as PartCategory | 'All')} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Categories</option>
            {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={freshFilter} onChange={(e) => setFreshFilter(e.target.value as FreshnessState | 'All')} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Freshness</option>
            <option value="Recently Confirmed">Recently Confirmed</option>
            <option value="Confirmation Needed">Confirmation Needed</option>
            <option value="Reserved">Reserved</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}>
                <th className="py-2.5 px-4 font-bold">
                  <button type="button" onClick={() => toggleSort('partName')} className="inline-flex items-center gap-1 cursor-pointer">
                    Part / Number <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 font-bold">Category / Brand</th>
                <th className="py-2.5 px-4 font-bold">
                  <button type="button" onClick={() => toggleSort('quantity')} className="inline-flex items-center gap-1 cursor-pointer">
                    Qty <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 font-bold">
                  <button type="button" onClick={() => toggleSort('unitPrice')} className="inline-flex items-center gap-1 cursor-pointer">
                    Unit Price <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 font-bold">Mode / Condition</th>
                <th className="py-2.5 px-4 font-bold">Visibility</th>
                <th className="py-2.5 px-4 font-bold">Freshness</th>
                <th className="py-2.5 px-4 font-bold">
                  <button type="button" onClick={() => toggleSort('last_confirmed_at')} className="inline-flex items-center gap-1 cursor-pointer">
                    Last Confirmed <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 font-bold">Updated</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                    No inventory items found.
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--sp-border)' }}>
                    <td className="py-3 px-4">
                      <div className="font-bold">{item.partName}</div>
                      <div className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                        {item.partNumber || 'No P/N'}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div>{item.category}</div>
                      <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>{item.brand}</div>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void adjustInventoryQty(item.id, -1)}
                          disabled={item.quantity <= 0}
                          className="w-5 h-5 rounded border inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                          style={{ borderColor: 'var(--sp-border-strong)' }}
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-1">
                          <strong>{Math.max(0, item.quantity - item.reservedQty)}</strong>
                          <span style={{ color: 'var(--sp-text-muted)' }}>/{item.quantity}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void adjustInventoryQty(item.id, 1)}
                          className="w-5 h-5 rounded border inline-flex items-center justify-center cursor-pointer"
                          style={{ borderColor: 'var(--sp-border-strong)' }}
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">{formatInr(item.unitPrice)}</td>
                    <td className="py-3 px-4 space-y-1">
                      <ConditionBadge condition={item.condition} />
                      <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--sp-blue-text)' }}>
                        {(item.listingMode || 'sell') === 'both'
                          ? 'Sell & Borrow'
                          : (item.listingMode || 'sell') === 'borrow_replace'
                            ? 'Borrow & Replace'
                            : 'Sell'}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void toggleInventoryPaused(item.id)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer border"
                        style={{
                          backgroundColor: item.paused ? 'var(--sp-surface-subtle)' : 'var(--sp-emerald-soft)',
                          color: item.paused ? 'var(--sp-text-muted)' : 'var(--sp-emerald-text)',
                          borderColor: item.paused ? 'var(--sp-border-strong)' : 'var(--sp-emerald)',
                        }}
                      >
                        {item.paused ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {item.paused ? 'Paused' : 'Active'}
                      </button>
                    </td>
                    <td className="py-3 px-4"><FreshnessBadge state={item.freshness} /></td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold">{formatRelativeTime(item.last_confirmed_at)}</div>
                      <div className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>{formatShortDateTime(item.last_confirmed_at)}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div>{formatRelativeTime(item.updated_at)}</div>
                      <div className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>{formatShortDateTime(item.updated_at)}</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => confirmInventoryStock(item.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer"
                          style={{ backgroundColor: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)' }}
                          title="Confirm live availability"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Confirm
                        </button>
                        <button type="button" onClick={() => openEdit(item)} className="p-1.5 rounded-md border cursor-pointer" style={{ borderColor: 'var(--sp-border)' }} aria-label="Edit">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => archiveInventoryItem(item.id)} className="p-1.5 rounded-md border cursor-pointer" style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-urgent-text)' }} aria-label="Soft archive" title="Soft archive">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <form onSubmit={handleSave} className="sp-card-elevated rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">{editing ? 'Edit Spare Part' : 'Add Spare Part'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            {formErr && (
              <div className="text-xs rounded-lg p-2.5 border" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
                {formErr}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Part Name *</label>
              <input required value={partName} onChange={(e) => setPartName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Part Number</label>
                <input value={partNumber} onChange={(e) => setPartNumber(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Manufacturer</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as PartCategory)} className="w-full rounded-lg border px-2 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
                  {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Condition</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value as PartCondition)} className="w-full rounded-lg border px-2 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
                  <option value="New">New</option>
                  <option value="Refurbished">Refurbished</option>
                  <option value="Unused Surplus">Unused Surplus</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as StockStatus)} className="w-full rounded-lg border px-2 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Total Qty</label>
                <input type="number" min={0} value={quantity} onChange={(e) => setQuantity(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reserved</label>
                <input type="number" min={0} value={reservedQty} onChange={(e) => setReservedQty(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                <input type="number" min={0} value={unitPrice} onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Listing Mode</label>
                <select value={listingMode} onChange={(e) => setListingMode(e.target.value as ListingMode)} className="w-full rounded-lg border px-2 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
                  <option value="both">Sell &amp; Borrow/Replace</option>
                  <option value="sell">Sell Only</option>
                  <option value="borrow_replace">Borrow &amp; Replace Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Size / Dimensions</label>
                <input value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder="e.g. 25×52×15mm or 24V DC" className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">HSN / SKU Code</label>
                <input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="e.g. 84821011" className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">MOQ (Min Order)</label>
                <input type="number" min={1} max={100000} value={moq} onChange={(e) => setMoq(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tags (comma-sep)</label>
                <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="6205, sealed, oem" className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
            </div>
            <MultiImageUploader
              images={images}
              onChange={setImages}
              onDraftSuggested={(res: ProductImageDraftResult) => {
                setPartName(res.draft.partName);
                setPartNumber(res.draft.partNumber);
                setBrand(res.draft.brand);
                setCategory(res.draft.category);
                setDimensions(res.draft.dimensions);
                setCondition(res.draft.condition);
                setHsnCode(res.draft.hsnCode);
                setTagsText(res.draft.tags.join(', '));
                pushToast('AI draft populated — please review every field and verify markings before saving.', 'info');
              }}
            />
            <div>
              <label className="block text-xs font-semibold mb-1">Description (editing does not refresh confirmation)</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-xs font-bold cursor-pointer" style={{ borderColor: 'var(--sp-border-strong)' }}>Cancel</button>
              <button type="submit" className="rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-blue)' }}>
                {editing ? 'Save Changes' : 'Add Part'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
