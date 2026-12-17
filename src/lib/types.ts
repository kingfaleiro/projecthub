export const MATERIAL_CATEGORIES = [
  "James Hardie",
  "AWB",
  "CertainTeed",
  "Equipment",
  "Fasteners",
  "Fry Reglet",
  "Nichiha",
  "Wood",
  "Other",
] as const;

export type DefaultMaterialCategory = (typeof MATERIAL_CATEGORIES)[number];
export type MaterialCategory = string;

export type CheckStatus =
  | "Add unit"
  | "Check units"
  | "No MBT qty"
  | "No final qty"
  | "Match"
  | "Over"
  | "Under";

export type VendorQuoteStatus = "Awaiting items" | "Pending" | "Complete";

export type ProjectStatus = "active" | "review" | "awarded" | "archived";

export interface MaterialItem {
  id: string;
  category: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  mbtQty: number | null;
  finalQty: number | null;
  sortOrder: number;
}

export interface VendorQuote {
  id: string;
  category?: MaterialCategory; // Scopes quote & freight to a product category (undefined = legacy)
  name: string;
  quoteDate: string; // YYYY-MM-DD
  freight: number;
  prices: Record<string, number | null>; // itemId -> unit price
}

export interface Project {
  id: string;
  name: string;
  code?: string;
  location?: string;
  revision: string; // e.g., "MBT R5"
  materialBudget: number;
  equipmentFuelBudget: number;
  ownerId: string;
  status: ProjectStatus;
  selectedQuoteItemIds: string[];
  selectedVendorByCategory?: Partial<Record<MaterialCategory, string>>; // Optional manual chosen vendor per category
  materials: MaterialItem[];
  vendors: VendorQuote[];
  createdAt: string;
  updatedAt: string;
}

// ===============================================================
// Mockup Tracker (independent module — stored in projects/{id}/mockups)
// Materials are linked by id only (references to projects/{id}/materials).
// ===============================================================

export const MOCKUP_STATUSES = [
  "planned",
  "awaiting_materials",
  "ready",
  "in_progress",
  "awaiting_review",
  "review_requested",
  "approved",
  "rejected_redo",
  "cancelled",
] as const;

export type MockupStatus = (typeof MOCKUP_STATUSES)[number];

export const MOCKUP_REVIEW_RESULTS = [
  "pending",
  "approved",
  "approved_with_notes",
  "rejected",
] as const;

export type MockupReviewResult = (typeof MOCKUP_REVIEW_RESULTS)[number];

export const MOCKUP_SUBMITTALS_STATUSES = [
  "not_submitted",
  "in_review",
  "approved",
  "rejected",
] as const;

export type MockupSubmittalsStatus = (typeof MOCKUP_SUBMITTALS_STATUSES)[number];

export const MOCKUP_MATERIAL_SOURCES = ["office", "order", "vendor"] as const;

export type MockupMaterialSource = (typeof MOCKUP_MATERIAL_SOURCES)[number];

export const MOCKUP_MATERIAL_STATUSES = ["pending", "ordered", "ready"] as const;

export type MockupMaterialStatus = (typeof MOCKUP_MATERIAL_STATUSES)[number];

export interface MockupMaterialSupply {
  qty: number | null;
  source: MockupMaterialSource;
  status: MockupMaterialStatus;
  submittalStatus: MockupSubmittalsStatus;
  submittalDate: string; // YYYY-MM-DD or ""
}

export interface MockupCustomMaterial {
  id: string; // e.g. "mcm_<timestamp>_<rand>"
  category: MaterialCategory; // 1..80 chars
  material: string; // 1..200 chars
  finish: string; // 0..120 chars
  unit: string; // 0..40 chars
  qty: number | null;
  source: MockupMaterialSource;
  status: MockupMaterialStatus;
  submittalStatus: MockupSubmittalsStatus;
  submittalDate: string; // YYYY-MM-DD or ""
}

export interface MockupEvidenceLink {
  id: string;
  label: string;
  url: string;
}

export interface MockupItem {
  id: string; // Firestore document id (globally unique, e.g. "mku_…")
  projectId: string; // Parent project (derived from the document path)
  code: string; // Human-readable mockup id, unique per project (e.g. "MU-001")
  name: string;
  location: string;
  internalOwner: string;
  responsibleCompany: string;
  materialIds: string[]; // References to MaterialItem.id — never copies
  materialSupplies: Record<string, MockupMaterialSupply>; // Mockup-only logistics & submittal keyed by materialId
  customMaterials: MockupCustomMaterial[]; // Manual mockup-only items (not in base project materials)
  scope: string;
  plannedDate: string; // YYYY-MM-DD or ""
  completedDate: string; // YYYY-MM-DD or ""
  submittalsStatus: MockupSubmittalsStatus; // Derived aggregate status for compatibility
  submittalsDate: string; // Derived latest submittal date (YYYY-MM-DD or "")
  reviewer: string;
  status: MockupStatus;
  reviewResult: MockupReviewResult;
  comments: string;
  evidenceLinks: MockupEvidenceLink[];
  nextAction: string;
  nextActionDate: string; // YYYY-MM-DD or ""
  createdAt: string;
  updatedAt: string;
}

/** Editable mockup fields (everything except identity and timestamps). */
export type MockupInput = Omit<
  MockupItem,
  "id" | "projectId" | "code" | "createdAt" | "updatedAt"
>;

export interface EvaluatedMaterial extends MaterialItem {
  difference: number | null;
  check: CheckStatus;
  quoteItem: string;
}

export interface VendorSummary {
  vendorId: string;
  category?: MaterialCategory;
  name: string;
  quoteDate: string;
  freight: number;
  quotedItemsCount: number;
  totalEligibleItemsCount: number;
  completionPercent: number;
  itemsSubtotal: number;
  totalQuote: number;
  status: VendorQuoteStatus;
}

export interface ComparisonRow {
  item: EvaluatedMaterial;
  qty: number;
  vendorCells: Record<
    string,
    {
      unitPrice: number | null;
      subtotal: number | null;
      isLowest: boolean;
    }
  >;
  lowestUnit: number | null;
  lowestVendorNames: string[];
  lowestVendorLabel: string;
}

export interface CategoryQuoteAnalytics {
  category: MaterialCategory;
  totalMaterialsCount: number;
  eligibleItems: EvaluatedMaterial[];
  selectedItems: EvaluatedMaterial[];
  comparisonRows: ComparisonRow[];
  vendors: VendorQuote[];
  vendorSummaries: VendorSummary[];
  completeVendors: VendorSummary[];
  lowestCompleteQuote: VendorSummary | null;
  secondLowestCompleteQuote: VendorSummary | null;
  highestCompleteQuote: VendorSummary | null;
  manualSelectedVendorId: string | null;
  chosenVendor: VendorSummary | null;
  selectionMode: "manual" | "auto" | "none";
  spreadHighestMinusLowest: number | null;
  savingsVsNextOffer: number | null;
  splitOrderTotal: number | null;
  splitOrderPricedCount: number;
  splitOrderSelectedCount: number;
  splitOrderSavingsVsChosen: number | null;
}

export interface ProjectAnalytics {
  totalBudget: number;
  materialBudget: number;
  equipmentFuelBudget: number;
  totalItems: number;
  itemsWithBothQty: number;
  itemsWithBothQtyPercent: number;
  eligibleForQuoteCount: number;
  statusCounts: Record<CheckStatus, number>;
  dashboardStatusDistribution: {
    key: string;
    label: string;
    count: number;
    color: string;
  }[];
  alertsCount: number;
  unitReviewCount: number;

  // Per-category quoting & consolidated project dashboard
  categoryAnalytics: CategoryQuoteAnalytics[];
  activeCategoriesCount: number;
  quotedCategoriesCount: number;
  consolidatedMaterialsSubtotal: number | null;
  consolidatedFreightTotal: number | null;
  consolidatedProjectTotal: number | null;
  consolidatedSavingsVsNextOffer: number | null;
  consolidatedSplitOrderTotal: number | null;

  // Project-level summary fields (aligned with consolidated multi-category totals)
  vendorSummaries: VendorSummary[];
  completeVendors: VendorSummary[];
  lowestCompleteQuote: VendorSummary | null;
  secondLowestCompleteQuote: VendorSummary | null;
  highestCompleteQuote: VendorSummary | null;
  balanceVsBudget: number | null; // totalBudget - consolidatedProjectTotal
  balanceVsBudgetPercent: number | null;
  savingsVsNextOffer: number | null;
  spreadHighestMinusLowest: number | null;
  splitOrderTotal: number | null;
  splitOrderPricedCount: number;
  splitOrderSelectedCount: number;
  splitOrderSavingsVsLowestVendor: number | null;
  comparisonRows: ComparisonRow[];
}
