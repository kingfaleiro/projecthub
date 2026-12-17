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
  materialIds: string[]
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
    result[key] = { qty, source, status };
  }
  return result;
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
  const submittalsStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
    data.submittalsStatus as MockupSubmittalsStatus
  )
    ? (data.submittalsStatus as MockupSubmittalsStatus)
    : "not_submitted";
  const materialIds = Array.isArray(data.materialIds)
    ? data.materialIds.filter((m): m is string => typeof m === "string")
    : [];

  return {
    id,
    projectId,
    code: String(data.code ?? ""),
    name: String(data.name ?? ""),
    location: String(data.location ?? ""),
    internalOwner: String(data.internalOwner ?? ""),
    responsibleCompany: String(data.responsibleCompany ?? ""),
    materialIds,
    materialSupplies: parseMaterialSupplies(data.materialSupplies, materialIds),
    scope: String(data.scope ?? ""),
    plannedDate: String(data.plannedDate ?? ""),
    completedDate: String(data.completedDate ?? ""),
    submittalsStatus,
    submittalsDate: String(data.submittalsDate ?? ""),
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
    };
  }

  return {
    code: mockup.code,
    name: mockup.name,
    location: mockup.location,
    internalOwner: mockup.internalOwner,
    responsibleCompany: mockup.responsibleCompany,
    materialIds: mockup.materialIds,
    materialSupplies: prunedSupplies,
    scope: mockup.scope,
    plannedDate: mockup.plannedDate,
    completedDate: mockup.completedDate,
    submittalsStatus: mockup.submittalsStatus,
    submittalsDate: mockup.submittalsDate,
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
