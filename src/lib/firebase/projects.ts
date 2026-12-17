import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { MaterialCategory, Project, ProjectStatus } from "../types";
import { getFirebaseDb } from "./config";
import { listMaterials, MATERIALS_SUBCOLLECTION } from "./materials";
import { listVendors, VENDORS_SUBCOLLECTION } from "./vendors";
import { MOCKUPS_SUBCOLLECTION } from "./mockups";

export const PROJECTS_COLLECTION = "projects";

export interface ProjectDocData {
  name: string;
  revision: string;
  materialBudget: number;
  equipmentFuelBudget: number;
  ownerId: string;
  status: ProjectStatus;
  selectedQuoteItemIds: string[];
  selectedVendorByCategory?: Partial<Record<MaterialCategory, string>>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function getRequiredDb() {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firestore não configurado.");
  }
  return db;
}

export async function listProjectsByOwner(ownerId: string): Promise<Project[]> {
  const db = getRequiredDb();
  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where("ownerId", "==", ownerId)
  );
  const snapshot = await getDocs(q);

  const projects = await Promise.all(
    snapshot.docs.map(async (projDoc) => {
      const data = projDoc.data() as ProjectDocData;
      const [materials, vendors] = await Promise.all([
        listMaterials(projDoc.id),
        listVendors(projDoc.id),
      ]);
      return {
        id: projDoc.id,
        name: data.name,
        revision: data.revision ?? "MBT R1",
        materialBudget: Number(data.materialBudget ?? 0),
        equipmentFuelBudget: Number(data.equipmentFuelBudget ?? 0),
        ownerId: data.ownerId,
        status: data.status ?? "active",
        selectedQuoteItemIds: Array.isArray(data.selectedQuoteItemIds)
          ? data.selectedQuoteItemIds
          : [],
        selectedVendorByCategory:
          data.selectedVendorByCategory &&
          typeof data.selectedVendorByCategory === "object"
            ? data.selectedVendorByCategory
            : {},
        materials,
        vendors,
        createdAt: String(data.createdAt ?? new Date().toISOString()),
        updatedAt: String(data.updatedAt ?? new Date().toISOString()),
      } satisfies Project;
    })
  );

  return projects;
}

export async function getProjectById(projectId: string): Promise<Project | null> {
  const db = getRequiredDb();
  const ref = doc(db, PROJECTS_COLLECTION, projectId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  const data = snap.data() as ProjectDocData;
  const [materials, vendors] = await Promise.all([
    listMaterials(projectId),
    listVendors(projectId),
  ]);

  return {
    id: snap.id,
    name: data.name,
    revision: data.revision ?? "MBT R1",
    materialBudget: Number(data.materialBudget ?? 0),
    equipmentFuelBudget: Number(data.equipmentFuelBudget ?? 0),
    ownerId: data.ownerId,
    status: data.status ?? "active",
    selectedQuoteItemIds: Array.isArray(data.selectedQuoteItemIds)
      ? data.selectedQuoteItemIds
      : [],
    selectedVendorByCategory:
      data.selectedVendorByCategory &&
      typeof data.selectedVendorByCategory === "object"
        ? data.selectedVendorByCategory
        : {},
    materials,
    vendors,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

export async function createProjectDoc(
  projectId: string,
  payload: Omit<ProjectDocData, "createdAt" | "updatedAt">
): Promise<void> {
  const db = getRequiredDb();
  const ref = doc(db, PROJECTS_COLLECTION, projectId);
  await setDoc(ref, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateProjectDoc(
  projectId: string,
  patch: Partial<Omit<ProjectDocData, "ownerId" | "createdAt">>
): Promise<void> {
  const db = getRequiredDb();
  const ref = doc(db, PROJECTS_COLLECTION, projectId);
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProjectDoc(projectId: string): Promise<void> {
  const db = getRequiredDb();

  // Delete subcollections first while parent project still exists so
  // Firestore security rules (isExistingProjectOwner) authorize every delete.
  const [materialsSnap, vendorsSnap] = await Promise.all([
    getDocs(collection(db, PROJECTS_COLLECTION, projectId, MATERIALS_SUBCOLLECTION)),
    getDocs(collection(db, PROJECTS_COLLECTION, projectId, VENDORS_SUBCOLLECTION)),
  ]);

  // Mockup Tracker subcollection. Read defensively so project deletion never
  // breaks if the mockups rules have not been deployed yet (in that case no
  // mockup documents can exist, because writes would have been denied too).
  let mockupRefs: (typeof materialsSnap.docs)[number]["ref"][] = [];
  try {
    const mockupsSnap = await getDocs(
      collection(db, PROJECTS_COLLECTION, projectId, MOCKUPS_SUBCOLLECTION)
    );
    mockupRefs = mockupsSnap.docs.map((d) => d.ref);
  } catch (err) {
    console.warn("Não foi possível listar mockups para exclusão em cascata:", err);
  }

  const childRefs = [
    ...materialsSnap.docs.map((d) => d.ref),
    ...vendorsSnap.docs.map((d) => d.ref),
    ...mockupRefs,
  ];

  const BATCH_LIMIT = 450;
  for (let i = 0; i < childRefs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const chunk = childRefs.slice(i, i + BATCH_LIMIT);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  await deleteDoc(doc(db, PROJECTS_COLLECTION, projectId));
}

export function subscribeProjectsByOwner(
  ownerId: string,
  onData: (ids: string[]) => void
): () => void {
  const db = getRequiredDb();
  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where("ownerId", "==", ownerId)
  );
  return onSnapshot(q, (snapshot) => {
    onData(snapshot.docs.map((d) => d.id));
  });
}
