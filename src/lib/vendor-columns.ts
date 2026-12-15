// =========================================================================
// 1. CONSOLIDATED SUMMARY TABLE COLUMN WIDTHS
// =========================================================================

export type VendorSummaryColumnKey =
  | "category"
  | "itemsQuoted"
  | "vendorsStatus"
  | "chosenVendor"
  | "materials"
  | "freight"
  | "categoryTotal"
  | "savings";

export type VendorSummaryColumnWidths = Record<VendorSummaryColumnKey, number>;

export interface ColumnBounds {
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
}

export const VENDOR_SUMMARY_ACTION_WIDTH = 104;
export const VENDOR_SUMMARY_STORAGE_KEY =
  "buildcore:vendor-comparison:summary-cols:v1";

export const VENDOR_SUMMARY_COLUMN_BOUNDS: Record<
  VendorSummaryColumnKey,
  ColumnBounds
> = {
  category: { defaultWidth: 195, minWidth: 145, maxWidth: 360 },
  itemsQuoted: { defaultWidth: 112, minWidth: 92, maxWidth: 180 },
  vendorsStatus: { defaultWidth: 148, minWidth: 116, maxWidth: 220 },
  chosenVendor: { defaultWidth: 235, minWidth: 165, maxWidth: 420 },
  materials: { defaultWidth: 124, minWidth: 104, maxWidth: 200 },
  freight: { defaultWidth: 110, minWidth: 92, maxWidth: 180 },
  categoryTotal: { defaultWidth: 132, minWidth: 110, maxWidth: 210 },
  savings: { defaultWidth: 134, minWidth: 110, maxWidth: 220 },
};

const SUMMARY_KEYS = Object.keys(
  VENDOR_SUMMARY_COLUMN_BOUNDS
) as VendorSummaryColumnKey[];

export function getDefaultVendorSummaryWidths(): VendorSummaryColumnWidths {
  return {
    category: VENDOR_SUMMARY_COLUMN_BOUNDS.category.defaultWidth,
    itemsQuoted: VENDOR_SUMMARY_COLUMN_BOUNDS.itemsQuoted.defaultWidth,
    vendorsStatus: VENDOR_SUMMARY_COLUMN_BOUNDS.vendorsStatus.defaultWidth,
    chosenVendor: VENDOR_SUMMARY_COLUMN_BOUNDS.chosenVendor.defaultWidth,
    materials: VENDOR_SUMMARY_COLUMN_BOUNDS.materials.defaultWidth,
    freight: VENDOR_SUMMARY_COLUMN_BOUNDS.freight.defaultWidth,
    categoryTotal: VENDOR_SUMMARY_COLUMN_BOUNDS.categoryTotal.defaultWidth,
    savings: VENDOR_SUMMARY_COLUMN_BOUNDS.savings.defaultWidth,
  };
}

export function clampVendorSummaryWidth(
  key: VendorSummaryColumnKey,
  raw: number
): number {
  const b = VENDOR_SUMMARY_COLUMN_BOUNDS[key];
  if (!Number.isFinite(raw)) return b.defaultWidth;
  return Math.round(Math.min(b.maxWidth, Math.max(b.minWidth, raw)));
}

export function sanitizeVendorSummaryWidths(
  input: unknown
): VendorSummaryColumnWidths {
  const defaults = getDefaultVendorSummaryWidths();
  if (!input || typeof input !== "object") return defaults;
  const rec = input as Record<string, unknown>;
  const next = { ...defaults };
  for (const key of SUMMARY_KEYS) {
    const val = rec[key];
    if (typeof val === "number" && Number.isFinite(val)) {
      next[key] = clampVendorSummaryWidth(key, val);
    }
  }
  return next;
}

export function hasCustomVendorSummaryWidths(
  widths: VendorSummaryColumnWidths
): boolean {
  const defaults = getDefaultVendorSummaryWidths();
  return SUMMARY_KEYS.some((k) => widths[k] !== defaults[k]);
}

export function getTotalVendorSummaryWidth(
  widths: VendorSummaryColumnWidths
): number {
  return (
    VENDOR_SUMMARY_ACTION_WIDTH +
    SUMMARY_KEYS.reduce((sum, k) => sum + widths[k], 0)
  );
}

export function loadVendorSummaryWidths(): VendorSummaryColumnWidths {
  if (typeof window === "undefined") return getDefaultVendorSummaryWidths();
  try {
    const raw = window.localStorage.getItem(VENDOR_SUMMARY_STORAGE_KEY);
    if (!raw) return getDefaultVendorSummaryWidths();
    return sanitizeVendorSummaryWidths(JSON.parse(raw));
  } catch {
    return getDefaultVendorSummaryWidths();
  }
}

export function persistVendorSummaryWidths(
  widths: VendorSummaryColumnWidths
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      VENDOR_SUMMARY_STORAGE_KEY,
      JSON.stringify(widths)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearVendorSummaryWidths(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(VENDOR_SUMMARY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// =========================================================================
// 2. CATEGORY COMPARISON MATRIX COLUMN WIDTHS (FIXED + PER-VENDOR PAIRS)
// =========================================================================

export type VendorMatrixFixedKey =
  | "quoteItem"
  | "unit"
  | "qty"
  | "lowestUnit"
  | "bestVendor";

export interface VendorSubColumnWidths {
  unitPrice: number;
  subtotal: number;
}

export interface VendorMatrixColumnWidths {
  fixed: Record<VendorMatrixFixedKey, number>;
  vendors: Record<string, VendorSubColumnWidths>;
}

export const VENDOR_MATRIX_STORAGE_KEY =
  "buildcore:vendor-comparison:matrix-cols:v1";

export const VENDOR_MATRIX_FIXED_BOUNDS: Record<
  VendorMatrixFixedKey,
  ColumnBounds
> = {
  quoteItem: { defaultWidth: 255, minWidth: 175, maxWidth: 520 },
  unit: { defaultWidth: 76, minWidth: 64, maxWidth: 140 },
  qty: { defaultWidth: 88, minWidth: 72, maxWidth: 160 },
  lowestUnit: { defaultWidth: 114, minWidth: 96, maxWidth: 190 },
  bestVendor: { defaultWidth: 170, minWidth: 125, maxWidth: 340 },
};

export const VENDOR_SUBCOL_BOUNDS: {
  unitPrice: ColumnBounds;
  subtotal: ColumnBounds;
} = {
  unitPrice: { defaultWidth: 124, minWidth: 102, maxWidth: 210 },
  subtotal: { defaultWidth: 140, minWidth: 114, maxWidth: 240 },
};

const MATRIX_FIXED_KEYS = Object.keys(
  VENDOR_MATRIX_FIXED_BOUNDS
) as VendorMatrixFixedKey[];

export function getDefaultVendorSubColumnWidths(): VendorSubColumnWidths {
  return {
    unitPrice: VENDOR_SUBCOL_BOUNDS.unitPrice.defaultWidth,
    subtotal: VENDOR_SUBCOL_BOUNDS.subtotal.defaultWidth,
  };
}

export function getDefaultVendorMatrixWidths(): VendorMatrixColumnWidths {
  return {
    fixed: {
      quoteItem: VENDOR_MATRIX_FIXED_BOUNDS.quoteItem.defaultWidth,
      unit: VENDOR_MATRIX_FIXED_BOUNDS.unit.defaultWidth,
      qty: VENDOR_MATRIX_FIXED_BOUNDS.qty.defaultWidth,
      lowestUnit: VENDOR_MATRIX_FIXED_BOUNDS.lowestUnit.defaultWidth,
      bestVendor: VENDOR_MATRIX_FIXED_BOUNDS.bestVendor.defaultWidth,
    },
    vendors: {},
  };
}

export function clampMatrixFixedWidth(
  key: VendorMatrixFixedKey,
  raw: number
): number {
  const b = VENDOR_MATRIX_FIXED_BOUNDS[key];
  if (!Number.isFinite(raw)) return b.defaultWidth;
  return Math.round(Math.min(b.maxWidth, Math.max(b.minWidth, raw)));
}

export function clampVendorSubColumnWidth(
  subKey: "unitPrice" | "subtotal",
  raw: number
): number {
  const b = VENDOR_SUBCOL_BOUNDS[subKey];
  if (!Number.isFinite(raw)) return b.defaultWidth;
  return Math.round(Math.min(b.maxWidth, Math.max(b.minWidth, raw)));
}

export function getVendorSubWidths(
  state: VendorMatrixColumnWidths,
  vendorId: string
): VendorSubColumnWidths {
  const entry = state.vendors[vendorId];
  if (!entry) return getDefaultVendorSubColumnWidths();
  return {
    unitPrice: clampVendorSubColumnWidth("unitPrice", entry.unitPrice),
    subtotal: clampVendorSubColumnWidth("subtotal", entry.subtotal),
  };
}

/**
 * Resizes an entire vendor column group (Unit Price + Subtotal) while
 * keeping both sub-columns strictly inside their safe min/max bounds.
 */
export function resizeVendorGroupWidths(
  start: VendorSubColumnWidths,
  deltaPx: number
): VendorSubColumnWidths {
  const half = Math.round(deltaPx / 2);
  const nextUnitPrice = clampVendorSubColumnWidth(
    "unitPrice",
    start.unitPrice + half
  );
  const appliedToUnit = nextUnitPrice - start.unitPrice;
  const remaining = deltaPx - appliedToUnit;
  const nextSubtotal = clampVendorSubColumnWidth(
    "subtotal",
    start.subtotal + remaining
  );
  return { unitPrice: nextUnitPrice, subtotal: nextSubtotal };
}

export function sanitizeVendorMatrixWidths(
  input: unknown
): VendorMatrixColumnWidths {
  const defaults = getDefaultVendorMatrixWidths();
  if (!input || typeof input !== "object") return defaults;
  const rec = input as Record<string, unknown>;

  const nextFixed = { ...defaults.fixed };
  if (rec.fixed && typeof rec.fixed === "object") {
    const fixedObj = rec.fixed as Record<string, unknown>;
    for (const key of MATRIX_FIXED_KEYS) {
      const val = fixedObj[key];
      if (typeof val === "number" && Number.isFinite(val)) {
        nextFixed[key] = clampMatrixFixedWidth(key, val);
      }
    }
  }

  const nextVendors: Record<string, VendorSubColumnWidths> = {};
  if (rec.vendors && typeof rec.vendors === "object") {
    const vendorsObj = rec.vendors as Record<string, unknown>;
    for (const [vendorId, rawSub] of Object.entries(vendorsObj)) {
      if (rawSub && typeof rawSub === "object") {
        const subObj = rawSub as Record<string, unknown>;
        const up =
          typeof subObj.unitPrice === "number"
            ? clampVendorSubColumnWidth("unitPrice", subObj.unitPrice)
            : VENDOR_SUBCOL_BOUNDS.unitPrice.defaultWidth;
        const st =
          typeof subObj.subtotal === "number"
            ? clampVendorSubColumnWidth("subtotal", subObj.subtotal)
            : VENDOR_SUBCOL_BOUNDS.subtotal.defaultWidth;
        nextVendors[vendorId] = { unitPrice: up, subtotal: st };
      }
    }
  }

  return { fixed: nextFixed, vendors: nextVendors };
}

export function hasCustomVendorMatrixWidths(
  widths: VendorMatrixColumnWidths,
  activeVendorIds: string[]
): boolean {
  const defaults = getDefaultVendorMatrixWidths();
  if (MATRIX_FIXED_KEYS.some((k) => widths.fixed[k] !== defaults.fixed[k])) {
    return true;
  }
  const subDef = getDefaultVendorSubColumnWidths();
  return activeVendorIds.some((vid) => {
    const cur = getVendorSubWidths(widths, vid);
    return cur.unitPrice !== subDef.unitPrice || cur.subtotal !== subDef.subtotal;
  });
}

export function getTotalVendorMatrixWidth(
  widths: VendorMatrixColumnWidths,
  activeVendorIds: string[]
): number {
  let sum = MATRIX_FIXED_KEYS.reduce((acc, k) => acc + widths.fixed[k], 0);
  for (const vid of activeVendorIds) {
    const pair = getVendorSubWidths(widths, vid);
    sum += pair.unitPrice + pair.subtotal;
  }
  return sum;
}

export function loadVendorMatrixWidths(): VendorMatrixColumnWidths {
  if (typeof window === "undefined") return getDefaultVendorMatrixWidths();
  try {
    const raw = window.localStorage.getItem(VENDOR_MATRIX_STORAGE_KEY);
    if (!raw) return getDefaultVendorMatrixWidths();
    return sanitizeVendorMatrixWidths(JSON.parse(raw));
  } catch {
    return getDefaultVendorMatrixWidths();
  }
}

export function persistVendorMatrixWidths(
  widths: VendorMatrixColumnWidths
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      VENDOR_MATRIX_STORAGE_KEY,
      JSON.stringify(widths)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearVendorMatrixWidths(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(VENDOR_MATRIX_STORAGE_KEY);
  } catch {
    // ignore
  }
}
