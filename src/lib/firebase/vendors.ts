import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { MaterialCategory, VendorQuote } from "../types";
import { getFirebaseDb } from "./config";
import { PROJECTS_COLLECTION } from "./projects";

export const VENDORS_SUBCOLLECTION = "vendors";

function vendorsCollectionRef(projectId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  return collection(db, PROJECTS_COLLECTION, projectId, VENDORS_SUBCOLLECTION);
}

export async function listVendors(projectId: string): Promise<VendorQuote[]> {
  const snap = await getDocs(vendorsCollectionRef(projectId));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...(typeof data.category === "string" && data.category.trim().length > 0
        ? { category: data.category as MaterialCategory }
        : {}),
      name: String(data.name ?? "Vendor"),
      quoteDate: String(data.quoteDate ?? ""),
      freight: Number(data.freight ?? 0),
      prices: (data.prices as Record<string, number | null>) ?? {},
    };
  });
}

export async function upsertVendor(
  projectId: string,
  vendor: VendorQuote
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  const ref = doc(
    db,
    PROJECTS_COLLECTION,
    projectId,
    VENDORS_SUBCOLLECTION,
    vendor.id
  );
  await setDoc(
    ref,
    {
      ...(vendor.category ? { category: vendor.category } : {}),
      name: vendor.name,
      quoteDate: vendor.quoteDate,
      freight: vendor.freight,
      prices: vendor.prices,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateVendorPrice(
  projectId: string,
  vendorId: string,
  itemId: string,
  unitPrice: number | null
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  const ref = doc(
    db,
    PROJECTS_COLLECTION,
    projectId,
    VENDORS_SUBCOLLECTION,
    vendorId
  );
  await updateDoc(ref, {
    [`prices.${itemId}`]: unitPrice,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteVendor(
  projectId: string,
  vendorId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore não configurado.");
  await deleteDoc(
    doc(db, PROJECTS_COLLECTION, projectId, VENDORS_SUBCOLLECTION, vendorId)
  );
}
