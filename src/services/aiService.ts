import { makeId } from '../lib/format';
import type { ExtractedInventoryRow, PartCategory, PartCondition } from '../types';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;

export const isGeminiConfigured = Boolean(GEMINI_API_KEY && GEMINI_API_KEY.trim().length > 10);

export interface VoiceParseResult {
  transcript: string;
  language: 'en' | 'hi' | 'mr';
  partName: string;
  partNumber: string;
  category: PartCategory | 'Any';
  quantity: number;
  urgencyHint: 'Critical — Line Stopped' | 'High' | 'Medium';
  source: 'gemini' | 'demo_parser';
}

export interface PhotoLookupResult {
  partName: string;
  partNumber: string;
  category: PartCategory | 'Any';
  confidenceNote: string;
  source: 'gemini' | 'demo_parser';
}

/**
 * Parses English, Hindi, or Marathi voice transcripts into structured spare-part search fields.
 */
export async function parseVoiceRequest(
  transcript: string,
  language: 'en' | 'hi' | 'mr'
): Promise<VoiceParseResult> {
  const lower = transcript.toLowerCase();

  // Lightweight deterministic extractor used as immediate fallback (or when Gemini key is unset)
  const pnMatch = transcript.match(/\b([A-Za-z]{2,6}[-\s]?\d{3,5}(?:[-\s]?[A-Za-z0-9]{1,5})*)\b/);
  const qtyMatch = transcript.match(/(\d+)\s*(?:pcs|nos|units|piece|pieces|नग|पीस|युनिट)?/i);

  let category: PartCategory | 'Any' = 'Any';
  if (/bearing|बेरिंग|बियरिंग/.test(lower)) category = 'Bearings';
  else if (/sensor|सेंसर|proximity/.test(lower)) category = 'Sensors';
  else if (/valve|solenoid|वाल्व|फिस्टो|festo/.test(lower)) category = 'Pneumatics';
  else if (/contactor|relay|कॉन्टॅक्टर|कॉन्टैक्टर|siemens|schneider/.test(lower)) category = 'Electrical';
  else if (/belt|बेल्ट|fenner/.test(lower)) category = 'Belts & Drives';
  else if (/hydraulic|हायड्रोलिक|हाइड्रोलिक/.test(lower)) category = 'Hydraulics';
  else if (/seal|सील/.test(lower)) category = 'Seals & Couplings';

  const isCritical =
    /line down|stopped|urgent|emergency|बंद|तुरंत|तातडी|लाईन बंद|लाइन बंद/.test(lower);

  const fallback: VoiceParseResult = {
    transcript,
    language,
    partName:
      category === 'Bearings'
        ? 'SKF 6205-2RS1 Deep Groove Ball Bearing'
        : category === 'Sensors'
          ? 'Omron Inductive Proximity Sensor M12'
          : category === 'Electrical'
            ? 'Siemens 3-Pole Power Contactor 25A'
            : transcript.slice(0, 60),
    partNumber: pnMatch ? pnMatch[1].toUpperCase().replace(/\s+/g, '-') : '',
    category,
    quantity: qtyMatch ? Math.max(1, Math.min(500, Number(qtyMatch[1]) || 1)) : 1,
    urgencyHint: isCritical ? 'Critical — Line Stopped' : 'High',
    source: 'demo_parser',
  };

  if (!isGeminiConfigured) return fallback;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY!)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Extract JSON {partName, partNumber, category (Bearings|Sensors|Pneumatics|Electrical|Belts & Drives|Hydraulics|Seals & Couplings|Any), quantity, urgencyHint (Critical — Line Stopped|High|Medium)} from this ${language} factory maintenance request: "${transcript}". Reply with raw JSON only.`,
                },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return fallback;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      ...fallback,
      partName: parsed.partName || fallback.partName,
      partNumber: parsed.partNumber || fallback.partNumber,
      category: parsed.category || fallback.category,
      quantity: Math.max(1, Number(parsed.quantity) || fallback.quantity),
      urgencyHint: parsed.urgencyHint || fallback.urgencyHint,
      source: 'gemini',
    };
  } catch {
    return fallback;
  }
}

/**
 * Extracts part lookup fields from a broken-part photo (Gemini Vision ready).
 */
export async function lookupBrokenPartPhoto(file: File): Promise<PhotoLookupResult> {
  const hint = file.name.toLowerCase();
  const fallback: PhotoLookupResult = hint.includes('sensor')
    ? {
        partName: 'Omron Inductive Proximity Sensor M12',
        partNumber: 'E2E-X5ME1',
        category: 'Sensors',
        confidenceNote: 'Demo vision match — confirm thread size (M12) and output type (NPN/PNP).',
        source: 'demo_parser',
      }
    : hint.includes('valve')
      ? {
          partName: 'Festo 5/2-Way Pneumatic Solenoid Valve',
          partNumber: 'MFH-5-1/4',
          category: 'Pneumatics',
          confidenceNote: 'Demo vision match — confirm port size and coil voltage (24V DC).',
          source: 'demo_parser',
        }
      : {
          partName: 'SKF 6205-2RS1 Deep Groove Ball Bearing',
          partNumber: 'SKF-6205-2RS1',
          category: 'Bearings',
          confidenceNote: 'Demo vision match (25x52x15mm series) — always verify etched marking & seal type before install.',
          source: 'demo_parser',
        };

  if (!isGeminiConfigured) {
    await new Promise((r) => window.setTimeout(r, 650));
    return fallback;
  }

  try {
    const base64 = await fileToBase64(file);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY!)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Identify this industrial spare part photo. Return raw JSON only: {"partName": string, "partNumber": string, "category": "Bearings"|"Sensors"|"Pneumatics"|"Electrical"|"Belts & Drives"|"Hydraulics"|"Seals & Couplings"|"Any", "confidenceNote": string}.',
                },
                { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return fallback;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      partName: parsed.partName || fallback.partName,
      partNumber: parsed.partNumber || fallback.partNumber,
      category: parsed.category || fallback.category,
      confidenceNote:
        parsed.confidenceNote || 'AI vision suggestion — confirm etched part number before dispatch.',
      source: 'gemini',
    };
  } catch {
    return fallback;
  }
}

/**
 * Extracts structured stock rows from a handwritten register photo (OCR pipeline).
 * All rows enter the human-review preview table and default to "Confirmation Needed".
 */
export async function extractRegisterOcr(file: File): Promise<{
  rows: ExtractedInventoryRow[];
  source: 'gemini' | 'demo_ocr';
}> {
  const demoRows: ExtractedInventoryRow[] = [
    {
      id: makeId('ocr'),
      rowIndex: 1,
      part_name: 'SKF 6205-2RS1 Ball Bearing',
      part_number: 'SKF-6205-2RS1',
      manufacturer: 'SKF',
      category: 'Bearings',
      qty: '14',
      unit_price: '420',
      condition: 'New',
      specs: 'Bore:25mm;Seal:2RS1',
      reviewStatus: 'warning',
      issues: [{ level: 'warning', message: 'OCR demo row — verify handwritten qty (14 vs 19).' }],
      warnings: ['OCR demo row — verify handwritten qty (14 vs 19).'],
      isDuplicateInFile: false,
      isDuplicateInDb: false,
      duplicateAction: 'skip',
      excluded: false,
    },
    {
      id: makeId('ocr'),
      rowIndex: 2,
      part_name: 'Fenner Classic V-Belt B-54',
      part_number: 'FEN-B54',
      manufacturer: 'Fenner',
      category: 'Belts & Drives',
      qty: '8',
      unit_price: '390',
      condition: 'New',
      specs: 'Profile:B Section',
      reviewStatus: 'valid',
      issues: [],
      warnings: [],
      isDuplicateInFile: false,
      isDuplicateInDb: false,
      duplicateAction: 'skip',
      excluded: false,
    },
    {
      id: makeId('ocr'),
      rowIndex: 3,
      part_name: 'Omron Relay MY4N 24V DC',
      part_number: 'MY4N-DC24',
      manufacturer: 'Omron',
      category: 'Electrical',
      qty: '6',
      unit_price: '',
      condition: 'Unused Surplus',
      specs: 'Coil:24V DC;Pins:14',
      reviewStatus: 'warning',
      issues: [{ level: 'warning', message: 'Missing unit price.' }],
      warnings: ['Missing unit price.'],
      isDuplicateInFile: false,
      isDuplicateInDb: false,
      duplicateAction: 'skip',
      excluded: false,
    },
  ];

  if (!isGeminiConfigured) {
    await new Promise((r) => window.setTimeout(r, 900));
    return { rows: demoRows, source: 'demo_ocr' };
  }

  try {
    const base64 = await fileToBase64(file);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY!)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Read this handwritten industrial stock register image and return a JSON array of objects: [{"part_name": string, "part_number": string, "manufacturer": string, "category": "Bearings"|"Sensors"|"Pneumatics"|"Electrical"|"Belts & Drives"|"Hydraulics"|"Seals & Couplings", "qty": number, "unit_price": number, "condition": "New"|"Refurbished"|"Unused Surplus"}]. Reply raw JSON array only.',
                },
                { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return { rows: demoRows, source: 'demo_ocr' };
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const arrMatch = rawText.match(/\[[\s\S]*\]/);
    if (!arrMatch) return { rows: demoRows, source: 'demo_ocr' };
    const parsed = JSON.parse(arrMatch[0]) as Array<Record<string, unknown>>;
    const rows: ExtractedInventoryRow[] = parsed.map((r, i) => ({
      id: makeId('ocr'),
      rowIndex: i + 1,
      part_name: String(r.part_name || '').trim(),
      part_number: String(r.part_number || '').trim().toUpperCase(),
      manufacturer: String(r.manufacturer || 'Generic').trim(),
      category: (r.category as PartCategory) || 'Bearings',
      qty: r.qty !== undefined && r.qty !== null ? String(r.qty) : '',
      unit_price: r.unit_price !== undefined && r.unit_price !== null ? String(r.unit_price) : '',
      condition: (r.condition as PartCondition) || 'New',
      specs: '',
      reviewStatus: 'warning',
      issues: [],
      warnings: [],
      isDuplicateInFile: false,
      isDuplicateInDb: false,
      duplicateAction: 'skip',
      excluded: false,
    }));
    return { rows: rows.length > 0 ? rows : demoRows, source: 'gemini' };
  } catch {
    return { rows: demoRows, source: 'demo_ocr' };
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export interface SuggestedAngleSlot {
  angle: 'front' | 'side' | 'marking' | 'packaging';
  label: string;
  reason: string;
}

export interface ProductImageDraftResult {
  draft: {
    partName: string;
    partNumber: string;
    brand: string;
    category: PartCategory;
    dimensions: string;
    condition: PartCondition;
    hsnCode: string;
    tags: string[];
  };
  suggestedAngles: SuggestedAngleSlot[];
  verificationWarning: string;
  source: 'gemini' | 'demo_vision';
}

/**
 * Analyzes an uploaded product photo (Gemini Vision when VITE_GEMINI_API_KEY is set,
 * deterministic local fallback otherwise) to suggest:
 *  1) Additional recommended photo angles to upload next
 *  2) Editable draft product details requiring human review
 */
export async function analyzeProductImageDraft(
  fileNameOrHint: string,
  file?: File
): Promise<ProductImageDraftResult> {
  const hint = fileNameOrHint.toLowerCase();

  let fallback: ProductImageDraftResult = {
    draft: {
      partName: 'SKF 6205-2RS1 Deep Groove Ball Bearing',
      partNumber: 'SKF-6205-2RS1',
      brand: 'SKF',
      category: 'Bearings',
      dimensions: '25×52×15mm',
      condition: 'New',
      hsnCode: '84821011',
      tags: ['6205', '25x52x15', 'ball-bearing', 'sealed'],
    },
    suggestedAngles: [
      { angle: 'marking', label: 'Etched Bearing Marking', reason: 'Confirm exact suffix (Open vs 2RS vs ZZ vs C3)' },
      { angle: 'side', label: 'Seal / Face & Width', reason: 'Show rubber lip seal vs metal shield & 15mm width' },
      { angle: 'packaging', label: 'OEM Box / Batch Label', reason: 'Verify authenticity, lot stamp & qty per carton' },
    ],
    verificationWarning:
      'Demo vision match (25x52x15mm series) — always verify etched marking & seal type before install.',
    source: 'demo_vision',
  };

  if (hint.includes('sensor') || hint.includes('m12') || hint.includes('omron')) {
    fallback = {
      draft: {
        partName: 'Omron Inductive Proximity Sensor M12',
        partNumber: 'E2E-X5ME1',
        brand: 'Omron',
        category: 'Sensors',
        dimensions: 'M12 · 24V DC · 5mm',
        condition: 'New',
        hsnCode: '85365090',
        tags: ['proximity', 'm12', 'npn', '24vdc'],
      },
      suggestedAngles: [
        { angle: 'marking', label: 'Wiring Label / Output', reason: 'Confirm NPN vs PNP and NO vs NC output' },
        { angle: 'side', label: 'Thread Barrel & Cable', reason: 'Confirm flush vs non-flush M12 body length' },
        { angle: 'packaging', label: 'Label / Box Spec Sheet', reason: 'Verify supply voltage range & IP rating' },
      ],
      verificationWarning:
        'Demo vision draft (M12 inductive series) — always verify NPN/PNP wiring & sensing distance before connecting.',
      source: 'demo_vision',
    };
  } else if (hint.includes('valve') || hint.includes('solenoid') || hint.includes('festo') || hint.includes('smc')) {
    fallback = {
      draft: {
        partName: '5/2-Way Pneumatic Solenoid Valve',
        partNumber: 'MFH-5-1/4',
        brand: 'Festo',
        category: 'Pneumatics',
        dimensions: 'G1/4 · 24V DC',
        condition: 'Unused Surplus',
        hsnCode: '84812000',
        tags: ['solenoid', '5/2-way', 'g1/4', '24vdc'],
      },
      suggestedAngles: [
        { angle: 'marking', label: 'Coil Voltage & Port Label', reason: 'Confirm 24V DC vs 230V AC coil and G1/4 vs NPT' },
        { angle: 'side', label: 'Manifold Port Face', reason: 'Verify 5/2-way porting layout & seals' },
        { angle: 'packaging', label: 'Box / Model Stamp', reason: 'Confirm OEM part number & pressure rating' },
      ],
      verificationWarning:
        'Demo vision draft (solenoid valve series) — always verify coil voltage, port thread & pressure rating before install.',
      source: 'demo_vision',
    };
  } else if (hint.includes('motor') || hint.includes('3-phase') || hint.includes('kw')) {
    fallback = {
      draft: {
        partName: 'Siemens 3-Phase Induction Motor 2.2 kW',
        partNumber: '1LE7501-1AA43',
        brand: 'Siemens',
        category: 'Motors',
        dimensions: '3-Phase · 415V · 1440 RPM',
        condition: 'Refurbished',
        hsnCode: '85015210',
        tags: ['motor', '3-phase', '2.2kw', 'frame-90l'],
      },
      suggestedAngles: [
        { angle: 'marking', label: 'Motor Nameplate', reason: 'Confirm kW, RPM, voltage, frame size & IP rating' },
        { angle: 'side', label: 'Shaft & Mounting Foot', reason: 'Verify B3/B5 mounting & shaft diameter' },
        { angle: 'packaging', label: 'Terminal Box Inside', reason: 'Confirm star/delta link configuration' },
      ],
      verificationWarning:
        'Demo vision draft (3-phase motor series) — always verify nameplate kW, frame size, RPM & voltage before dispatch.',
      source: 'demo_vision',
    };
  }

  if (!isGeminiConfigured || !file) {
    await new Promise((r) => window.setTimeout(r, 400));
    return fallback;
  }

  try {
    const base64 = await fileToBase64(file);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY!)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Inspect this industrial spare part photo and return raw JSON only: {"partName":string,"partNumber":string,"brand":string,"category":"Bearings"|"Sensors"|"Pneumatics"|"Electrical"|"Belts & Drives"|"Hydraulics"|"Seals & Couplings"|"Motors","dimensions":string,"condition":"New"|"Refurbished"|"Unused Surplus","hsnCode":string,"tags":string[],"verificationWarning":string}.',
                },
                { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return fallback;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      draft: {
        partName: parsed.partName || fallback.draft.partName,
        partNumber: parsed.partNumber || fallback.draft.partNumber,
        brand: parsed.brand || fallback.draft.brand,
        category: parsed.category || fallback.draft.category,
        dimensions: parsed.dimensions || fallback.draft.dimensions,
        condition: parsed.condition || fallback.draft.condition,
        hsnCode: parsed.hsnCode || fallback.draft.hsnCode,
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 8) : fallback.draft.tags,
      },
      suggestedAngles: fallback.suggestedAngles,
      verificationWarning: parsed.verificationWarning || fallback.verificationWarning,
      source: 'gemini',
    };
  } catch {
    return fallback;
  }
}

export const SAMPLE_VOICE_PROMPTS = [
  {
    lang: 'en' as const,
    label: 'English',
    text: 'Line down urgent need 2 SKF 6205-2RS1 bearings at Hingna Gate 2',
  },
  {
    lang: 'hi' as const,
    label: 'हिंदी (Hindi)',
    text: 'लाईन बंद है, तुरंत 2 SKF 6205 बेरिंग चाहिए हिंगना गेट 2 पर',
  },
  {
    lang: 'mr' as const,
    label: 'मराठी (Marathi)',
    text: 'लाईन बंद आहे, तातडीने 1 Omron E2E-X5ME1 सेंसर हवा आहे',
  },
];
