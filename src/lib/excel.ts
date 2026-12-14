import * as XLSX from "xlsx";
import { MATERIAL_CATEGORIES, MaterialCategory, MaterialItem } from "./types";

const UNIT_MAP: Record<string, string> = {
  ROLL: "ROLL",
  ROLLS: "ROLL",
  RL: "ROLL",
  RLS: "ROLL",
  PACK: "PACK",
  PACKS: "PACK",
  PK: "PACK",
  PKS: "PACK",
  PKG: "PACK",
  PKGS: "PACK",
  BOX: "BOX",
  BOXES: "BOX",
  BX: "BOX",
  EA: "EA",
  EACH: "EA",
  PC: "EA",
  PCS: "EA",
  PIECE: "EA",
  PIECES: "EA",
  UNIT: "EA",
  UNITS: "EA",
  SHEET: "SHEET",
  SHEETS: "SHEET",
  SHT: "SHEET",
  SHTS: "SHEET",
  PANEL: "PANEL",
  PANELS: "PANEL",
  PNL: "PANEL",
  PNLS: "PANEL",
  BDL: "BDL",
  BDLS: "BDL",
  BUNDLE: "BDL",
  BUNDLES: "BDL",
  LF: "LF",
  LFT: "LF",
  "LIN FT": "LF",
  SF: "SF",
  SQFT: "SF",
  "SQ FT": "SF",
  GAL: "GAL",
  GALS: "GAL",
  GALLON: "GAL",
  GALLONS: "GAL",
  TUBE: "TUBE",
  TUBES: "TUBE",
  PAIL: "PAIL",
  PAILS: "PAIL",
  BUCKET: "PAIL",
  BUCKETS: "PAIL",
  BAG: "BAG",
  BAGS: "BAG",
  CASE: "CASE",
  CASES: "CASE",
  CS: "CASE",
  DAY: "DAY",
  DAYS: "DAY",
  WEEK: "WEEK",
  WEEKS: "WEEK",
  WK: "WEEK",
  WKS: "WEEK",
  MONTH: "MONTH",
  MONTHS: "MONTH",
  MO: "MONTH",
};

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim().replace(/\s+/g, " ");
}

export function normalizeUnit(value: unknown): string {
  const cleaned = normalizeText(value).toUpperCase().replace(/\.$/, "");
  if (!cleaned) return "";
  return UNIT_MAP[cleaned] ?? cleaned;
}

export function normalizeCategory(value: unknown): MaterialCategory {
  const cleaned = normalizeText(value).toLowerCase();
  if (!cleaned) return "Other";
  for (const cat of MATERIAL_CATEGORIES) {
    if (cat.toLowerCase() === cleaned) return cat;
  }
  if (cleaned.includes("hardie")) return "James Hardie";
  if (cleaned.includes("awb") || cleaned.includes("tyvek") || cleaned.includes("wrap"))
    return "AWB";
  if (cleaned.includes("certain")) return "CertainTeed";
  if (cleaned.includes("equip") || cleaned.includes("fuel") || cleaned.includes("lift"))
    return "Equipment";
  if (cleaned.includes("fast") || cleaned.includes("nail") || cleaned.includes("screw"))
    return "Fasteners";
  if (cleaned.includes("fry") || cleaned.includes("reglet") || cleaned.includes("trim"))
    return "Fry Reglet";
  if (cleaned.includes("nichiha")) return "Nichiha";
  if (cleaned.includes("wood") || cleaned.includes("lumber") || cleaned.includes("ply"))
    return "Wood";
  return "Other";
}

export function parseNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = String(value).trim().replace(/,/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export type ImportMode = "both" | "mbt" | "final";

export interface ParsedImportRow {
  category: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  mbtQty: number | null;
  finalQty: number | null;
}

function findColumnValue(
  row: Record<string, unknown>,
  candidates: string[]
): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const found = keys.find(
      (k) => k.trim().toLowerCase().replace(/[_\s-]+/g, "") === candidate
    );
    if (found !== undefined) return row[found];
  }
  return undefined;
}

export async function parseSpreadsheetFile(
  file: File,
  mode: ImportMode
): Promise<ParsedImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: "",
  });

  const parsed: ParsedImportRow[] = [];

  for (const row of rawRows) {
    const material = normalizeText(
      findColumnValue(row, ["material", "item", "description", "product", "name"])
    );
    if (!material) continue;

    const category = normalizeCategory(
      findColumnValue(row, ["category", "cat", "group", "manufacturer", "brand"])
    );
    const finish = normalizeText(
      findColumnValue(row, ["finish", "color", "spec", "profile", "size"])
    );
    const unit = normalizeUnit(
      findColumnValue(row, ["unit", "uom", "units", "measure"])
    );

    const genericQty = parseNullableNumber(
      findColumnValue(row, ["qty", "quantity", "amount", "count"])
    );
    const explicitMbt = parseNullableNumber(
      findColumnValue(row, ["mbtqty", "mbt", "budgetqty", "estimatedqty", "origqty"])
    );
    const explicitFinal = parseNullableNumber(
      findColumnValue(row, ["finalqty", "final", "takeoffqty", "fieldqty", "orderqty"])
    );

    let mbtQty: number | null = null;
    let finalQty: number | null = null;

    if (mode === "mbt") {
      mbtQty = explicitMbt ?? genericQty;
    } else if (mode === "final") {
      finalQty = explicitFinal ?? genericQty;
    } else {
      mbtQty = explicitMbt;
      finalQty = explicitFinal;
      if (mbtQty === null && finalQty === null && genericQty !== null) {
        mbtQty = genericQty;
      }
    }

    parsed.push({
      category,
      material,
      finish,
      unit,
      mbtQty,
      finalQty,
    });
  }

  return parsed;
}

export function mergeImportedMaterials(
  existing: MaterialItem[],
  incoming: ParsedImportRow[],
  mode: ImportMode
): { merged: MaterialItem[]; updatedCount: number; addedCount: number } {
  const result = existing.map((item) => ({ ...item }));
  let updatedCount = 0;
  let addedCount = 0;

  const keyOf = (m: string, f: string, u: string) =>
    `${m.trim().toLowerCase()}|||${f.trim().toLowerCase()}|||${u.trim().toLowerCase()}`;

  const indexByKey = new Map<string, number>();
  result.forEach((item, idx) => {
    indexByKey.set(keyOf(item.material, item.finish, item.unit), idx);
  });

  for (const row of incoming) {
    const key = keyOf(row.material, row.finish, row.unit);
    const existingIdx = indexByKey.get(key);

    if (existingIdx !== undefined) {
      const target = result[existingIdx];
      if (mode === "mbt" && row.mbtQty !== null) {
        target.mbtQty = row.mbtQty;
      } else if (mode === "final" && row.finalQty !== null) {
        target.finalQty = row.finalQty;
      } else if (mode === "both") {
        if (row.mbtQty !== null) target.mbtQty = row.mbtQty;
        if (row.finalQty !== null) target.finalQty = row.finalQty;
      }
      if (!target.unit && row.unit) target.unit = row.unit;
      updatedCount += 1;
    } else {
      const newItem: MaterialItem = {
        id: `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        category: row.category,
        material: row.material,
        finish: row.finish,
        unit: row.unit,
        mbtQty: row.mbtQty,
        finalQty: row.finalQty,
        sortOrder: result.length + 1,
      };
      indexByKey.set(key, result.length);
      result.push(newItem);
      addedCount += 1;
    }
  }

  return { merged: result, updatedCount, addedCount };
}

export function downloadExcelTemplate(): void {
  const sampleRows = [
    {
      Category: "James Hardie",
      Material: 'HardiePlank 8.25" Cedarmill',
      Finish: "Arctic White",
      Unit: "PCS",
      "MBT Qty": 420,
      "Final Qty": 435,
    },
    {
      Category: "AWB",
      Material: "Tyvek CommercialWrap 9x125",
      Finish: "Standard",
      Unit: "ROLLS",
      "MBT Qty": 18,
      "Final Qty": 18,
    },
    {
      Category: "Fasteners",
      Material: 'SS Ring Shank Siding Nails 2"',
      Finish: "304 Stainless",
      Unit: "BOXES",
      "MBT Qty": 25,
      "Final Qty": 22,
    },
    {
      Category: "Fry Reglet",
      Material: "Vertical Reveal Molding 1/2",
      Finish: "Clear Anodized",
      Unit: "PCS",
      "MBT Qty": 110,
      "Final Qty": 110,
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Material Check");
  XLSX.writeFile(wb, "material-control-hub-template.xlsx");
}
