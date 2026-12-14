import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { getFirebaseAuth, getFirebaseDb } from "./config";

export type AppLocale = "pt-BR" | "en";

export interface UserProfileData {
  displayName: string;
  jobTitle: string;
  company: string;
  locale: AppLocale;
}

export const USERS_COLLECTION = "users";

export async function getUserProfile(
  uid: string
): Promise<UserProfileData | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const ref = doc(db, USERS_COLLECTION, uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    displayName: String(data.displayName ?? ""),
    jobTitle: String(data.jobTitle ?? ""),
    company: String(data.company ?? ""),
    locale: data.locale === "en" ? "en" : "pt-BR",
  };
}

export async function saveUserProfile(
  uid: string,
  profile: UserProfileData
): Promise<void> {
  const db = getFirebaseDb();
  const auth = getFirebaseAuth();

  if (auth?.currentUser && profile.displayName.trim()) {
    await updateProfile(auth.currentUser, {
      displayName: profile.displayName.trim(),
    });
  }

  if (!db) return;
  const ref = doc(db, USERS_COLLECTION, uid);
  await setDoc(
    ref,
    {
      displayName: profile.displayName.trim(),
      jobTitle: profile.jobTitle.trim(),
      company: profile.company.trim(),
      locale: profile.locale,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
