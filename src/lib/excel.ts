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
  CARTON: "CARTON",
  CARTONS: "CARTON",
  CTN: "CARTON",
  CTNS: "CARTON",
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
  SQS: "SQS",
  SQ: "SQS",
  SQUARE: "SQS",
  SQUARES: "SQS",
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

const BULK_PACK_UNITS = new Set([
  "ROLL",
  "BOX",
  "CARTON",
  "PACK",
  "CASE",
  "BDL",
  "PAIL",
  "BAG",
]);

const NON_COLOR_TOKENS = new Set([
  "labor",
  "budget",
  "extra budget",
  "distribution",
  "civil",
  "google",
  "head",
  "jamb",
  "sill",
  "mullion",
  "do not use osi",
]);

export type ImportMode = "both" | "mbt" | "final";

export type ImportAlertFlag =
  | "attic_stock"
  | "mock_up"
  | "no_total_cost"
  | "in_lieu_of"
  | "credit"
  | "qty_anomaly";

export type IgnoredReason =
  | "breakdown_no_qty"
  | "budget_or_freight"
  | "zero_qty";

export interface ParsedImportRow {
  category: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  mbtQty: number | null;
  finalQty: number | null;
}

export interface ImportSourceRow {
  rowNumber: number;
  section: string;
  groupCode: string;
  rawDescription: string;
  rawColor: string;
  rawWallType: string;
  rawDetail: string;
  rawComments: string;
  msrmnt: number | null;
  msrmntUnit: string;
  qty: number | null;
  unit: string;
  unitCost: number | null;
  totalCost: number | null;
  flags: ImportAlertFlag[];
}

export interface ReviewImportItem {
  id: string;
  included: boolean;
  category: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  mbtQty: number | null;
  finalQty: number | null;
  flags: ImportAlertFlag[];
  section: string;
  notes: string[];
  sourceRows: ImportSourceRow[];
  isManual?: boolean;
}

export interface IgnoredImportRow {
  id: string;
  reason: IgnoredReason;
  suggestedCategory: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  sourceRow: ImportSourceRow;
}

export type SimilarityReason =
  | "suffix_variant"
  | "attic_or_special"
  | "similar_name";

export interface SimilarityGroup {
  id: string;
  itemIds: string[];
  confidence: number;
  reason: SimilarityReason;
  hasUnitMismatch: boolean;
  hasUncheckedItem: boolean;
}

export interface ParsedImportSession {
  fileName: string;
  detectedFormat: "takeoff" | "standard";
  groupLegend: Record<string, string>;
  items: ReviewImportItem[];
  ignored: IgnoredImportRow[];
  rawRowCount: number;
}

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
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
  if (cleaned.includes("hardie") || cleaned.includes("james hardie")) {
    return "James Hardie";
  }
  if (
    cleaned.includes("awb") ||
    cleaned.includes("avb") ||
    cleaned.includes("tyvek") ||
    cleaned.includes("wrap")
  ) {
    return "AWB";
  }
  if (cleaned.includes("certain")) return "CertainTeed";
  if (
    cleaned.includes("equip") ||
    cleaned.includes("fuel") ||
    cleaned.includes("lift") ||
    cleaned.includes("pump jack")
  ) {
    return "Equipment";
  }
  if (
    cleaned.includes("fast") ||
    cleaned.includes("nail") ||
    cleaned.includes("screw") ||
    cleaned.includes("cortex")
  ) {
    return "Fasteners";
  }
  if (cleaned.includes("fry") || cleaned.includes("reglet")) {
    return "Fry Reglet";
  }
  if (cleaned.includes("nichiha")) return "Nichiha";
  if (
    cleaned.includes("wood") ||
    cleaned.includes("lumber") ||
    cleaned.includes("ply") ||
    cleaned.includes("furring") ||
    cleaned.includes("blocking") ||
    cleaned.includes("strapping")
  ) {
    return "Wood";
  }
  return "Other";
}

export function parseNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const raw = String(value).trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (cleaned === "-" || cleaned === "—") return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function roundQty(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeHeaderKey(value: unknown): string {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[_\s/-]+/g, "");
}

function toTitleCaseColor(raw: string): string {
  const cleaned = normalizeText(raw);
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (lower === "cobble stone" || lower === "cobblestone") return "Cobblestone";
  if (lower === "rich expresso" || lower === "rich espresso") {
    return "Rich Espresso";
  }
  return cleaned
    .split(" ")
    .map((word) =>
      word.length > 0 ? word[0].toUpperCase() + word.slice(1).toLowerCase() : ""
    )
    .join(" ");
}

export function normalizeFinishForKey(finish: string): string {
  const lower = normalizeText(finish).toLowerCase();
  if (!lower) return "";
  if (lower === "cobble stone" || lower === "cobblestone") return "cobblestone";
  if (lower === "rich expresso" || lower === "rich espresso") {
    return "rich espresso";
  }
  return lower.replace(/\s+/g, " ");
}

function extractColorAndNote(
  rawColor: string,
  rawWallType: string
): { finish: string; note: string | null } {
  const cleanedColor = normalizeText(rawColor);
  const cleanedWall = normalizeText(rawWallType);

  if (!cleanedColor) {
    return { finish: "", note: null };
  }

  const lower = cleanedColor.toLowerCase();
  if (
    NON_COLOR_TOKENS.has(lower) ||
    /pcs\s*\/\s*sqs/i.test(lower) ||
    /above\s+roof/i.test(lower) ||
    /wall\s+type/i.test(lower)
  ) {
    return { finish: "", note: cleanedColor };
  }

  if (lower === "architectural" && cleanedWall.toLowerCase() === "primed") {
    return { finish: "Architectural / Primed", note: null };
  }

  return { finish: toTitleCaseColor(cleanedColor), note: null };
}

function inferTakeoffCategory(
  description: string,
  section: string,
  groupCode: string,
  groupLegend: Record<string, string>
): MaterialCategory {
  const desc = description.toLowerCase();
  const sec = section.toLowerCase();

  // 1. Equipment
  if (
    sec.includes("equipment") ||
    desc.includes("equipment rental") ||
    desc.includes("additional equipment") ||
    desc.includes("pump jack") ||
    desc.includes("boom lift")
  ) {
    return "Equipment";
  }

  // 2. Fasteners (prioritize explicit fasteners/nails/screws)
  if (
    desc.startsWith("fastener") ||
    desc.includes("fasteners") ||
    desc.includes(" nail") ||
    desc.includes("nails") ||
    desc.includes("screw") ||
    desc.includes("cortex")
  ) {
    return "Fasteners";
  }

  // 3. AWB / Flashing / Tyvek / DuPont
  if (
    desc.includes("tyvek") ||
    desc.includes("commercialwrap") ||
    desc.includes("straightflash") ||
    desc.includes("flexwrap") ||
    desc.includes("flashing tape") ||
    desc.includes("dupont") ||
    (sec.includes("awb") && !desc.includes("equipment") && !desc.includes("fastener"))
  ) {
    return "AWB";
  }

  // 4. Wood / Strapping / Furring / Blocking
  if (
    desc.includes("pt blocking") ||
    desc.includes("pt furring") ||
    desc.includes("wood blocking") ||
    desc.includes("wood furring") ||
    desc.includes("frt wood") ||
    desc.includes("lumber") ||
    desc.includes("plywood") ||
    (sec.includes("strapping") && !desc.includes("fastener"))
  ) {
    return "Wood";
  }

  // 5. Fry Reglet
  if (desc.includes("fry reglet")) {
    return "Fry Reglet";
  }

  // 6. Product brand directly in description
  if (
    desc.includes("hardie") ||
    desc.includes("jh ") ||
    desc.startsWith("jh-") ||
    desc.startsWith("fc panel") ||
    desc.startsWith("fc lap")
  ) {
    return "James Hardie";
  }
  if (desc.includes("nichiha")) {
    return "Nichiha";
  }
  if (
    desc.includes("certainteed") ||
    desc.includes("vinyl lap") ||
    desc.includes("vinyl inside") ||
    desc.includes("vinyl starter")
  ) {
    return "CertainTeed";
  }

  // 7. Generic cross-group accessories (keep consistent across GRP 1/2/3 so duplicates merge!)
  if (
    desc.includes("profile #") ||
    desc.includes("adseal") ||
    desc.includes("adfast") ||
    desc.includes("backer rod") ||
    desc.includes("masterseal") ||
    desc.includes("trim coil") ||
    desc.includes("azek") ||
    desc.includes("cor-a-vent") ||
    desc.includes("ez.60") ||
    desc.includes("insect screen") ||
    desc.includes("touch up") ||
    desc.includes("bear skin") ||
    desc.includes("budget for")
  ) {
    return "Other";
  }

  // 8. Fallback to GRP legend (GRP 1 = James Hardie, etc.)
  if (groupCode && groupLegend[groupCode]) {
    return normalizeCategory(groupLegend[groupCode]);
  }

  return "Other";
}

function isSectionHeaderRow(
  desc: string,
  grp: string,
  msrmnt: number | null,
  qty: number | null,
  unitCost: number | null,
  totalCost: number | null
): boolean {
  if (!desc) return false;
  if (msrmnt !== null || qty !== null || unitCost !== null || totalCost !== null) {
    return false;
  }
  if (grp && grp.toUpperCase() !== "OK") return false;

  const upperKnown = [
    "SIDING MATERIAL",
    "TRIM & ACCESSORIES",
    "FLASHING / CAULKING / FASTENERS",
    "AWB",
    "AVB",
    "INSULATION",
    "STRAPPING",
    "SUBFRAME",
    "BACKER ROD",
    "WINDOWS & FASTENERS",
    "DECKING",
    "EQUIPMENT",
    "SOFFIT",
    "ROOFING",
    "LABOR",
    "MISCELLANEOUS",
  ];
  const upperDesc = desc.toUpperCase();
  if (upperKnown.some((prefix) => upperDesc.startsWith(prefix))) {
    return true;
  }

  // Generic all-caps heading without numbers/dimensions
  const letters = desc.replace(/[^a-zA-Z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase() && !/\d/.test(desc)) {
    return true;
  }
  return false;
}

function isFooterSummaryRow(desc: string): boolean {
  const upper = desc.toUpperCase();
  return (
    upper === "INFORMATION" ||
    upper === "TOTAL MATERIAL COST" ||
    upper === "WITH TAX" ||
    upper === "SAFTY NET" ||
    upper === "SAFETY NET" ||
    upper === "EQUIPMENT / FUEL"
  );
}

function detectRowFlags(
  row: Omit<ImportSourceRow, "flags">,
  hasTotalCostCol: boolean
): ImportAlertFlag[] {
  const flags: ImportAlertFlag[] = [];
  const combined = `${row.rawDescription} ${row.rawDetail} ${row.rawComments}`.toLowerCase();

  if (/attic\s*stock/i.test(combined)) {
    flags.push("attic_stock");
  }
  if (/mock\s*-?\s*up/i.test(combined)) {
    flags.push("mock_up");
  }
  if (/\bin\s+lieu\s+of\b/i.test(combined)) {
    flags.push("in_lieu_of");
  }
  if (/\bcredit\b/i.test(row.rawDescription.toLowerCase())) {
    flags.push("credit");
  }
  if (hasTotalCostCol && (row.totalCost === null || row.totalCost <= 0)) {
    flags.push("no_total_cost");
  }

  // Catch glaring spreadsheet formula errors (e.g., 20,519 ROLLS for 19,177 LF = $2.25M!)
  const bulkExceedsLinear =
    row.qty !== null &&
    row.msrmnt !== null &&
    row.msrmnt > 100 &&
    BULK_PACK_UNITS.has(row.unit) &&
    (row.msrmntUnit === "LF" || row.msrmntUnit === "SF") &&
    row.qty >= row.msrmnt;

  const extremeLineTotal =
    row.totalCost !== null &&
    row.totalCost >= 500_000 &&
    BULK_PACK_UNITS.has(row.unit);

  if (bulkExceedsLinear || extremeLineTotal) {
    flags.push("qty_anomaly");
  }

  return flags;
}

interface TakeoffColumnMap {
  headerRowIndex: number;
  grpCol: number;
  descCol: number;
  msrmntCol: number;
  msrmntUnitCol: number;
  qtyCol: number;
  qtyUnitCol: number;
  unitCostCol: number;
  totalCostCol: number;
  colorCol: number;
  wallTypeCol: number;
  detailCol: number;
  commentsCol: number;
}

function detectTakeoffColumns(matrix: unknown[][]): TakeoffColumnMap | null {
  const scanLimit = Math.min(matrix.length, 40);

  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const normalized = row.map((cell) => normalizeHeaderKey(cell));
    const descCol = normalized.findIndex(
      (h) =>
        h === "itemdescription" ||
        h === "materialdescription" ||
        h === "description"
    );
    if (descCol === -1) continue;

    const msrmntCol = normalized.findIndex(
      (h) => h === "msrmnt" || h === "measurement"
    );
    const qtyCol = normalized.findIndex(
      (h) => h === "qty" || h === "quantity" || h === "orderqty"
    );
    const unitCostCol = normalized.findIndex(
      (h) => h === "unitcost" || h === "unitprice"
    );
    const totalCostCol = normalized.findIndex(
      (h) => h === "totalcost" || h === "extcost" || h === "extendedcost"
    );

    const hasTakeoffSignature =
      msrmntCol !== -1 ||
      (unitCostCol !== -1 && totalCostCol !== -1) ||
      normalized.includes("waste") ||
      normalized.includes("walltype");

    if (!hasTakeoffSignature || qtyCol === -1) continue;

    const grpCol = normalized.findIndex((h) => h === "grp" || h === "group");
    const colorCol = normalized.findIndex(
      (h) => h === "color" || h === "colour" || h === "finish"
    );
    const wallTypeCol = normalized.findIndex((h) => h === "walltype");
    const detailCol = normalized.findIndex(
      (h) => h === "detailplan" || h === "detail" || h === "plan"
    );
    const commentsCol = normalized.findIndex(
      (h) => h === "comments" || h === "comment" || h === "notes"
    );

    // Find UNIT TYP / UNIT columns by position relative to MSRMNT and QTY
    const unitCols: number[] = [];
    normalized.forEach((h, idx) => {
      if (
        h === "unittyp" ||
        h === "unittype" ||
        h === "unit" ||
        h === "uom" ||
        h === "units"
      ) {
        unitCols.push(idx);
      }
    });

    const qtyUnitCol =
      unitCols.find((idx) => idx > qtyCol) ??
      (unitCols.length > 1 ? unitCols[1] : unitCols[0] ?? -1);
    const msrmntUnitCol =
      msrmntCol !== -1
        ? unitCols.find((idx) => idx > msrmntCol && idx < qtyCol) ?? -1
        : -1;

    return {
      headerRowIndex: r,
      grpCol,
      descCol,
      msrmntCol,
      msrmntUnitCol,
      qtyCol,
      qtyUnitCol,
      unitCostCol,
      totalCostCol,
      colorCol,
      wallTypeCol,
      detailCol,
      commentsCol,
    };
  }

  return null;
}

function extractGroupLegend(
  matrix: unknown[][],
  headerRowIndex: number
): Record<string, string> {
  const legend: Record<string, string> = {};
  for (let r = 0; r < headerRowIndex; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length - 1; c++) {
      const cell = normalizeText(row[c]);
      const match = /^GRP\s*(\d+)$/i.exec(cell);
      if (match) {
        const brand = normalizeText(row[c + 1]).replace(/[®™]/g, "").trim();
        if (brand && !/^alternate/i.test(brand)) {
          legend[match[1]] = brand;
        }
      }
    }
  }
  return legend;
}

function buildReviewItemsFromSourceRows(
  validRows: Array<{
    category: MaterialCategory;
    material: string;
    finish: string;
    unit: string;
    note: string | null;
    sourceRow: ImportSourceRow;
  }>,
  mode: ImportMode
): ReviewImportItem[] {
  const buckets = new Map<string, ReviewImportItem>();

  for (const entry of validRows) {
    const { sourceRow, category, material, finish, unit, note } = entry;
    const includedByDefault = sourceRow.flags.length === 0;
    const flagsKey = [...sourceRow.flags].sort().join(",");
    const key = [
      material.toLowerCase(),
      normalizeFinishForKey(finish),
      unit.toLowerCase(),
      includedByDefault ? "1" : "0",
      flagsKey,
    ].join("|||");

    const qty = sourceRow.qty ?? 0;
    const existing = buckets.get(key);

    if (existing) {
      if (mode === "final") {
        existing.finalQty = roundQty((existing.finalQty ?? 0) + qty);
      } else {
        existing.mbtQty = roundQty((existing.mbtQty ?? 0) + qty);
      }
      existing.sourceRows.push(sourceRow);
      if (note && !existing.notes.includes(note)) {
        existing.notes.push(note);
      }
      if (
        sourceRow.rawComments &&
        !sourceRow.rawComments.toLowerCase().includes("round up") &&
        existing.notes.length < 3 &&
        !existing.notes.includes(sourceRow.rawComments)
      ) {
        existing.notes.push(sourceRow.rawComments);
      }
    } else {
      const notes: string[] = [];
      if (note) notes.push(note);
      if (
        sourceRow.rawComments &&
        !sourceRow.rawComments.toLowerCase().includes("round up")
      ) {
        notes.push(sourceRow.rawComments);
      }

      const item: ReviewImportItem = {
        id: `imp_${sourceRow.rowNumber}_${buckets.size + 1}`,
        included: includedByDefault,
        category,
        material,
        finish,
        unit,
        mbtQty: mode === "final" ? null : roundQty(qty),
        finalQty: mode === "final" ? roundQty(qty) : null,
        flags: [...sourceRow.flags],
        section: sourceRow.section,
        notes,
        sourceRows: [sourceRow],
      };
      buckets.set(key, item);
    }
  }

  return Array.from(buckets.values());
}

function parseTakeoffMatrix(
  matrix: unknown[][],
  cols: TakeoffColumnMap,
  fileName: string,
  mode: ImportMode
): ParsedImportSession {
  const groupLegend = extractGroupLegend(matrix, cols.headerRowIndex);
  const validRows: Array<{
    category: MaterialCategory;
    material: string;
    finish: string;
    unit: string;
    note: string | null;
    sourceRow: ImportSourceRow;
  }> = [];
  const ignored: IgnoredImportRow[] = [];

  let currentSection = "";
  const hasTotalCostCol = cols.totalCostCol !== -1;

  for (let r = cols.headerRowIndex + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const desc = normalizeText(row[cols.descCol]);
    if (!desc) continue;

    if (isFooterSummaryRow(desc)) {
      break;
    }

    const grp = cols.grpCol !== -1 ? normalizeText(row[cols.grpCol]) : "";
    const msrmnt =
      cols.msrmntCol !== -1 ? parseNullableNumber(row[cols.msrmntCol]) : null;
    const msrmntUnit =
      cols.msrmntUnitCol !== -1 ? normalizeUnit(row[cols.msrmntUnitCol]) : "";
    const qty =
      cols.qtyCol !== -1 ? parseNullableNumber(row[cols.qtyCol]) : null;
    const unit =
      cols.qtyUnitCol !== -1 ? normalizeUnit(row[cols.qtyUnitCol]) : "";
    const unitCost =
      cols.unitCostCol !== -1
        ? parseNullableNumber(row[cols.unitCostCol])
        : null;
    const totalCost =
      cols.totalCostCol !== -1
        ? parseNullableNumber(row[cols.totalCostCol])
        : null;
    const rawColor =
      cols.colorCol !== -1 ? normalizeText(row[cols.colorCol]) : "";
    const rawWallType =
      cols.wallTypeCol !== -1 ? normalizeText(row[cols.wallTypeCol]) : "";
    const rawDetail =
      cols.detailCol !== -1 ? normalizeText(row[cols.detailCol]) : "";
    const rawComments =
      cols.commentsCol !== -1 ? normalizeText(row[cols.commentsCol]) : "";

    if (
      isSectionHeaderRow(desc, grp, msrmnt, qty, unitCost, totalCost)
    ) {
      currentSection = desc;
      continue;
    }

    if (desc.toUpperCase() === "TOTAL") continue;

    const category = inferTakeoffCategory(desc, currentSection, grp, groupLegend);
    const { finish, note } = extractColorAndNote(rawColor, rawWallType);

    const baseSourceRow: Omit<ImportSourceRow, "flags"> = {
      rowNumber: r + 1,
      section: currentSection,
      groupCode: grp,
      rawDescription: desc,
      rawColor,
      rawWallType,
      rawDetail,
      rawComments,
      msrmnt,
      msrmntUnit,
      qty,
      unit: unit || msrmntUnit,
      unitCost,
      totalCost,
    };

    const flags = detectRowFlags(baseSourceRow, hasTotalCostCol);
    const sourceRow: ImportSourceRow = { ...baseSourceRow, flags };

    // Rows without usable QTY go into the Ignored / Rescuable list
    if (qty === null) {
      const reason: IgnoredReason =
        msrmnt !== null ? "breakdown_no_qty" : "budget_or_freight";
      ignored.push({
        id: `ign_${r + 1}`,
        reason,
        suggestedCategory: category,
        material: desc,
        finish,
        unit: unit || msrmntUnit || "EA",
        sourceRow,
      });
      continue;
    }

    if (qty <= 0) {
      ignored.push({
        id: `ign_${r + 1}`,
        reason: "zero_qty",
        suggestedCategory: category,
        material: desc,
        finish,
        unit: unit || msrmntUnit || "EA",
        sourceRow,
      });
      continue;
    }

    validRows.push({
      category,
      material: desc,
      finish,
      unit,
      note,
      sourceRow,
    });
  }

  const items = buildReviewItemsFromSourceRows(validRows, mode);

  return {
    fileName,
    detectedFormat: "takeoff",
    groupLegend,
    items,
    ignored,
    rawRowCount: matrix.length,
  };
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

function parseStandardWorksheet(
  worksheet: XLSX.WorkSheet,
  fileName: string,
  mode: ImportMode
): ParsedImportSession {
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: "",
  });

  const items: ReviewImportItem[] = [];
  let rowIndex = 1;

  for (const row of rawRows) {
    rowIndex += 1;
    const material = normalizeText(
      findColumnValue(row, [
        "material",
        "item",
        "description",
        "itemdescription",
        "product",
        "name",
      ])
    );
    if (!material) continue;

    const category = normalizeCategory(
      findColumnValue(row, ["category", "cat", "group", "manufacturer", "brand"])
    );
    const finish = normalizeText(
      findColumnValue(row, ["finish", "color", "spec", "profile", "size"])
    );
    const unit = normalizeUnit(
      findColumnValue(row, ["unit", "uom", "units", "measure", "unittyp"])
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

    const sourceRow: ImportSourceRow = {
      rowNumber: rowIndex,
      section: "",
      groupCode: "",
      rawDescription: material,
      rawColor: finish,
      rawWallType: "",
      rawDetail: "",
      rawComments: "",
      msrmnt: null,
      msrmntUnit: "",
      qty: mode === "final" ? finalQty : mbtQty ?? finalQty,
      unit,
      unitCost: null,
      totalCost: null,
      flags: [],
    };

    items.push({
      id: `std_${rowIndex}_${items.length + 1}`,
      included: true,
      category,
      material,
      finish,
      unit,
      mbtQty,
      finalQty,
      flags: [],
      section: "",
      notes: [],
      sourceRows: [sourceRow],
    });
  }

  return {
    fileName,
    detectedFormat: "standard",
    groupLegend: {},
    items,
    ignored: [],
    rawRowCount: rawRows.length,
  };
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  mode: ImportMode
): ParsedImportSession {
  const isCsv = fileName.toLowerCase().endsWith(".csv");
  const workbook = isCsv
    ? XLSX.read(
        new TextDecoder("utf-8").decode(
          buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
        ),
        { type: "string" }
      )
    : XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      fileName,
      detectedFormat: "standard",
      groupLegend: {},
      items: [],
      ignored: [],
      rawRowCount: 0,
    };
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    raw: true,
  });

  const takeoffCols = detectTakeoffColumns(matrix);
  if (takeoffCols) {
    return parseTakeoffMatrix(matrix, takeoffCols, fileName, mode);
  }

  return parseStandardWorksheet(worksheet, fileName, mode);
}

export async function parseImportSession(
  file: File,
  mode: ImportMode
): Promise<ParsedImportSession> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name, mode);
}

/**
 * Legacy helper kept for backwards compatibility; now automatically supports
 * Material Takeoff CSVs as well as standard spreadsheets.
 */
export async function parseSpreadsheetFile(
  file: File,
  mode: ImportMode
): Promise<ParsedImportRow[]> {
  const session = await parseImportSession(file, mode);
  return reviewItemsToParsedRows(session.items);
}

export function reviewItemsToParsedRows(
  items: ReviewImportItem[]
): ParsedImportRow[] {
  return items
    .filter((item) => item.included && item.material.trim().length > 0)
    .map((item) => ({
      category: item.category,
      material: normalizeText(item.material),
      finish: normalizeText(item.finish),
      unit: normalizeUnit(item.unit),
      mbtQty: item.mbtQty,
      finalQty: item.finalQty,
    }));
}

/**
 * Switches single-column Takeoff items cleanly between MBT Qty and Final Qty modes
 * without losing user edits or merges.
 */
export function switchTakeoffItemsMode(
  items: ReviewImportItem[],
  nextMode: ImportMode
): ReviewImportItem[] {
  return items.map((item) => {
    const qty = item.mbtQty ?? item.finalQty;
    if (nextMode === "final") {
      return { ...item, mbtQty: null, finalQty: qty };
    }
    if (nextMode === "mbt") {
      return { ...item, mbtQty: qty, finalQty: null };
    }
    return { ...item, mbtQty: qty, finalQty: item.finalQty };
  });
}

// ============================================================================
// Similarity Detection Engine (Deterministic + Domain Safety Guards)
// ============================================================================

const STOP_WORDS = new Set([
  "for",
  "on",
  "of",
  "in",
  "the",
  "and",
  "at",
  "to",
  "with",
  "per",
  "w",
  "sqs",
  "lf",
  "sf",
  "ea",
  "pcs",
  "box",
  "roll",
  "rolls",
  "pack",
  "packs",
  "carton",
  "smooth",
  "cp",
  "panel",
  "panels",
  "trim",
]);

function canonicalMaterialBase(material: string): string {
  return material
    .toLowerCase()
    .replace(/[®™]/g, "")
    .replace(/\[[^\]]*per\s*(lf|sqs|sf)[^\]]*\]/gi, "")
    .replace(/\([^)]*per\s*(lf|sqs|sf)[^)]*\)/gi, "")
    .replace(/\bper\s*(lf|sqs|sf)\b/gi, "")
    .replace(/[^a-z0-9"'./#\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDimensionGuards(material: string): string[] {
  const lower = material.toLowerCase().replace(/[®™]/g, "");
  const guards = new Set<string>();

  // Profile numbers: Profile #1, Profile #2, etc.
  for (const m of lower.matchAll(/profile\s*#?\s*(\d+)/g)) {
    guards.add(`profile:${m[1]}`);
  }

  // Lumber / Trim cross-section dimensions: 4/4x6x12, 5/4x4x12, 1x4x12, 2x4x12, 4x8
  for (const m of lower.matchAll(/\b(\d+(?:\/\d+)?\s*x\s*\d+(?:\/\d+)?(?:\s*x\s*\d+(?:\/\d+)?)?)\b/g)) {
    guards.add(`dim:${m[1].replace(/\s+/g, "")}`);
  }

  // Metric mm sizes (10mm, 16mm)
  for (const m of lower.matchAll(/\b(\d+)\s*mm\b/g)) {
    guards.add(`mm:${m[1]}`);
  }

  // Tape / flashing inch widths like 3" x 164', 4" x 75', 6" x 75', 9" x 125', 12" x 75'
  for (const m of lower.matchAll(/\b(\d+(?:-\d+\/\d+)?)\s*"\s*x\s*(\d+)/g)) {
    guards.add(`roll:${m[1]}x${m[2]}`);
  }

  // Double exposure sizes like Double 4", Double 4-1/2"
  for (const m of lower.matchAll(/double\s+(\d+(?:-\d+\/\d+)?)/g)) {
    guards.add(`exp:${m[1]}`);
  }

  // Distinct SKU / part codes (e.g., H1, H8, H10, IC1, OC3, OC25, V2, T2, FA700, FS1010, FHK1015R, FH1015R, JEL-778, 1818, 3030)
  for (const m of lower.matchAll(/\b(h1|h8|h10|ic1|oc3|oc25|v2|t2|fa700|fs1010|fhk1015r|fh1015r|ftd4788|mtcf-cus|mtoc-cus|jel-778|ez\.60|ss-112|3030|1818)\b/g)) {
    guards.add(`sku:${m[1]}`);
  }

  // Special wood treatments (never mix Borate or FRT with standard PT)
  if (/\bborate\b/.test(lower)) guards.add("treat:borate");
  if (/\bfrt\b/.test(lower)) guards.add("treat:frt");
  if (/\bpt\b/.test(lower) && !/\bborate\b/.test(lower) && !/\bfrt\b/.test(lower)) {
    guards.add("treat:pt_std");
  }

  return Array.from(guards);
}

function hasConflictingGuards(a: string[], b: string[]): boolean {
  const byPrefix = (list: string[]) => {
    const map = new Map<string, Set<string>>();
    for (const token of list) {
      const [prefix, val] = token.split(":");
      if (!map.has(prefix)) map.set(prefix, new Set());
      map.get(prefix)!.add(val);
    }
    return map;
  };

  const mapA = byPrefix(a);
  const mapB = byPrefix(b);

  // Treatment must match strictly if either specifies one
  const treatA = mapA.get("treat");
  const treatB = mapB.get("treat");
  if (treatA || treatB) {
    const sA = treatA ? Array.from(treatA).sort().join(",") : "";
    const sB = treatB ? Array.from(treatB).sort().join(",") : "";
    if (sA !== sB) return true;
  }

  // Any shared guard prefix with disjoint values is a conflict
  for (const prefix of ["profile", "dim", "mm", "roll", "exp", "sku"]) {
    const setA = mapA.get(prefix);
    const setB = mapB.get(prefix);
    if (setA && setB) {
      const same =
        setA.size === setB.size &&
        Array.from(setA).every((v) => setB.has(v));
      if (!same) return true;
    }
  }

  return false;
}

function tokenizeForSimilarity(material: string): Set<string> {
  const canonical = canonicalMaterialBase(material)
    .replace(/["'.,()[\]:|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = canonical
    .split(" ")
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return new Set(tokens);
}

function diceCoefficient(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const token of a) {
    if (b.has(token)) overlap += 1;
  }
  return (2 * overlap) / (a.size + b.size);
}

export function detectSimilarGroups(
  items: ReviewImportItem[]
): SimilarityGroup[] {
  const n = items.length;
  if (n < 2) return [];

  const canonicals = items.map((it) => canonicalMaterialBase(it.material));
  const finishes = items.map((it) => normalizeFinishForKey(it.finish));
  const guards = items.map((it) => extractDimensionGuards(it.material));
  const tokenSets = items.map((it) => tokenizeForSimilarity(it.material));

  const parent = items.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  interface EdgeMeta {
    confidence: number;
    reason: SimilarityReason;
  }
  const pairEdges: Array<{ i: number; j: number; meta: EdgeMeta }> = [];

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const A = items[i];
      const B = items[j];

      // Never suggest auto-summing anomalous/broken quantities or incompatible units
      if (A.flags.includes("qty_anomaly") || B.flags.includes("qty_anomaly")) {
        continue;
      }
      if (A.flags.includes("mock_up") || B.flags.includes("mock_up")) {
        continue;
      }
      if (A.unit !== B.unit) continue;

      // Require matching normalized finish so empty-finish rows never bridge distinct colors
      const fA = finishes[i];
      const fB = finishes[j];
      if (fA !== fB) continue;

      // Never suggest merging conflicting dimensions, profile numbers, SKUs, or wood treatments
      if (hasConflictingGuards(guards[i], guards[j])) continue;

      const sameCanonical =
        canonicals[i].length > 3 && canonicals[i] === canonicals[j];

      if (sameCanonical) {
        const oneIsSpecial =
          A.flags.includes("attic_stock") !== B.flags.includes("attic_stock");
        pairEdges.push({
          i,
          j,
          meta: {
            confidence: oneIsSpecial ? 95 : 98,
            reason: oneIsSpecial ? "attic_or_special" : "suffix_variant",
          },
        });
        union(i, j);
        continue;
      }

      // Token similarity check (only when categories are compatible)
      if (
        A.category !== B.category &&
        A.category !== "Other" &&
        B.category !== "Other"
      ) {
        continue;
      }

      const score = diceCoefficient(tokenSets[i], tokenSets[j]);
      if (score >= 0.65) {
        pairEdges.push({
          i,
          j,
          meta: {
            confidence: Math.min(94, Math.round(score * 100)),
            reason: "similar_name",
          },
        });
        union(i, j);
      }
    }
  }

  const clusters = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root)!.push(i);
  }

  const groups: SimilarityGroup[] = [];
  for (const [root, indices] of clusters.entries()) {
    if (indices.length < 2) continue;

    const clusterEdges = pairEdges.filter(
      (e) => find(e.i) === root
    );
    const maxConf = clusterEdges.reduce(
      (acc, e) => Math.max(acc, e.meta.confidence),
      75
    );
    const bestReason: SimilarityReason =
      clusterEdges.find((e) => e.meta.reason === "suffix_variant")?.meta
        .reason ??
      clusterEdges.find((e) => e.meta.reason === "attic_or_special")?.meta
        .reason ??
      "similar_name";

    const clusterItems = indices.map((idx) => items[idx]);
    const uniqueUnits = new Set(clusterItems.map((it) => it.unit || ""));
    const hasUnitMismatch = uniqueUnits.size > 1;
    const hasUncheckedItem = clusterItems.some((it) => !it.included);

    groups.push({
      id: `sim_${clusterItems.map((it) => it.id).join("_")}`,
      itemIds: clusterItems.map((it) => it.id),
      confidence: maxConf,
      reason: bestReason,
      hasUnitMismatch,
      hasUncheckedItem,
    });
  }

  return groups.sort((a, b) => b.confidence - a.confidence);
}

// ============================================================================
// Review Page Actions: Merge, Split, Rescue
// ============================================================================

export function mergeReviewItems(
  items: ReviewImportItem[],
  targetIds: string[],
  options?: {
    material?: string;
    category?: MaterialCategory;
    finish?: string;
    unit?: string;
    sumQuantities?: boolean;
    included?: boolean;
  }
): ReviewImportItem[] {
  const idSet = new Set(targetIds);
  const targets = items.filter((it) => idSet.has(it.id));
  if (targets.length < 2) return items;

  // Pick primary item (prefer included item without flags, then first item)
  const primary =
    targets.find((it) => it.included && it.flags.length === 0) ??
    targets.find((it) => it.included) ??
    targets[0];

  const sumQuantities = options?.sumQuantities ?? true;

  const combineQty = (
    selector: (it: ReviewImportItem) => number | null
  ): number | null => {
    if (!sumQuantities) return selector(primary);
    const vals = targets
      .map(selector)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (vals.length === 0) return null;
    return roundQty(vals.reduce((acc, v) => acc + v, 0));
  };

  const mergedFlags = Array.from(
    new Set(
      targets.flatMap((it) =>
        // If merging an unchecked no_total_cost item into a valid priced item, drop no_total_cost
        primary.flags.length === 0 && it.flags.length === 1 && it.flags[0] === "no_total_cost"
          ? []
          : it.flags
      )
    )
  );

  const mergedNotes = Array.from(
    new Set(targets.flatMap((it) => it.notes))
  ).slice(0, 5);

  const mergedItem: ReviewImportItem = {
    id: `mrg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    included: options?.included ?? true,
    category: options?.category ?? primary.category,
    material: normalizeText(options?.material ?? primary.material),
    finish: normalizeText(
      options?.finish ??
        (primary.finish || targets.find((t) => t.finish)?.finish || "")
    ),
    unit: normalizeUnit(options?.unit ?? primary.unit),
    mbtQty: combineQty((it) => it.mbtQty),
    finalQty: combineQty((it) => it.finalQty),
    flags: mergedFlags,
    section: primary.section,
    notes: mergedNotes,
    sourceRows: targets.flatMap((it) => it.sourceRows),
  };

  const firstIndex = items.findIndex((it) => idSet.has(it.id));
  const remaining = items.filter((it) => !idSet.has(it.id));
  remaining.splice(firstIndex, 0, mergedItem);
  return remaining;
}

export function splitReviewItem(
  items: ReviewImportItem[],
  itemId: string,
  mode: ImportMode
): ReviewImportItem[] {
  const idx = items.findIndex((it) => it.id === itemId);
  if (idx === -1) return items;

  const target = items[idx];
  if (target.sourceRows.length <= 1) return items;

  const expanded: ReviewImportItem[] = target.sourceRows.map((sr, subIdx) => {
    const qty = sr.qty ?? 0;
    const { finish, note } = extractColorAndNote(sr.rawColor, sr.rawWallType);
    const notes: string[] = [];
    if (note) notes.push(note);
    if (sr.rawComments && !sr.rawComments.toLowerCase().includes("round up")) {
      notes.push(sr.rawComments);
    }

    return {
      id: `${target.id}_split_${sr.rowNumber}_${subIdx}`,
      included: sr.flags.length === 0 ? target.included : false,
      category: target.category,
      material: sr.rawDescription || target.material,
      finish: finish || target.finish,
      unit: sr.unit || target.unit,
      mbtQty: mode === "final" ? null : roundQty(qty),
      finalQty: mode === "final" ? roundQty(qty) : null,
      flags: [...sr.flags],
      section: sr.section || target.section,
      notes,
      sourceRows: [sr],
    };
  });

  const next = [...items];
  next.splice(idx, 1, ...expanded);
  return next;
}

export function rescueIgnoredRow(
  ignoredRow: IgnoredImportRow,
  mode: ImportMode
): ReviewImportItem {
  const sr = ignoredRow.sourceRow;
  const fallbackQty = sr.qty && sr.qty > 0 ? sr.qty : sr.msrmnt ?? 1;
  return {
    id: `resc_${sr.rowNumber}_${Date.now().toString(36)}`,
    included: true,
    category: ignoredRow.suggestedCategory,
    material: ignoredRow.material,
    finish: ignoredRow.finish,
    unit: ignoredRow.unit || "EA",
    mbtQty: mode === "final" ? null : roundQty(fallbackQty),
    finalQty: mode === "final" ? roundQty(fallbackQty) : null,
    flags: [...sr.flags],
    section: sr.section,
    notes: sr.rawComments ? [sr.rawComments] : [],
    sourceRows: [sr],
  };
}

// ============================================================================
// Merge Confirmed Review Items into Project Materials
// ============================================================================

export function mergeImportedMaterials(
  existing: MaterialItem[],
  incoming: ParsedImportRow[],
  mode: ImportMode
): { merged: MaterialItem[]; updatedCount: number; addedCount: number } {
  const result = existing.map((item) => ({ ...item }));
  let updatedCount = 0;
  let addedCount = 0;

  const keyOf = (m: string, f: string, u: string) =>
    `${m.trim().toLowerCase()}|||${normalizeFinishForKey(f)}|||${normalizeUnit(u).toLowerCase()}`;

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
