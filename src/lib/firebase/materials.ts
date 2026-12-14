import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { MaterialCategory, MaterialItem } from "../types";
import { getFirebaseDb } from "./config";
import { PROJECTS_COLLECTION } from "./projects";

export const MATERIALS_SUBCOLLECTION = "materials";

function materialsCollectionRef(projectId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  return collection(db, PROJECTS_COLLECTION, projectId, MATERIALS_SUBCOLLECTION);
}

export async function listMaterials(projectId: string): Promise<MaterialItem[]> {
  const q = query(materialsCollectionRef(projectId), orderBy("sortOrder", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      category: (data.category as MaterialCategory) ?? "Other",
      material: String(data.material ?? ""),
      finish: String(data.finish ?? ""),
      unit: String(data.unit ?? ""),
      mbtQty: data.mbtQty ?? null,
      finalQty: data.finalQty ?? null,
      sortOrder: Number(data.sortOrder ?? 0),
    };
  });
}

export async function upsertMaterial(
  projectId: string,
  item: MaterialItem
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  const ref = doc(
    db,
    PROJECTS_COLLECTION,
    projectId,
    MATERIALS_SUBCOLLECTION,
    item.id
  );
  await setDoc(
    ref,
    {
      category: item.category,
      material: item.material,
      finish: item.finish,
      unit: item.unit,
      mbtQty: item.mbtQty,
      finalQty: item.finalQty,
      sortOrder: item.sortOrder,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateMaterialFields(
  projectId: string,
  materialId: string,
  patch: Partial<Omit<MaterialItem, "id">>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  const ref = doc(
    db,
    PROJECTS_COLLECTION,
    projectId,
    MATERIALS_SUBCOLLECTION,
    materialId
  );
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function batchUpsertMaterials(
  projectId: string,
  items: MaterialItem[]
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  const batch = writeBatch(db);
  for (const item of items) {
    const ref = doc(
      db,
      PROJECTS_COLLECTION,
      projectId,
      MATERIALS_SUBCOLLECTION,
      item.id
    );
    batch.set(
      ref,
      {
        category: item.category,
        material: item.material,
        finish: item.finish,
        unit: item.unit,
        mbtQty: item.mbtQty,
        finalQty: item.finalQty,
        sortOrder: item.sortOrder,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
}

export async function deleteMaterial(
  projectId: string,
  materialId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  await deleteDoc(
    doc(db, PROJECTS_COLLECTION, projectId, MATERIALS_SUBCOLLECTION, materialId)
  );
}
