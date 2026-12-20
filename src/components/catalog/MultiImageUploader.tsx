import { useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, ImagePlus, Sparkles, Star, Trash2, Upload } from 'lucide-react';
import { compressImageToDataUrl } from '../../lib/partImages';
import { analyzeProductImageDraft, type ProductImageDraftResult } from '../../services/aiService';
import type { ImageAngle, PartImage } from '../../types';

const ANGLES: ImageAngle[] = ['front', 'side', 'marking', 'packaging'];

export function MultiImageUploader({
  images,
  onChange,
  onDraftSuggested,
}: {
  images: PartImage[];
  onChange: (next: PartImage[]) => void;
  onDraftSuggested?: (result: ProductImageDraftResult) => void;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [angleInput, setAngleInput] = useState<ImageAngle>('front');
  const [busy, setBusy] = useState(false);
  const [aiResult, setAiResult] = useState<ProductImageDraftResult | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const runAiAnalysis = async (hintName: string, file?: File) => {
    setAiBusy(true);
    try {
      const res = await analyzeProductImageDraft(hintName, file);
      setAiResult(res);
      onDraftSuggested?.(res);
    } finally {
      setAiBusy(false);
    }
  };

  const handleSlotUpload = async (angle: ImageAngle, label: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || images.length >= 12) return;
    setBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange([
        ...images,
        { url: dataUrl, label, angle, isPrimary: images.length === 0 },
      ]);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const added: PartImage[] = [];
      for (const file of files.slice(0, Math.max(0, 8 - images.length))) {
        const dataUrl = await compressImageToDataUrl(file);
        added.push({
          url: dataUrl,
          label: file.name.replace(/\.[^.]+$/, ''),
          angle: images.length === 0 && added.length === 0 ? 'front' : angleInput,
          isPrimary: images.length === 0 && added.length === 0,
        });
      }
      onChange([...images, ...added]);
      if (files[0] && onDraftSuggested) {
        void runAiAnalysis(files[0].name, files[0]);
      }
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed || images.length >= 12) return;
    onChange([
      ...images,
      {
        url: trimmed,
        label: labelInput.trim() || `${angleInput.toUpperCase()} view`,
        angle: angleInput,
        isPrimary: images.length === 0,
      },
    ]);
    setUrlInput('');
    setLabelInput('');
  };

  const setPrimary = (idx: number) => {
    onChange(images.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChange(copy);
  };

  const remove = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((i) => i.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true };
    }
    onChange(next);
  };

  const updateMeta = (idx: number, patch: Partial<PartImage>) => {
    onChange(images.map((img, i) => (i === idx ? { ...img, ...patch } : img)));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold">
          Part Images ({images.length}/12) — front, side, etched marking, packaging
        </label>
        <div className="flex items-center gap-1.5">
          {onDraftSuggested && (
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void runAiAnalysis(images[0]?.label || '6205 bearing')}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-amber)', backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}
            >
              <Sparkles className="w-3 h-3" />
              {aiBusy ? 'Analyzing...' : 'AI Draft & Angles'}
            </button>
          )}
          <label
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--sp-blue)', backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}
          >
            <Upload className="w-3 h-3" />
            {busy ? 'Compressing...' : 'Upload Files'}
            <input type="file" accept="image/*" multiple onChange={handleFiles} className="sr-only" />
          </label>
        </div>
      </div>

      {/* AI Suggested Angle Slots + Non-Dismissible Verification Warning */}
      {aiResult && (
        <div className="rounded-xl border p-3 space-y-2.5" style={{ borderColor: 'var(--sp-amber)', backgroundColor: 'var(--sp-amber-soft)' }}>
          <div className="flex items-start gap-2 text-[11px] font-semibold" style={{ color: 'var(--sp-amber-text)' }}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold uppercase tracking-wide text-[10px]">
                AI Draft Applied — Human Review Required ({aiResult.source === 'gemini' ? 'Gemini Vision' : 'Demo Vision'})
              </div>
              <p className="mt-0.5">{aiResult.verificationWarning}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {aiResult.suggestedAngles.map((slot) => {
              const hasAngle = images.some((i) => i.angle === slot.angle);
              return (
                <label
                  key={slot.angle}
                  className="rounded-lg border p-2 text-[10px] cursor-pointer block"
                  style={{
                    borderColor: hasAngle ? 'var(--sp-emerald)' : 'var(--sp-border-strong)',
                    backgroundColor: 'var(--sp-surface)',
                  }}
                >
                  <div className="font-bold flex items-center justify-between gap-1">
                    <span>{slot.label}</span>
                    <span className="uppercase font-mono text-[9px]" style={{ color: hasAngle ? 'var(--sp-emerald-text)' : 'var(--sp-blue-text)' }}>
                      {hasAngle ? 'Added' : '+ Upload'}
                    </span>
                  </div>
                  <div className="mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>{slot.reason}</div>
                  <input type="file" accept="image/*" onChange={(e) => void handleSlotUpload(slot.angle, slot.label, e)} className="sr-only" />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Add URL row */}
      <div className="grid grid-cols-12 gap-2">
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste image URL (https://...)"
          className="col-span-5 rounded-lg border px-2.5 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
        />
        <input
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder="Label"
          className="col-span-3 rounded-lg border px-2.5 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
        />
        <select
          value={angleInput}
          onChange={(e) => setAngleInput(e.target.value as ImageAngle)}
          className="col-span-2 rounded-lg border px-1.5 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
        >
          {ANGLES.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <button
          type="button"
          onClick={handleAddUrl}
          className="col-span-2 rounded-lg text-xs font-bold text-white cursor-pointer inline-flex items-center justify-center gap-1"
          style={{ backgroundColor: 'var(--sp-blue)' }}
        >
          <ImagePlus className="w-3.5 h-3.5" /> Add
        </button>
      </div>

      {/* Thumbnail strip with reorder, primary & remove */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {images.map((img, i) => (
            <div
              key={`${img.label}-${i}`}
              className="rounded-xl border overflow-hidden text-[11px]"
              style={{
                borderColor: img.isPrimary ? 'var(--sp-emerald)' : 'var(--sp-border)',
                backgroundColor: 'var(--sp-surface-subtle)',
              }}
            >
              <div className="relative h-20 bg-slate-900">
                <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                {img.isPrimary && (
                  <span className="absolute top-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-bold text-white" style={{ backgroundColor: 'var(--sp-emerald)' }}>
                    Primary
                  </span>
                )}
              </div>
              <div className="p-2 space-y-1.5">
                <input
                  value={img.label}
                  onChange={(e) => updateMeta(i, { label: e.target.value })}
                  className="w-full rounded border px-1.5 py-0.5 text-[10px]"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                />
                <div className="flex items-center justify-between gap-1">
                  <select
                    value={img.angle || 'front'}
                    onChange={(e) => updateMeta(i, { angle: e.target.value as ImageAngle })}
                    className="rounded border px-1 py-0.5 text-[10px]"
                    style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                  >
                    {ANGLES.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <div className="flex items-center gap-0.5">
                    <button type="button" onClick={() => setPrimary(i)} title="Set Primary" className="p-0.5 cursor-pointer" style={{ color: img.isPrimary ? 'var(--sp-emerald)' : 'var(--sp-text-muted)' }}>
                      <Star className={`w-3.5 h-3.5 ${img.isPrimary ? 'fill-emerald-500' : ''}`} />
                    </button>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-0.5 cursor-pointer disabled:opacity-30" aria-label="Move left">
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="p-0.5 cursor-pointer disabled:opacity-30" aria-label="Move right">
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => remove(i)} className="p-0.5 cursor-pointer" style={{ color: 'var(--sp-urgent-text)' }} aria-label="Remove">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
