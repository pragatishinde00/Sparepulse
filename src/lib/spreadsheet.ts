import * as XLSX from 'xlsx';
import { makeId } from './format';
import { normalizePartNumber } from './ranking';
import type {
  ExtractedInventoryRow,
  InventoryItem,
  PartCategory,
  PartCondition,
} from '../types';

export const VALID_CATEGORIES: PartCategory[] = [
  'Bearings',
  'Sensors',
  'Pneumatics',
  'Electrical',
  'Belts & Drives',
  'Hydraulics',
  'Seals & Couplings',
];

export const VALID_CONDITIONS: PartCondition[] = ['New', 'Refurbished', 'Unused Surplus'];

export type TargetField =
  | 'part_name'
  | 'part_number'
  | 'manufacturer'
  | 'category'
  | 'qty'
  | 'unit_price'
  | 'condition'
  | 'specs';

export const TARGET_FIELDS: { key: TargetField; label: string; required?: boolean }[] = [
  { key: 'part_name', label: 'Part Name', required: true },
  { key: 'qty', label: 'Quantity', required: true },
  { key: 'part_number', label: 'Part Number' },
  { key: 'manufacturer', label: 'Manufacturer / Brand' },
  { key: 'category', label: 'Category' },
  { key: 'unit_price', label: 'Unit Price (₹)' },
  { key: 'condition', label: 'Condition' },
  { key: 'specs', label: 'Specs (key:value)' },
];

export type ColumnMapping = Record<TargetField, string>;

export interface ParsedSheet {
  sourceHeaders: string[];
  rawRows: Record<string, string>[];
  suggestedMapping: ColumnMapping;
  sourceType: 'csv' | 'xlsx';
  filename: string;
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const find = (aliases: string[]) =>
    headers.find((h) => aliases.includes(norm(h))) || '';

  return {
    part_name: find(['partname', 'name', 'part', 'description', 'item', 'itemname']),
    part_number: find(['partnumber', 'partno', 'sku', 'code', 'model', 'pn', 'modelno']),
    manufacturer: find(['manufacturer', 'brand', 'make', 'oem', 'vendor']),
    category: find(['category', 'cat', 'type', 'group']),
    qty: find(['qty', 'quantity', 'stock', 'count', 'onhand']),
    unit_price: find(['unitprice', 'price', 'rate', 'mrp', 'cost']),
    condition: find(['condition', 'state', 'quality']),
    specs: find(['specs', 'specifications', 'attributes', 'spec', 'details']),
  };
}

export async function readSpreadsheetRaw(file: File): Promise<ParsedSheet> {
  const isCsv = file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded file contains no readable sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const objs = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (objs.length === 0) {
    throw new Error('The uploaded file contains no data rows.');
  }
  const headers = Object.keys(objs[0]);
  const rawRows = objs.map((row) => {
    const out: Record<string, string> = {};
    headers.forEach((h) => {
      out[h] = String(row[h] ?? '').trim();
    });
    return out;
  });

  return {
    sourceHeaders: headers,
    rawRows,
    suggestedMapping: guessColumnMapping(headers),
    sourceType: isCsv ? 'csv' : 'xlsx',
    filename: file.name,
  };
}

export function readCsvTextRaw(csvText: string, filename = 'sample_inventory.csv'): ParsedSheet {
  const workbook = XLSX.read(csvText, { type: 'string' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('Invalid CSV text.');
  const objs = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  });
  if (objs.length === 0) throw new Error('CSV contains no data rows.');
  const headers = Object.keys(objs[0]);
  const rawRows = objs.map((row) => {
    const out: Record<string, string> = {};
    headers.forEach((h) => {
      out[h] = String(row[h] ?? '').trim();
    });
    return out;
  });
  return {
    sourceHeaders: headers,
    rawRows,
    suggestedMapping: guessColumnMapping(headers),
    sourceType: 'csv',
    filename,
  };
}

export function mapRowsWithMapping(
  sheet: ParsedSheet,
  mapping: ColumnMapping,
  existingOrgItems: InventoryItem[]
): ExtractedInventoryRow[] {
  const rawDrafts: ExtractedInventoryRow[] = sheet.rawRows.map((raw, idx) => {
    const getVal = (field: TargetField) => {
      const col = mapping[field];
      return col ? (raw[col] ?? '').trim() : '';
    };
    const rawCat = getVal('category');
    const matchedCat =
      VALID_CATEGORIES.find((c) => c.toLowerCase() === rawCat.toLowerCase()) || 'Bearings';
    const rawCond = getVal('condition');
    const matchedCond =
      VALID_CONDITIONS.find((c) => c.toLowerCase() === rawCond.toLowerCase()) || 'New';

    return {
      id: makeId('imp'),
      rowIndex: idx + 1,
      part_name: getVal('part_name'),
      part_number: getVal('part_number').toUpperCase(),
      manufacturer: getVal('manufacturer') || 'Generic',
      category: matchedCat,
      qty: getVal('qty'),
      unit_price: getVal('unit_price'),
      condition: matchedCond,
      specs: getVal('specs'),
      reviewStatus: 'valid',
      issues: [],
      warnings: [],
      isDuplicateInFile: false,
      isDuplicateInDb: false,
      duplicateAction: 'skip',
      excluded: false,
    };
  });

  return validateImportRows(rawDrafts, existingOrgItems);
}

/**
 * Re-runs strict automated validation checks on every row (called after mapping AND on every inline edit):
 * - Missing required fields (`part_name`, `qty`) -> error (blocking)
 * - Invalid / negative `qty` or negative `unit_price` -> error (blocking)
 * - Duplicate `part_number` inside the uploaded file -> warning
 * - Duplicate `part_number` already in org's Firestore `inventory_items` -> warning (with merge/replace/skip options)
 * - Missing optional fields (`part_number`, `unit_price`, `specs`) -> warning
 */
export function validateImportRows(
  rows: ExtractedInventoryRow[],
  existingOrgItems: InventoryItem[]
): ExtractedInventoryRow[] {
  const dbMap = new Map<string, InventoryItem>();
  existingOrgItems
    .filter((i) => !i.archived && i.partNumber)
    .forEach((i) => dbMap.set(normalizePartNumber(i.partNumber), i));

  // Count non-excluded part numbers inside file
  const fileCounts = new Map<string, number>();
  rows.forEach((r) => {
    if (r.excluded) return;
    const norm = normalizePartNumber(r.part_number);
    if (norm) fileCounts.set(norm, (fileCounts.get(norm) || 0) + 1);
  });

  return rows.map((row) => {
    const issues: { level: 'error' | 'warning'; message: string }[] = [];

    // 1. Required: part_name
    if (!row.part_name.trim()) {
      issues.push({ level: 'error', message: 'Missing required part name' });
    }

    // 2. Required: quantity (must be valid finite integer >= 0)
    const qtyTrim = row.qty.trim();
    if (!qtyTrim) {
      issues.push({ level: 'error', message: 'Missing required quantity' });
    } else {
      const qtyNum = Number(qtyTrim);
      if (!Number.isFinite(qtyNum) || !Number.isInteger(qtyNum)) {
        issues.push({ level: 'error', message: `Invalid quantity "${qtyTrim}" (whole number required)` });
      } else if (qtyNum < 0) {
        issues.push({ level: 'error', message: `Negative quantity (${qtyNum}) is blocked` });
      }
    }

    // 3. Optional unit_price check
    const priceTrim = row.unit_price.trim();
    if (!priceTrim) {
      issues.push({ level: 'warning', message: 'Missing unit price (defaults to ₹0)' });
    } else {
      const priceNum = Number(priceTrim);
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        issues.push({ level: 'error', message: `Invalid/negative unit price "${priceTrim}"` });
      }
    }

    // 4. Optional part_number & duplicate detection
    const normPN = normalizePartNumber(row.part_number);
    let isDuplicateInFile = false;
    let isDuplicateInDb = false;
    let existingItemId: string | undefined;
    let existingQty: number | undefined;

    if (!normPN) {
      issues.push({ level: 'warning', message: 'Missing part number (matching accuracy reduced)' });
    } else {
      if ((fileCounts.get(normPN) || 0) > 1) {
        isDuplicateInFile = true;
        issues.push({ level: 'warning', message: `Duplicate part number "${row.part_number}" inside file` });
      }
      const existing = dbMap.get(normPN);
      if (existing) {
        isDuplicateInDb = true;
        existingItemId = existing.id;
        existingQty = existing.quantity;
        issues.push({
          level: 'warning',
          message: `Matches existing stock (${existing.quantity} units) — choose Skip, Merge Qty, or Replace`,
        });
      }
    }

    if (!row.specs.trim()) {
      issues.push({ level: 'warning', message: 'Missing optional specs' });
    }

    const hasError = issues.some((i) => i.level === 'error');
    const hasWarning = issues.some((i) => i.level === 'warning');
    const reviewStatus = hasError ? 'error' : hasWarning ? 'warning' : 'valid';

    return {
      ...row,
      reviewStatus,
      issues,
      warnings: issues.filter((i) => i.level === 'warning').map((i) => i.message),
      isDuplicateInFile,
      isDuplicateInDb,
      existingItemId,
      existingQty,
    };
  });
}

export function parseSpecsString(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  raw.split(/[;,]/).forEach((entry) => {
    const idx = entry.indexOf(':');
    if (idx > 0) {
      const k = entry.slice(0, idx).trim();
      const v = entry.slice(idx + 1).trim();
      if (k && v) out[k] = v;
    }
  });
  return out;
}

export const SAMPLE_CSV_TEMPLATE = `part_name,part_number,manufacturer,category,qty,unit_price,condition,specs
SKF 6204-2RS1 Deep Groove Bearing,SKF-6204-2RS1,SKF,Bearings,16,340,New,"Bore:20mm;OD:47mm;Seal:2RS1"
SKF 6205-2RS1 Deep Groove Ball Bearing,SKF-6205-2RS1,SKF,Bearings,8,420,New,"Bore:25mm;OD:52mm;Seal:2RS1"
Omron E2E-X2ME1 Proximity Sensor,E2E-X2ME1,Omron,Sensors,8,1180,New,"Thread:M8;Range:2mm;Output:NPN"
Festo QS-8 Push-in Fitting,QS-8-1/4,Festo,Pneumatics,-5,195,Unused Surplus,""
,3RT2024-1AP00,Siemens,Electrical,5,1690,Refurbished,"Coil:230V AC"
Fenner V-Belt B-52 Duplicate,FEN-B52,Fenner,Belts & Drives,10,365,New,"Profile:B"`;

export function downloadSampleExcel() {
  const wb = XLSX.read(SAMPLE_CSV_TEMPLATE, { type: 'string' });
  XLSX.writeFile(wb, 'sparepulse_inventory_template.xlsx');
}

export function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sparepulse_inventory_template.csv';
  a.click();
  URL.revokeObjectURL(url);
}
