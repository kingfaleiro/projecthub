import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  MOCKUP_MATERIAL_SOURCES,
  MOCKUP_MATERIAL_STATUSES,
  MOCKUP_REVIEW_RESULTS,
  MOCKUP_STATUSES,
  MOCKUP_SUBMITTALS_STATUSES,
  MockupCustomMaterial,
  MockupEvidenceLink,
  MockupItem,
  MockupMaterialSource,
  MockupMaterialStatus,
  MockupMaterialSupply,
  MockupReviewResult,
  MockupStatus,
  MockupSubmittalsStatus,
} from "../types";
import { getFirebaseDb } from "./config";
import { PROJECTS_COLLECTION } from "./projects";

export const MOCKUPS_SUBCOLLECTION = "mockups";

function getRequiredDb() {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  return db;
}

function mockupsCollectionRef(projectId: string) {
  return collection(
    getRequiredDb(),
    PROJECTS_COLLECTION,
    projectId,
    MOCKUPS_SUBCOLLECTION
  );
}

function toIsoString(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return "";
}

function parseEvidenceLinks(raw: unknown): MockupEvidenceLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === "object")
    .map((entry, idx) => {
      const e = entry as Record<string, unknown>;
      return {
        id: String(e.id ?? `ev_${idx}`),
        label: String(e.label ?? ""),
        url: String(e.url ?? ""),
      };
    })
    .filter((e) => e.url.length > 0);
}

function parseMaterialSupplies(
  raw: unknown,
  materialIds: string[],
  legacySubmittalsStatus: MockupSubmittalsStatus,
  legacySubmittalsDate: string
): Record<string, MockupMaterialSupply> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const validIds = new Set(materialIds);
  const result: Record<string, MockupMaterialSupply> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!validIds.has(key) || !value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    const rawQty = v.qty;
    const qty =
      typeof rawQty === "number" && Number.isFinite(rawQty) && rawQty >= 0
        ? rawQty
        : null;
    const source = MOCKUP_MATERIAL_SOURCES.includes(
      v.source as MockupMaterialSource
    )
      ? (v.source as MockupMaterialSource)
      : "order";
    const status = MOCKUP_MATERIAL_STATUSES.includes(
      v.status as MockupMaterialStatus
    )
      ? (v.status as MockupMaterialStatus)
      : "pending";
    const hasPerItemSubmittal = "submittalStatus" in v;
    const submittalStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
      v.submittalStatus as MockupSubmittalsStatus
    )
      ? (v.submittalStatus as MockupSubmittalsStatus)
      : hasPerItemSubmittal
        ? "not_submitted"
        : legacySubmittalsStatus;
    const submittalDate =
      typeof v.submittalDate === "string"
        ? v.submittalDate.trim().slice(0, 30)
        : hasPerItemSubmittal
          ? ""
          : legacySubmittalsDate;
    result[key] = { qty, source, status, submittalStatus, submittalDate };
  }
  return result;
}

function parseCustomMaterials(raw: unknown): MockupCustomMaterial[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: MockupCustomMaterial[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const entry = raw[idx];
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const material = String(e.material ?? "").trim().slice(0, 200);
    if (!material) continue;
    const id = String(e.id ?? `mcm_${idx}`).trim().slice(0, 128);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const category = (String(e.category ?? "").trim() || "Other").slice(0, 80);
    const finish = String(e.finish ?? "").trim().slice(0, 120);
    const unit = String(e.unit ?? "").trim().slice(0, 40);
    const rawQty = e.qty;
    const qty =
      typeof rawQty === "number" && Number.isFinite(rawQty) && rawQty >= 0
        ? rawQty
        : null;
    const source = MOCKUP_MATERIAL_SOURCES.includes(
      e.source as MockupMaterialSource
    )
      ? (e.source as MockupMaterialSource)
      : "order";
    const status = MOCKUP_MATERIAL_STATUSES.includes(
      e.status as MockupMaterialStatus
    )
      ? (e.status as MockupMaterialStatus)
      : "pending";
    const submittalStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
      e.submittalStatus as MockupSubmittalsStatus
    )
      ? (e.submittalStatus as MockupSubmittalsStatus)
      : "not_submitted";
    const submittalDate =
      typeof e.submittalDate === "string"
        ? e.submittalDate.trim().slice(0, 30)
        : "";
    result.push({
      id,
      category,
      material,
      finish,
      unit,
      qty,
      source,
      status,
      submittalStatus,
      submittalDate,
    });
    if (result.length >= 150) break;
  }
  return result;
}

/**
 * Computes an aggregate submittal summary from all materials (linked + manual)
 * belonging to a mockup.
 */
export function summarizeMockupSubmittals(
  materialIds: string[],
  materialSupplies: Record<string, MockupMaterialSupply>,
  customMaterials: MockupCustomMaterial[]
): {
  total: number;
  approved: number;
  inReview: number;
  rejected: number;
  notSubmitted: number;
  aggregateStatus: MockupSubmittalsStatus;
  latestDate: string;
} {
  let approved = 0;
  let inReview = 0;
  let rejected = 0;
  let notSubmitted = 0;
  let latestDate = "";

  const record = (st: MockupSubmittalsStatus, dt: string) => {
    if (st === "approved") approved += 1;
    else if (st === "in_review") inReview += 1;
    else if (st === "rejected") rejected += 1;
    else notSubmitted += 1;

    if (dt && dt > latestDate) latestDate = dt;
  };

  for (const id of materialIds) {
    const supply = materialSupplies[id];
    record(supply?.submittalStatus ?? "not_submitted", supply?.submittalDate ?? "");
  }
  for (const item of customMaterials) {
    record(item.submittalStatus ?? "not_submitted", item.submittalDate ?? "");
  }

  const total = approved + inReview + rejected + notSubmitted;
  let aggregateStatus: MockupSubmittalsStatus = "not_submitted";
  if (total === 0) {
    aggregateStatus = "not_submitted";
  } else if (rejected > 0) {
    aggregateStatus = "rejected";
  } else if (approved === total) {
    aggregateStatus = "approved";
  } else if (inReview > 0 || approved > 0) {
    aggregateStatus = "in_review";
  }

  return {
    total,
    approved,
    inReview,
    rejected,
    notSubmitted,
    aggregateStatus,
    latestDate,
  };
}

/** Normalizes a raw stored mockup (Firestore or localStorage) into a MockupItem. */
export function normalizeMockup(
  id: string,
  projectId: string,
  data: Record<string, unknown>
): MockupItem {
  const status = MOCKUP_STATUSES.includes(data.status as MockupStatus)
    ? (data.status as MockupStatus)
    : "planned";
  const reviewResult = MOCKUP_REVIEW_RESULTS.includes(
    data.reviewResult as MockupReviewResult
  )
    ? (data.reviewResult as MockupReviewResult)
    : "pending";
  const legacySubmittalsStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
    data.submittalsStatus as MockupSubmittalsStatus
  )
    ? (data.submittalsStatus as MockupSubmittalsStatus)
    : "not_submitted";
  const legacySubmittalsDate = String(data.submittalsDate ?? "").trim().slice(0, 30);
  const materialIds = Array.isArray(data.materialIds)
    ? data.materialIds.filter((m): m is string => typeof m === "string")
    : [];
  const materialSupplies = parseMaterialSupplies(
    data.materialSupplies,
    materialIds,
    legacySubmittalsStatus,
    legacySubmittalsDate
  );
  const customMaterials = parseCustomMaterials(data.customMaterials);
  const summary = summarizeMockupSubmittals(
    materialIds,
    materialSupplies,
    customMaterials
  );

  return {
    id,
    projectId,
    code: String(data.code ?? ""),
    name: String(data.name ?? ""),
    location: String(data.location ?? ""),
    internalOwner: String(data.internalOwner ?? ""),
    responsibleCompany: String(data.responsibleCompany ?? ""),
    materialIds,
    materialSupplies,
    customMaterials,
    scope: String(data.scope ?? ""),
    plannedDate: String(data.plannedDate ?? ""),
    completedDate: String(data.completedDate ?? ""),
    submittalsStatus:
      summary.total > 0 ? summary.aggregateStatus : legacySubmittalsStatus,
    submittalsDate:
      summary.total > 0 ? summary.latestDate : legacySubmittalsDate,
    reviewer: String(data.reviewer ?? ""),
    status,
    reviewResult,
    comments: String(data.comments ?? ""),
    evidenceLinks: parseEvidenceLinks(data.evidenceLinks),
    nextAction: String(data.nextAction ?? ""),
    nextActionDate: String(data.nextActionDate ?? ""),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

/** Fields persisted on every write (create + update). Keep in sync with firestore.rules. */
function toDocFields(mockup: MockupItem) {
  const prunedSupplies: Record<string, MockupMaterialSupply> = {};
  const validIds = new Set(mockup.materialIds);
  for (const [id, supply] of Object.entries(mockup.materialSupplies ?? {})) {
    if (!validIds.has(id)) continue;
    prunedSupplies[id] = {
      qty: supply.qty,
      source: supply.source,
      status: supply.status,
      submittalStatus: supply.submittalStatus ?? "not_submitted",
      submittalDate: (supply.submittalDate ?? "").trim().slice(0, 30),
    };
  }

  const customMaterials = (mockup.customMaterials ?? []).map((item) => ({
    id: item.id,
    category: item.category,
    material: item.material,
    finish: item.finish,
    unit: item.unit,
    qty: item.qty,
    source: item.source,
    status: item.status,
    submittalStatus: item.submittalStatus ?? "not_submitted",
    submittalDate: (item.submittalDate ?? "").trim().slice(0, 30),
  }));

  const summary = summarizeMockupSubmittals(
    mockup.materialIds,
    prunedSupplies,
    customMaterials
  );

  return {
    code: mockup.code,
    name: mockup.name,
    location: mockup.location,
    internalOwner: mockup.internalOwner,
    responsibleCompany: mockup.responsibleCompany,
    materialIds: mockup.materialIds,
    materialSupplies: prunedSupplies,
    customMaterials,
    scope: mockup.scope,
    plannedDate: mockup.plannedDate,
    completedDate: mockup.completedDate,
    submittalsStatus: summary.aggregateStatus,
    submittalsDate: summary.latestDate,
    reviewer: mockup.reviewer,
    status: mockup.status,
    reviewResult: mockup.reviewResult,
    comments: mockup.comments,
    evidenceLinks: mockup.evidenceLinks.map((e) => ({
      id: e.id,
      label: e.label,
      url: e.url,
    })),
    nextAction: mockup.nextAction,
    nextActionDate: mockup.nextActionDate,
  };
}

export async function listMockups(projectId: string): Promise<MockupItem[]> {
  const snap = await getDocs(mockupsCollectionRef(projectId));
  return snap.docs.map((d) =>
    normalizeMockup(d.id, projectId, d.data() as Record<string, unknown>)
  );
}

export async function createMockupDoc(mockup: MockupItem): Promise<void> {
  const ref = doc(
    getRequiredDb(),
    PROJECTS_COLLECTION,
    mockup.projectId,
    MOCKUPS_SUBCOLLECTION,
    mockup.id
  );
  await setDoc(ref, {
    ...toDocFields(mockup),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateMockupDoc(mockup: MockupItem): Promise<void> {
  const ref = doc(
    getRequiredDb(),
    PROJECTS_COLLECTION,
    mockup.projectId,
    MOCKUPS_SUBCOLLECTION,
    mockup.id
  );
  await updateDoc(ref, {
    ...toDocFields(mockup),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteMockupDoc(
  projectId: string,
  mockupId: string
): Promise<void> {
  await deleteDoc(
    doc(
      getRequiredDb(),
      PROJECTS_COLLECTION,
      projectId,
      MOCKUPS_SUBCOLLECTION,
      mockupId
    )
  );
}
