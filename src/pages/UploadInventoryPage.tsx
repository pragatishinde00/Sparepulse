import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Columns3,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  ShieldCheck,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { PART_CATEGORIES } from '../data/seedData';
import { formatRelativeTime } from '../lib/format';
import {
  downloadSampleCsv,
  downloadSampleExcel,
  mapRowsWithMapping,
  readCsvTextRaw,
  readSpreadsheetRaw,
  SAMPLE_CSV_TEMPLATE,
  TARGET_FIELDS,
  validateImportRows,
  VALID_CONDITIONS,
  type ColumnMapping,
  type ParsedSheet,
  type TargetField,
} from '../lib/spreadsheet';
import { extractRegisterOcr, isGeminiConfigured } from '../services/aiService';
import type {
  DuplicateAction,
  ExtractedInventoryRow,
  PartCategory,
  PartCondition,
  StockImportBatch,
} from '../types';

type ReviewTab = 'all' | 'valid' | 'warning' | 'error' | 'excluded';

export function UploadInventoryPage() {
  const { user, inventory, stockImports, publishReviewedImport, undoImportBatch, pushToast } =
    useSparePulse();

  const mine = useMemo(
    () => inventory.filter((i) => i.orgId === user?.orgId),
    [inventory, user?.orgId]
  );

  // Source sheet & column mapper state
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [showMapper, setShowMapper] = useState(false);

  // Review state
  const [filename, setFilename] = useState('');
  const [sourceType, setSourceType] = useState<'csv' | 'xlsx' | 'ocr'>('csv');
  const [rows, setRows] = useState<ExtractedInventoryRow[]>([]);
  const [activeTab, setActiveTab] = useState<ReviewTab>('all');
  const [validOnly, setValidOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastPublished, setLastPublished] = useState<StockImportBatch | null>(null);

  const loadSheet = (parsed: ParsedSheet) => {
    setSheet(parsed);
    setMapping(parsed.suggestedMapping);
    setFilename(parsed.filename);
    setSourceType(parsed.sourceType);
    setShowMapper(true);
    setValidOnly(false);
    setActiveTab('all');
    setLastPublished(null);
    setParseError(null);
    const mapped = mapRowsWithMapping(parsed, parsed.suggestedMapping, mine);
    setRows(mapped);
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    setParseError(null);
    try {
      const parsed = await readSpreadsheetRaw(file);
      loadSheet(parsed);
      pushToast(`Loaded ${parsed.rawRows.length} row(s) from ${file.name} for review.`, 'info');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to read spreadsheet file.');
    } finally {
      setBusy(false);
    }
  };

  const handleMappingChange = (field: TargetField, sourceCol: string) => {
    if (!sheet || !mapping) return;
    const next = { ...mapping, [field]: sourceCol };
    setMapping(next);
    setRows(mapRowsWithMapping(sheet, next, mine));
  };

  const handleOcr = async (file: File) => {
    setBusy(true);
    setParseError(null);
    try {
      const res = await extractRegisterOcr(file);
      setSheet(null);
      setMapping(null);
      setShowMapper(false);
      setFilename(file.name);
      setSourceType('ocr');
      setValidOnly(false);
      setActiveTab('all');
      setLastPublished(null);
      const validated = validateImportRows(res.rows, mine);
      setRows(validated);
      pushToast(
        `Extracted ${validated.length} OCR row(s) (${res.source === 'gemini' ? 'Gemini Vision' : 'Demo OCR'}). Review before publishing.`,
        'info'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLoadTestBatch = () => {
    const parsed = readCsvTextRaw(SAMPLE_CSV_TEMPLATE, 'midc_test_batch.csv');
    loadSheet(parsed);
    pushToast('Loaded test batch containing valid, warning, duplicate, and blocking error rows.', 'info');
  };

  // Inline edits always re-run full validation immediately
  const updateRow = (id: string, patch: Partial<ExtractedInventoryRow>) => {
    setRows((prev) => {
      const updated = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
      return validateImportRows(updated, mine);
    });
  };

  // Summary counters
  const counts = useMemo(() => {
    const active = rows.filter((r) => !r.excluded);
    return {
      total: rows.length,
      valid: active.filter((r) => r.reviewStatus === 'valid').length,
      warning: active.filter((r) => r.reviewStatus === 'warning').length,
      error: active.filter((r) => r.reviewStatus === 'error').length,
      excluded: rows.filter((r) => r.excluded).length,
      publishable: active.filter((r) => {
        if (r.reviewStatus === 'error') return false;
        if (r.isDuplicateInDb && r.duplicateAction === 'skip') return false;
        return true;
      }).length,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (activeTab === 'excluded') return r.excluded;
      if (r.excluded) return false;
      if (activeTab === 'all') return true;
      return r.reviewStatus === activeTab;
    });
  }, [rows, activeTab]);

  const isPublishBlocked =
    rows.length === 0 || (counts.error > 0 && !validOnly) || counts.publishable === 0;

  const handlePublish = async () => {
    setBusy(true);
    setParseError(null);
    try {
      const batch = await publishReviewedImport({
        filename: filename || 'manual_batch.csv',
        sourceType,
        rows,
        validOnly,
      });
      setLastPublished(batch);
      setRows([]);
      setSheet(null);
      setShowMapper(false);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Batch publish failed.');
    } finally {
      setBusy(false);
    }
  };

  const cellInput =
    'rounded-md border px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500';
  const cellStyle = {
    backgroundColor: 'var(--sp-surface-subtle)',
    borderColor: 'var(--sp-border)',
    color: 'var(--sp-text)',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--sp-blue)' }} />
            Upload Inventory — Review &amp; Approval Gate
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Nothing writes to Firestore <code>inventory_items</code> until every row passes validation and you approve the batch. Imported stock stays <code>confirmation_needed</code> with <code>last_confirmed_at: null</code> until confirmed.
          </p>
        </div>
      </div>

      {/* Step 1: Dual Drag-and-Drop Intake Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className="sp-card rounded-2xl p-5 border-2 border-dashed cursor-pointer flex flex-col items-center text-center gap-2.5 hover:border-blue-500"
          style={{ borderColor: 'var(--sp-border-strong)' }}
        >
          <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)' }}>
            <FileSpreadsheet className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold">CSV / XLSX Spreadsheet Import</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
              Drag &amp; drop <code>.csv</code>, <code>.xlsx</code>, or <code>.xls</code> — auto-maps columns &amp; checks duplicates against your live Firestore stock.
            </p>
          </div>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
            className="sr-only"
          />
          <div className="flex flex-wrap justify-center gap-2 pt-1" onClick={(e) => e.preventDefault()}>
            <button type="button" onClick={downloadSampleExcel} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer" style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}>
              <Download className="w-3 h-3" /> .xlsx Template
            </button>
            <button type="button" onClick={downloadSampleCsv} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer" style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}>
              <Download className="w-3 h-3" /> .csv Template
            </button>
            <button type="button" onClick={handleLoadTestBatch} className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-emerald)' }}>
              Load Test Batch
            </button>
          </div>
        </label>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleOcr(f);
          }}
          className="sp-card rounded-2xl p-5 border-2 border-dashed cursor-pointer flex flex-col items-center text-center gap-2.5 hover:border-blue-500"
          style={{ borderColor: 'var(--sp-border-strong)' }}
        >
          <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}>
            <Camera className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold flex items-center justify-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Handwritten Register Photo OCR
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
              {isGeminiConfigured
                ? 'Gemini Vision API connected — extracts rows into the same review gate.'
                : 'Gemini-ready OCR pipeline (Demo extraction runs into the exact same approval gate).'}
            </p>
          </div>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleOcr(f);
              e.target.value = '';
            }}
            className="sr-only"
          />
          <span className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-white" style={{ backgroundColor: 'var(--sp-blue)' }}>
            {busy ? 'Extracting...' : 'Choose Register Photo'}
          </span>
        </label>
      </div>

      {parseError && (
        <div role="alert" className="rounded-xl p-3.5 text-xs flex items-center gap-2 border" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Post-Import Summary Banner with Undo/Archive */}
      {lastPublished && (
        <section className="sp-card rounded-2xl p-5 border-2 space-y-3" style={{ borderColor: 'var(--sp-emerald)', backgroundColor: 'var(--sp-emerald-soft)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5" style={{ color: 'var(--sp-emerald-text)' }}>
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <h2 className="text-sm font-extrabold">
                  Batch Published Atomically — {lastPublished.filename}
                </h2>
                <p className="text-xs opacity-90">
                  Logged in <code>stock_imports/{lastPublished.id}</code> and <code>audit_logs</code>. New items are flagged <code>confirmation_needed</code> (<code>last_confirmed_at: null</code>).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {lastPublished.status === 'published' && (
                <button
                  type="button"
                  onClick={() => {
                    undoImportBatch(lastPublished.id);
                    setLastPublished({ ...lastPublished, status: 'undone' });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer bg-white/80"
                  style={{ borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo / Archive Batch
                </button>
              )}
              <Link
                to="/supplier/inventory"
                className="rounded-lg px-3 py-1.5 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--sp-emerald)' }}
              >
                Open My Inventory
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono text-xs">
            <div className="rounded-lg p-2 bg-white/75 text-slate-900"><strong>{lastPublished.createdCount}</strong><div className="text-[10px] font-sans">Created</div></div>
            <div className="rounded-lg p-2 bg-white/75 text-slate-900"><strong>{lastPublished.mergedCount}</strong><div className="text-[10px] font-sans">Merged Qty</div></div>
            <div className="rounded-lg p-2 bg-white/75 text-slate-900"><strong>{lastPublished.replacedCount}</strong><div className="text-[10px] font-sans">Replaced</div></div>
            <div className="rounded-lg p-2 bg-white/75 text-slate-900"><strong>{lastPublished.skippedCount}</strong><div className="text-[10px] font-sans">Skipped</div></div>
            <div className="rounded-lg p-2 bg-white/75 text-slate-900"><strong>{lastPublished.excludedCount}</strong><div className="text-[10px] font-sans">Excluded</div></div>
          </div>
        </section>
      )}

      {/* Column Mapper */}
      {sheet && mapping && (
        <section className="sp-card rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMapper(!showMapper)}
            className="w-full px-5 py-3 flex items-center justify-between text-xs font-extrabold cursor-pointer"
            style={{ backgroundColor: 'var(--sp-surface-subtle)' }}
          >
            <span className="inline-flex items-center gap-2">
              <Columns3 className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
              Column Mapper — {sheet.filename} ({sheet.sourceHeaders.length} detected columns)
            </span>
            <span style={{ color: 'var(--sp-blue-text)' }}>{showMapper ? 'Hide' : 'Edit Mapping'}</span>
          </button>
          {showMapper && (
            <div className="p-4 border-t grid grid-cols-2 sm:grid-cols-4 gap-3" style={{ borderColor: 'var(--sp-border)' }}>
              {TARGET_FIELDS.map((tf) => (
                <div key={tf.key}>
                  <label className="block text-[11px] font-semibold mb-1">
                    {tf.label} {tf.required && <span className="text-red-500">*</span>}
                  </label>
                  <select
                    value={mapping[tf.key]}
                    onChange={(e) => handleMappingChange(tf.key, e.target.value)}
                    className="w-full rounded-lg border px-2 py-1.5 text-xs"
                    style={cellStyle}
                  >
                    <option value="">— Unmapped —</option>
                    {sheet.sourceHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Step 2: Review & Approval Gate */}
      {rows.length > 0 && (
        <section className="sp-card rounded-2xl overflow-hidden">
          {/* Summary Counters */}
          <div className="p-4 border-b grid grid-cols-2 sm:grid-cols-5 gap-2.5" style={{ borderColor: 'var(--sp-border)' }}>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)' }}>
              <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--sp-text-muted)' }}>Total Rows</div>
              <div className="text-xl font-extrabold font-mono">{counts.total}</div>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--sp-emerald-soft)', borderColor: 'var(--sp-emerald)', color: 'var(--sp-emerald-text)' }}>
              <div className="text-[10px] font-bold uppercase">Ready (Valid)</div>
              <div className="text-xl font-extrabold font-mono">{counts.valid}</div>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--sp-amber-soft)', borderColor: 'var(--sp-amber)', color: 'var(--sp-amber-text)' }}>
              <div className="text-[10px] font-bold uppercase">Warnings</div>
              <div className="text-xl font-extrabold font-mono">{counts.warning}</div>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
              <div className="text-[10px] font-bold uppercase">Blocking Errors</div>
              <div className="text-xl font-extrabold font-mono">{counts.error}</div>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)' }}>
              <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--sp-text-muted)' }}>Will Publish</div>
              <div className="text-xl font-extrabold font-mono" style={{ color: 'var(--sp-blue-text)' }}>{counts.publishable}</div>
            </div>
          </div>

          {/* Filter Tabs + Approval Controls */}
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${counts.total - counts.excluded})` },
                  { id: 'valid', label: `Valid (${counts.valid})` },
                  { id: 'warning', label: `Warnings (${counts.warning})` },
                  { id: 'error', label: `Errors (${counts.error})` },
                  { id: 'excluded', label: `Excluded (${counts.excluded})` },
                ] as { id: ReviewTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: activeTab === tab.id ? 'var(--sp-blue)' : 'var(--sp-surface)',
                    color: activeTab === tab.id ? '#fff' : 'var(--sp-text-secondary)',
                    border: '1px solid var(--sp-border)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {counts.error > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer" style={{ color: 'var(--sp-urgent-text)' }}>
                  <input
                    type="checkbox"
                    checked={validOnly}
                    onChange={(e) => setValidOnly(e.target.checked)}
                    className="accent-amber-600"
                  />
                  Publish valid rows only
                </label>
              )}
              <button
                type="button"
                disabled={busy || isPublishBlocked}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ backgroundColor: 'var(--sp-emerald)' }}
              >
                <ShieldCheck className="w-4 h-4" />
                {busy
                  ? 'Publishing Batch...'
                  : `Approve & Publish (${counts.publishable})`}
              </button>
            </div>
          </div>

          {counts.error > 0 && !validOnly && (
            <div className="px-4 py-2 border-b text-[11px] font-semibold flex items-center gap-2" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Publishing is blocked while {counts.error} error row(s) remain. Fix cells inline, exclude the rows, or check “Publish valid rows only”.
            </div>
          )}

          {/* Inline-Editable Review Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}>
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Part Name *</th>
                  <th className="py-2 px-3">Part Number</th>
                  <th className="py-2 px-3">Brand / Category</th>
                  <th className="py-2 px-3">Qty *</th>
                  <th className="py-2 px-3">Price (₹)</th>
                  <th className="py-2 px-3">Condition</th>
                  <th className="py-2 px-3">Specs</th>
                  <th className="py-2 px-3">Duplicate Action / Issues</th>
                  <th className="py-2 px-3 text-right">Row</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                      No rows in this tab.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => {
                    const rowBg = r.excluded
                      ? 'opacity-50'
                      : r.reviewStatus === 'error'
                        ? 'bg-red-500/5'
                        : r.reviewStatus === 'warning'
                          ? 'bg-amber-500/5'
                          : '';
                    return (
                      <tr key={r.id} className={`border-b last:border-b-0 align-top ${rowBg}`} style={{ borderColor: 'var(--sp-border)' }}>
                        <td className="p-2 font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                          {r.rowIndex}
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          {r.excluded ? (
                            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)' }}>
                              Excluded
                            </span>
                          ) : r.reviewStatus === 'error' ? (
                            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent-text)' }}>
                              <AlertCircle className="w-3 h-3" /> Error
                            </span>
                          ) : r.reviewStatus === 'warning' ? (
                            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}>
                              <AlertTriangle className="w-3 h-3" /> Warning
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)' }}>
                              <CheckCircle2 className="w-3 h-3" /> Valid
                            </span>
                          )}
                        </td>
                        <td className="p-2">
                          <input
                            value={r.part_name}
                            onChange={(e) => updateRow(r.id, { part_name: e.target.value })}
                            placeholder="Required"
                            className={`${cellInput} w-44`}
                            style={{
                              ...cellStyle,
                              borderColor: !r.part_name.trim() ? 'var(--sp-urgent)' : 'var(--sp-border)',
                            }}
                          />
                        </td>
                        <td className="p-2">
                          <input
                            value={r.part_number}
                            onChange={(e) => updateRow(r.id, { part_number: e.target.value.toUpperCase() })}
                            placeholder="SKU"
                            className={`${cellInput} w-32 font-mono`}
                            style={cellStyle}
                          />
                        </td>
                        <td className="p-2 space-y-1">
                          <input
                            value={r.manufacturer}
                            onChange={(e) => updateRow(r.id, { manufacturer: e.target.value })}
                            className={`${cellInput} w-28 block`}
                            style={cellStyle}
                          />
                          <select
                            value={r.category}
                            onChange={(e) => updateRow(r.id, { category: e.target.value as PartCategory })}
                            className={`${cellInput} w-28 block`}
                            style={cellStyle}
                          >
                            {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            value={r.qty}
                            onChange={(e) => updateRow(r.id, { qty: e.target.value })}
                            className={`${cellInput} w-16 font-mono`}
                            style={{
                              ...cellStyle,
                              borderColor: r.issues.some((i) => i.level === 'error' && i.message.toLowerCase().includes('quant'))
                                ? 'var(--sp-urgent)'
                                : 'var(--sp-border)',
                            }}
                          />
                        </td>
                        <td className="p-2">
                          <input
                            value={r.unit_price}
                            onChange={(e) => updateRow(r.id, { unit_price: e.target.value })}
                            placeholder="0"
                            className={`${cellInput} w-20 font-mono`}
                            style={cellStyle}
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={r.condition}
                            onChange={(e) => updateRow(r.id, { condition: e.target.value as PartCondition })}
                            className={cellInput}
                            style={cellStyle}
                          >
                            {VALID_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            value={r.specs}
                            onChange={(e) => updateRow(r.id, { specs: e.target.value })}
                            placeholder="Key:Val;..."
                            className={`${cellInput} w-32`}
                            style={cellStyle}
                          />
                        </td>
                        <td className="p-2 min-w-[200px] space-y-1.5">
                          {r.isDuplicateInDb && (
                            <select
                              aria-label="Duplicate action"
                              value={r.duplicateAction}
                              onChange={(e) => updateRow(r.id, { duplicateAction: e.target.value as DuplicateAction })}
                              className={`${cellInput} w-full font-bold`}
                              style={{ borderColor: 'var(--sp-amber)', backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}
                            >
                              <option value="skip">Duplicate → Skip</option>
                              <option value="merge_qty">Duplicate → Merge Qty (+{r.qty || 0})</option>
                              <option value="replace">Duplicate → Replace Item</option>
                            </select>
                          )}
                          {r.issues.map((iss, idx) => (
                            <div
                              key={idx}
                              className="text-[10px] leading-snug font-medium"
                              style={{
                                color: iss.level === 'error' ? 'var(--sp-urgent-text)' : 'var(--sp-amber-text)',
                              }}
                            >
                              • {iss.message}
                            </div>
                          ))}
                        </td>
                        <td className="p-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => updateRow(r.id, { excluded: !r.excluded })}
                            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer"
                            style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-secondary)' }}
                            title={r.excluded ? 'Restore row' : 'Exclude row'}
                          >
                            {r.excluded ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {r.excluded ? 'Restore' : 'Exclude'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Batch Import History (`stock_imports`) */}
      <section className="sp-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b flex items-center gap-2" style={{ borderColor: 'var(--sp-border)' }}>
          <History className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
          <h2 className="text-sm font-extrabold">Import Batch History (<code>stock_imports</code>)</h2>
        </div>
        {stockImports.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            No published import batches yet. Approved batches are logged here with one-click Undo / Archive support.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
            {stockImports.map((b) => (
              <div key={b.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{b.filename}</span>
                    <span className="uppercase text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--sp-surface-subtle)' }}>
                      {b.sourceType}
                    </span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: b.status === 'published' ? 'var(--sp-emerald-soft)' : 'var(--sp-surface-subtle)',
                        color: b.status === 'published' ? 'var(--sp-emerald-text)' : 'var(--sp-text-muted)',
                      }}
                    >
                      {b.status === 'published' ? 'Published' : 'Undone / Archived'}
                    </span>
                  </div>
                  <div className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                    +{b.createdCount} new · {b.mergedCount} merged · {b.replacedCount} replaced · {b.skippedCount} skipped · {b.excludedCount} excluded · {b.reviewerName} · {formatRelativeTime(b.createdAt)}
                  </div>
                </div>
                {b.status === 'published' && (
                  <button
                    type="button"
                    onClick={() => undoImportBatch(b.id)}
                    className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-urgent-text)' }}
                  >
                    <Archive className="w-3.5 h-3.5" /> Undo / Archive
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
