export type ResizableMaterialColumnKey =
  | "material"
  | "category"
  | "finish"
  | "unit"
  | "mbtQty"
  | "finalQty"
  | "difference"
  | "check"
  | "quoteItem";

export type MaterialColumnWidths = Record<ResizableMaterialColumnKey, number>;

export interface MaterialColumnConfig {
  key: ResizableMaterialColumnKey;
  label: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
}

export const ACTIONS_COLUMN_WIDTH = 88;
export const MATERIAL_COLUMNS_STORAGE_KEY =
  "buildcore:material-check:col-widths:v1";

/**
 * Carefully tuned min/default/max pixel widths so editable inputs, selects,
 * numeric values, status badges, and action buttons can never become clipped
 * or inaccessible when resizing.
 */
export const MATERIAL_COLUMN_CONFIGS: readonly MaterialColumnConfig[] = [
  {
    key: "material",
    label: "Material",
    defaultWidth: 240,
    minWidth: 175,
    maxWidth: 520,
  },
  {
    key: "category",
    label: "Category",
    defaultWidth: 144,
    minWidth: 124,
    maxWidth: 240,
  },
  {
    key: "finish",
    label: "Finish",
    defaultWidth: 144,
    minWidth: 110,
    maxWidth: 320,
  },
  {
    key: "unit",
    label: "Unit",
    defaultWidth: 92,
    minWidth: 80,
    maxWidth: 160,
  },
  {
    key: "mbtQty",
    label: "MBT Qty",
    defaultWidth: 116,
    minWidth: 100,
    maxWidth: 200,
  },
  {
    key: "finalQty",
    label: "Final Qty",
    defaultWidth: 128,
    minWidth: 112,
    maxWidth: 210,
  },
  {
    key: "difference",
    label: "Difference",
    defaultWidth: 126,
    minWidth: 110,
    maxWidth: 210,
  },
  {
    key: "check",
    label: "Check",
    defaultWidth: 132,
    minWidth: 120,
    maxWidth: 210,
  },
  {
    key: "quoteItem",
    label: "Quote Item",
    defaultWidth: 210,
    minWidth: 145,
    maxWidth: 480,
  },
] as const;

export const MATERIAL_COLUMN_CONFIG_MAP: Record<
  ResizableMaterialColumnKey,
  MaterialColumnConfig
> = Object.fromEntries(
  MATERIAL_COLUMN_CONFIGS.map((cfg) => [cfg.key, cfg])
) as Record<ResizableMaterialColumnKey, MaterialColumnConfig>;

export function getDefaultMaterialColumnWidths(): MaterialColumnWidths {
  return {
    material: MATERIAL_COLUMN_CONFIG_MAP.material.defaultWidth,
    category: MATERIAL_COLUMN_CONFIG_MAP.category.defaultWidth,
    finish: MATERIAL_COLUMN_CONFIG_MAP.finish.defaultWidth,
    unit: MATERIAL_COLUMN_CONFIG_MAP.unit.defaultWidth,
    mbtQty: MATERIAL_COLUMN_CONFIG_MAP.mbtQty.defaultWidth,
    finalQty: MATERIAL_COLUMN_CONFIG_MAP.finalQty.defaultWidth,
    difference: MATERIAL_COLUMN_CONFIG_MAP.difference.defaultWidth,
    check: MATERIAL_COLUMN_CONFIG_MAP.check.defaultWidth,
    quoteItem: MATERIAL_COLUMN_CONFIG_MAP.quoteItem.defaultWidth,
  };
}

export function clampColumnWidth(
  key: ResizableMaterialColumnKey,
  rawWidth: number
): number {
  const cfg = MATERIAL_COLUMN_CONFIG_MAP[key];
  if (!Number.isFinite(rawWidth)) return cfg.defaultWidth;
  return Math.round(Math.min(cfg.maxWidth, Math.max(cfg.minWidth, rawWidth)));
}

export function sanitizeMaterialColumnWidths(
  input: unknown
): MaterialColumnWidths {
  const defaults = getDefaultMaterialColumnWidths();
  if (!input || typeof input !== "object") return defaults;
  const record = input as Record<string, unknown>;
  const next: MaterialColumnWidths = { ...defaults };

  for (const cfg of MATERIAL_COLUMN_CONFIGS) {
    const val = record[cfg.key];
    if (typeof val === "number" && Number.isFinite(val)) {
      next[cfg.key] = clampColumnWidth(cfg.key, val);
    }
  }
  return next;
}

export function hasCustomizedColumnWidths(
  widths: MaterialColumnWidths
): boolean {
  const defaults = getDefaultMaterialColumnWidths();
  return MATERIAL_COLUMN_CONFIGS.some(
    (cfg) => widths[cfg.key] !== defaults[cfg.key]
  );
}

export function getTotalMaterialTableWidth(
  widths: MaterialColumnWidths
): number {
  let sum = ACTIONS_COLUMN_WIDTH;
  for (const cfg of MATERIAL_COLUMN_CONFIGS) {
    sum += widths[cfg.key];
  }
  return sum;
}

export function loadSavedMaterialColumnWidths(): MaterialColumnWidths {
  if (typeof window === "undefined") {
    return getDefaultMaterialColumnWidths();
  }
  try {
    const raw = window.localStorage.getItem(MATERIAL_COLUMNS_STORAGE_KEY);
    if (!raw) return getDefaultMaterialColumnWidths();
    return sanitizeMaterialColumnWidths(JSON.parse(raw));
  } catch {
    return getDefaultMaterialColumnWidths();
  }
}

export function persistMaterialColumnWidths(
  widths: MaterialColumnWidths
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MATERIAL_COLUMNS_STORAGE_KEY,
      JSON.stringify(widths)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedMaterialColumnWidths(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MATERIAL_COLUMNS_STORAGE_KEY);
  } catch {
    // ignore
  }
}
