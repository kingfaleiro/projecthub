import { MATERIAL_CATEGORIES, MaterialCategory, Project } from "./types";

export const CATEGORY_MAX_LENGTH = 80; // matches Firestore rule validStringLength(..., 1, 80)
export const MATERIAL_CATEGORIES_STORAGE_KEY =
  "buildcore:material-categories:v1";

export function normalizeCategoryName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function getDefaultMaterialCategories(): MaterialCategory[] {
  return [...MATERIAL_CATEGORIES];
}

export function sanitizeCategoryList(input: unknown): MaterialCategory[] {
  if (!Array.isArray(input)) return getDefaultMaterialCategories();
  const seenLower = new Set<string>();
  const cleaned: MaterialCategory[] = [];

  for (const item of input) {
    if (typeof item !== "string") continue;
    const normalized = normalizeCategoryName(item);
    if (!normalized || normalized.length > CATEGORY_MAX_LENGTH) continue;
    const key = normalized.toLowerCase();
    if (seenLower.has(key)) continue;
    seenLower.add(key);
    cleaned.push(normalized);
  }

  return cleaned.length > 0 ? cleaned : getDefaultMaterialCategories();
}

export function loadSavedMaterialCategories(): MaterialCategory[] {
  if (typeof window === "undefined") return getDefaultMaterialCategories();
  try {
    const raw = window.localStorage.getItem(MATERIAL_CATEGORIES_STORAGE_KEY);
    if (!raw) return getDefaultMaterialCategories();
    return sanitizeCategoryList(JSON.parse(raw));
  } catch {
    return getDefaultMaterialCategories();
  }
}

export function persistMaterialCategories(
  categories: MaterialCategory[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MATERIAL_CATEGORIES_STORAGE_KEY,
      JSON.stringify(sanitizeCategoryList(categories))
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Merges the user's configured category list with any categories currently used
 * by materials or vendors in the active project so existing items never lose
 * their category option.
 */
export function resolveProjectCategories(
  savedCategories: MaterialCategory[],
  project?: Pick<Project, "materials" | "vendors"> | null
): MaterialCategory[] {
  const seenLower = new Set<string>();
  const result: MaterialCategory[] = [];

  const pushUnique = (cat: string | undefined | null) => {
    if (!cat) return;
    const normalized = normalizeCategoryName(cat);
    if (!normalized || normalized.length > CATEGORY_MAX_LENGTH) return;
    const key = normalized.toLowerCase();
    if (seenLower.has(key)) return;
    seenLower.add(key);
    result.push(normalized);
  };

  for (const cat of savedCategories) {
    pushUnique(cat);
  }

  if (project) {
    for (const m of project.materials) {
      pushUnique(m.category);
    }
    for (const v of project.vendors) {
      pushUnique(v.category);
    }
  }

  return result.length > 0 ? result : getDefaultMaterialCategories();
}

export function restoreMissingDefaultCategories(
  current: MaterialCategory[]
): MaterialCategory[] {
  const seenLower = new Set(current.map((c) => c.toLowerCase()));
  const next = [...current];
  for (const def of MATERIAL_CATEGORIES) {
    if (!seenLower.has(def.toLowerCase())) {
      next.push(def);
      seenLower.add(def.toLowerCase());
    }
  }
  return next;
}
