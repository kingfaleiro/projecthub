"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { User } from "firebase/auth";
import {
  MaterialCategory,
  MaterialItem,
  Project,
  ProjectStatus,
  VendorQuote,
} from "./types";
import { DEMO_USER_ID, SEED_PROJECTS } from "./seed-data";
import {
  AppLocale,
  UserProfileData,
  batchUpsertMaterials,
  createProjectDoc,
  deleteMaterial as deleteMaterialDoc,
  deleteProjectDoc,
  deleteVendor as deleteVendorDoc,
  getUserProfile,
  isFirebaseConfigured,
  listProjectsByOwner,
  loginWithEmail,
  loginWithGoogle,
  logoutFirebase,
  registerWithEmail,
  resetPasswordEmail,
  saveUserProfile,
  subscribeToAuth,
  updateMaterialFields,
  updateProjectDoc,
  updateVendorPrice as updateVendorPriceDoc,
  upsertMaterial,
  upsertVendor,
} from "./firebase";
import { useI18n } from "./i18n";

const STORAGE_KEY = "material-control-hub:projects:v1";

export interface CreateProjectInput {
  name: string;
  revision: string;
  materialBudget: number;
  equipmentFuelBudget: number;
  location?: string;
  status?: ProjectStatus;
}

interface AppContextValue {
  projects: Project[];
  isLoading: boolean;
  authResolved: boolean;
  isAuthenticated: boolean;
  firebaseReady: boolean;
  isDemoMode: boolean;
  syncError: string | null;
  user: {
    uid: string;
    email: string;
    displayName: string;
    jobTitle: string;
    company: string;
    providerId: string;
    isDemo: boolean;
  } | null;
  updateUserProfile: (patch: Partial<UserProfileData>) => Promise<void>;
  getProject: (id: string) => Project | undefined;
  createProject: (input: CreateProjectInput) => Promise<Project>;
  seedDemoProjectsToFirestore: () => Promise<void>;
  updateProject: (
    projectId: string,
    patch: Partial<
      Pick<
        Project,
        | "name"
        | "revision"
        | "materialBudget"
        | "equipmentFuelBudget"
        | "location"
        | "status"
        | "selectedQuoteItemIds"
        | "selectedVendorByCategory"
      >
    >
  ) => void;
  deleteProject: (projectId: string) => void;
  addMaterial: (
    projectId: string,
    material?: Partial<Omit<MaterialItem, "id" | "sortOrder">>
  ) => void;
  updateMaterial: (
    projectId: string,
    materialId: string,
    patch: Partial<Omit<MaterialItem, "id">>
  ) => void;
  removeMaterial: (projectId: string, materialId: string) => void;
  replaceMaterials: (projectId: string, materials: MaterialItem[]) => void;
  addVendor: (
    projectId: string,
    name?: string,
    category?: MaterialCategory
  ) => void;
  updateVendor: (
    projectId: string,
    vendorId: string,
    patch: Partial<Pick<VendorQuote, "name" | "quoteDate" | "freight">>
  ) => void;
  updateVendorPrice: (
    projectId: string,
    vendorId: string,
    itemId: string,
    unitPrice: number | null
  ) => void;
  removeVendor: (projectId: string, vendorId: string) => void;
  setSelectedQuoteItems: (projectId: string, itemIds: string[]) => void;
  setCategoryChosenVendor: (
    projectId: string,
    category: MaterialCategory,
    vendorId: string | null
  ) => void;
  resetDemoData: () => void;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEMO_USER = {
  uid: DEMO_USER_ID,
  email: "controller@buildcore.demo",
  displayName: "Modo Demo (Local)",
  jobTitle: "Procurement Controller",
  company: "BuildCore",
  providerId: "password",
  isDemo: true,
};

function loadDemoProjects(): Project[] {
  if (typeof window === "undefined") return SEED_PROJECTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_PROJECTS;
    const parsed = JSON.parse(raw) as Project[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_PROJECTS;
  } catch {
    return SEED_PROJECTS;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { locale, setLocale } = useI18n();
  const firebaseReady = isFirebaseConfigured();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileDoc, setProfileDoc] = useState<UserProfileData | null>(null);
  const [authResolved, setAuthResolved] = useState(!firebaseReady);
  const [projects, setProjects] = useState<Project[]>([]);
  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;
  const [isLoading, setIsLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isAuthenticated = Boolean(firebaseUser);
  const isDemoMode = !firebaseReady;

  useEffect(() => {
    if (!firebaseReady) {
      setProjects(loadDemoProjects());
      setAuthResolved(true);
      setIsLoading(false);
      return;
    }

    const unsubscribe = subscribeToAuth(async (user) => {
      setFirebaseUser(user);
      setAuthResolved(true);
      setSyncError(null);
      if (user) {
        setIsLoading(true);
        try {
          const [remoteProjects, remoteProfile] = await Promise.all([
            listProjectsByOwner(user.uid),
            getUserProfile(user.uid).catch(() => null),
          ]);
          setProjects(remoteProjects);
          if (remoteProfile) {
            setProfileDoc(remoteProfile);
            setLocale(remoteProfile.locale);
          } else {
            setProfileDoc({
              displayName: user.displayName ?? "",
              jobTitle: "",
              company: "",
              locale,
            });
          }
        } catch (err) {
          console.error("Erro ao carregar projetos do Firestore:", err);
          setSyncError(
            err instanceof Error
              ? err.message
              : "Não foi possível ler os projetos no Firestore."
          );
          setProjects([]);
        } finally {
          setIsLoading(false);
        }
      } else {
        setProjects([]);
        setProfileDoc(null);
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseReady]);

  // Persist locally only when Firebase is not configured
  useEffect(() => {
    if (!isLoading && isDemoMode && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      } catch {
        // ignore quota errors
      }
    }
  }, [projects, isDemoMode, isLoading]);

  const activeUser = useMemo(() => {
    if (firebaseUser) {
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? "",
        displayName:
          profileDoc?.displayName ||
          firebaseUser.displayName ||
          firebaseUser.email ||
          "Usuário",
        jobTitle: profileDoc?.jobTitle ?? "",
        company: profileDoc?.company ?? "",
        providerId: firebaseUser.providerData[0]?.providerId ?? "password",
        isDemo: false,
      };
    }
    return isDemoMode ? DEMO_USER : null;
  }, [firebaseUser, profileDoc, isDemoMode]);

  const updateUserProfile = useCallback(
    async (patch: Partial<UserProfileData>) => {
      const nextLocale: AppLocale = patch.locale ?? locale;
      const merged: UserProfileData = {
        displayName:
          patch.displayName !== undefined
            ? patch.displayName
            : profileDoc?.displayName ?? firebaseUser?.displayName ?? "",
        jobTitle:
          patch.jobTitle !== undefined
            ? patch.jobTitle
            : profileDoc?.jobTitle ?? "",
        company:
          patch.company !== undefined
            ? patch.company
            : profileDoc?.company ?? "",
        locale: nextLocale,
      };

      setProfileDoc(merged);
      if (patch.locale) {
        setLocale(patch.locale);
      }

      if (!isDemoMode && firebaseUser) {
        await saveUserProfile(firebaseUser.uid, merged);
      }
    },
    [firebaseUser, isDemoMode, locale, profileDoc, setLocale]
  );

  const getProject = useCallback(
    (id: string) => projects.find((p) => p.id === id),
    [projects]
  );

  const createProject = useCallback(
    async (input: CreateProjectInput): Promise<Project> => {
      const now = new Date().toISOString();
      const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const ownerId = firebaseUser?.uid ?? DEMO_USER_ID;

      const newProject: Project = {
        id,
        name: input.name.trim(),
        revision: input.revision.trim() || "MBT R1",
        location: input.location?.trim() || "",
        materialBudget: Math.max(0, Number(input.materialBudget) || 0),
        equipmentFuelBudget: Math.max(0, Number(input.equipmentFuelBudget) || 0),
        ownerId,
        status: input.status ?? "active",
        selectedQuoteItemIds: [],
        selectedVendorByCategory: {},
        materials: [],
        vendors: [],
        createdAt: now,
        updatedAt: now,
      };

      setProjects((prev) => [newProject, ...prev]);

      if (!isDemoMode && firebaseUser) {
        await createProjectDoc(id, {
          name: newProject.name,
          revision: newProject.revision,
          materialBudget: newProject.materialBudget,
          equipmentFuelBudget: newProject.equipmentFuelBudget,
          ownerId: newProject.ownerId,
          status: newProject.status,
          selectedQuoteItemIds: [],
          selectedVendorByCategory: {},
        });
      }

      return newProject;
    },
    [firebaseUser, isDemoMode]
  );

  const updateProject = useCallback(
    (
      projectId: string,
      patch: Partial<
        Pick<
          Project,
          | "name"
          | "revision"
          | "materialBudget"
          | "equipmentFuelBudget"
          | "location"
          | "status"
          | "selectedQuoteItemIds"
          | "selectedVendorByCategory"
        >
      >
    ) => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, ...patch, updatedAt: now } : p
        )
      );
      if (!isDemoMode && firebaseUser) {
        const { location: _ignoreLocation, ...firestorePatch } = patch;
        void _ignoreLocation;
        if (Object.keys(firestorePatch).length > 0) {
          updateProjectDoc(projectId, firestorePatch).catch(console.error);
        }
      }
    },
    [firebaseUser, isDemoMode]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (!isDemoMode && firebaseUser) {
        deleteProjectDoc(projectId).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const addMaterial = useCallback(
    (
      projectId: string,
      material?: Partial<Omit<MaterialItem, "id" | "sortOrder">>
    ) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      if (!targetProject) return;

      const id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nextOrder =
        targetProject.materials.reduce(
          (max, m) => Math.max(max, m.sortOrder),
          0
        ) + 1;
      const createdItem: MaterialItem = {
        id,
        category: material?.category ?? "James Hardie",
        material: material?.material ?? "",
        finish: material?.finish ?? "",
        unit: material?.unit ?? "EA",
        mbtQty: material?.mbtQty ?? null,
        finalQty: material?.finalQty ?? null,
        sortOrder: nextOrder,
      };

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                materials: [...p.materials, createdItem],
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );

      if (!isDemoMode && firebaseUser) {
        upsertMaterial(projectId, createdItem).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const updateMaterial = useCallback(
    (
      projectId: string,
      materialId: string,
      patch: Partial<Omit<MaterialItem, "id">>
    ) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            materials: p.materials.map((m) =>
              m.id === materialId ? { ...m, ...patch } : m
            ),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (!isDemoMode && firebaseUser) {
        updateMaterialFields(projectId, materialId, patch).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const removeMaterial = useCallback(
    (projectId: string, materialId: string) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      const nextSelectedIds = targetProject
        ? targetProject.selectedQuoteItemIds.filter((id) => id !== materialId)
        : [];

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            materials: p.materials.filter((m) => m.id !== materialId),
            selectedQuoteItemIds: p.selectedQuoteItemIds.filter(
              (id) => id !== materialId
            ),
            vendors: p.vendors.map((v) => {
              const nextPrices = { ...v.prices };
              delete nextPrices[materialId];
              return { ...v, prices: nextPrices };
            }),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (!isDemoMode && firebaseUser) {
        deleteMaterialDoc(projectId, materialId).catch(console.error);
        if (targetProject) {
          updateProjectDoc(projectId, {
            selectedQuoteItemIds: nextSelectedIds,
          }).catch(console.error);
        }
      }
    },
    [firebaseUser, isDemoMode]
  );

  const replaceMaterials = useCallback(
    (projectId: string, materials: MaterialItem[]) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, materials, updatedAt: new Date().toISOString() }
            : p
        )
      );
      if (!isDemoMode && firebaseUser) {
        batchUpsertMaterials(projectId, materials).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const addVendor = useCallback(
    (projectId: string, name?: string, category?: MaterialCategory) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      if (!targetProject) return;

      const sameScopeCount = category
        ? targetProject.vendors.filter((v) => v.category === category).length
        : targetProject.vendors.length;

      const id = `ven_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newVendor: VendorQuote = {
        id,
        ...(category ? { category } : {}),
        name: name?.trim() || `Fornecedor ${sameScopeCount + 1}`,
        quoteDate: new Date().toISOString().slice(0, 10),
        freight: 0,
        prices: {},
      };

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                vendors: [...p.vendors, newVendor],
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      if (!isDemoMode && firebaseUser) {
        upsertVendor(projectId, newVendor).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const updateVendor = useCallback(
    (
      projectId: string,
      vendorId: string,
      patch: Partial<Pick<VendorQuote, "name" | "quoteDate" | "freight">>
    ) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      const currentVendor = targetProject?.vendors.find(
        (v) => v.id === vendorId
      );
      if (!currentVendor) return;

      const updatedVendor: VendorQuote = { ...currentVendor, ...patch };

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            vendors: p.vendors.map((v) =>
              v.id === vendorId ? updatedVendor : v
            ),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (!isDemoMode && firebaseUser) {
        upsertVendor(projectId, updatedVendor).catch(console.error);
      }
    },
    [firebaseUser, isDemoMode]
  );

  const updateVendorPrice = useCallback(
    (
      projectId: string,
      vendorId: string,
      itemId: string,
      unitPrice: number | null
    ) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            vendors: p.vendors.map((v) => {
              if (v.id !== vendorId) return v;
              return {
                ...v,
                prices: {
                  ...v.prices,
                  [itemId]: unitPrice,
                },
              };
            }),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (!isDemoMode && firebaseUser) {
        updateVendorPriceDoc(projectId, vendorId, itemId, unitPrice).catch(
          console.error
        );
      }
    },
    [firebaseUser, isDemoMode]
  );

  const removeVendor = useCallback(
    (projectId: string, vendorId: string) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      let nextSelectedMap:
        | Partial<Record<MaterialCategory, string>>
        | undefined;
      let changedSelectedMap = false;

      if (targetProject?.selectedVendorByCategory) {
        const cleaned: Partial<Record<MaterialCategory, string>> = {};
        for (const [cat, vId] of Object.entries(
          targetProject.selectedVendorByCategory
        )) {
          if (vId === vendorId) {
            changedSelectedMap = true;
          } else if (vId) {
            cleaned[cat as MaterialCategory] = vId;
          }
        }
        if (changedSelectedMap) nextSelectedMap = cleaned;
      }

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                vendors: p.vendors.filter((v) => v.id !== vendorId),
                ...(changedSelectedMap
                  ? { selectedVendorByCategory: nextSelectedMap }
                  : {}),
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      if (!isDemoMode && firebaseUser) {
        deleteVendorDoc(projectId, vendorId).catch(console.error);
        if (changedSelectedMap && nextSelectedMap) {
          updateProjectDoc(projectId, {
            selectedVendorByCategory: nextSelectedMap,
          }).catch(console.error);
        }
      }
    },
    [firebaseUser, isDemoMode]
  );

  const setSelectedQuoteItems = useCallback(
    (projectId: string, itemIds: string[]) => {
      updateProject(projectId, { selectedQuoteItemIds: itemIds });
    },
    [updateProject]
  );

  const setCategoryChosenVendor = useCallback(
    (
      projectId: string,
      category: MaterialCategory,
      vendorId: string | null
    ) => {
      const targetProject = projectsRef.current.find((p) => p.id === projectId);
      if (!targetProject) return;
      const next: Partial<Record<MaterialCategory, string>> = {
        ...(targetProject.selectedVendorByCategory ?? {}),
      };
      if (vendorId) {
        next[category] = vendorId;
      } else {
        delete next[category];
      }
      updateProject(projectId, { selectedVendorByCategory: next });
    },
    [updateProject]
  );

  const resetDemoData = useCallback(() => {
    setProjects(SEED_PROJECTS);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PROJECTS));
    }
  }, []);

  const seedDemoProjectsToFirestore = useCallback(async () => {
    if (!firebaseUser) return;
    setSyncError(null);
    setIsLoading(true);
    try {
      const createdProjects: Project[] = [];
      for (const seed of SEED_PROJECTS) {
        const newId = `${seed.id}-${Date.now().toString(36).slice(-4)}`;
        const cloned: Project = {
          ...seed,
          id: newId,
          ownerId: firebaseUser.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await createProjectDoc(newId, {
          name: cloned.name,
          revision: cloned.revision,
          materialBudget: cloned.materialBudget,
          equipmentFuelBudget: cloned.equipmentFuelBudget,
          ownerId: firebaseUser.uid,
          status: cloned.status,
          selectedQuoteItemIds: cloned.selectedQuoteItemIds,
        });
        await batchUpsertMaterials(newId, cloned.materials);
        await Promise.all(cloned.vendors.map((v) => upsertVendor(newId, v)));
        createdProjects.push(cloned);
      }
      setProjects((prev) => [...createdProjects, ...prev]);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : "Falha ao gravar projetos de exemplo no Firestore."
      );
    } finally {
      setIsLoading(false);
    }
  }, [firebaseUser]);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await loginWithEmail(email, password);
  }, []);

  const signUpEmail = useCallback(
    async (name: string, email: string, password: string) => {
      await registerWithEmail(name, email, password);
    },
    []
  );

  const signInGoogle = useCallback(async () => {
    await loginWithGoogle();
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await resetPasswordEmail(email);
  }, []);

  const signOutUser = useCallback(async () => {
    await logoutFirebase();
    setProjects([]);
  }, []);

  const value: AppContextValue = {
    projects,
    isLoading,
    authResolved,
    isAuthenticated,
    firebaseReady,
    isDemoMode,
    syncError,
    user: activeUser,
    updateUserProfile,
    getProject,
    createProject,
    seedDemoProjectsToFirestore,
    updateProject,
    deleteProject,
    addMaterial,
    updateMaterial,
    removeMaterial,
    replaceMaterials,
    addVendor,
    updateVendor,
    updateVendorPrice,
    removeVendor,
    setSelectedQuoteItems,
    setCategoryChosenVendor,
    resetDemoData,
    signInEmail,
    signUpEmail,
    signInGoogle,
    sendPasswordReset,
    signOutUser,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppStore must be used inside AppProvider");
  }
  return ctx;
}
