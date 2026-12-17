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
import {
  MOCKUP_MATERIAL_SOURCES,
  MOCKUP_MATERIAL_STATUSES,
  MOCKUP_SUBMITTALS_STATUSES,
  MockupCustomMaterial,
  MockupInput,
  MockupItem,
  MockupMaterialSource,
  MockupMaterialStatus,
  MockupMaterialSupply,
  MockupSubmittalsStatus,
} from "./types";
import {
  createMockupDoc,
  deleteMockupDoc,
  listMockups,
  normalizeMockup,
  summarizeMockupSubmittals,
  updateMockupDoc,
} from "./firebase";
import { useAppStore } from "./store";

// Demo mode (Firebase not configured): mockups persist in their own
// localStorage key — never mixed into the projects key.
const DEMO_STORAGE_KEY = "buildcore:mockups:v1";

interface MockupsContextValue {
  /** Mockups whose parent project still exists for the current user. */
  mockups: MockupItem[];
  isLoading: boolean;
  isLoaded: boolean;
  isSaving: boolean;
  error: string | null;
  clearError: () => void;
  /** Lazily loads mockups for all projects (called by Mockup Tracker pages). */
  ensureLoaded: () => void;
  reload: () => void;
  getMockup: (projectId: string, mockupId: string) => MockupItem | undefined;
  nextCodeForProject: (projectId: string) => string;
  isCodeTaken: (projectId: string, code: string, exceptId?: string) => boolean;
  createMockup: (
    projectId: string,
    input: MockupInput,
    customCode?: string
  ) => Promise<MockupItem | null>;
  updateMockup: (
    projectId: string,
    mockupId: string,
    input: MockupInput,
    customCode?: string
  ) => Promise<boolean>;
  patchMockup: (
    projectId: string,
    mockupId: string,
    patch: Partial<MockupInput>
  ) => Promise<boolean>;
  deleteMockup: (projectId: string, mockupId: string) => Promise<boolean>;
}

const MockupsContext = createContext<MockupsContextValue | null>(null);

function loadDemoMockups(): MockupItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m === "object" && m.id && m.projectId)
      .map((m) =>
        normalizeMockup(String(m.id), String(m.projectId), m as Record<string, unknown>)
      );
  } catch {
    return [];
  }
}

function persistDemoMockups(items: MockupItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

function sanitizeInput(input: MockupInput): MockupInput {
  const materialIds = Array.from(
    new Set(
      input.materialIds
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= 128)
    )
  ).slice(0, 300);

  const validIdSet = new Set(materialIds);
  const materialSupplies: Record<string, MockupMaterialSupply> = {};
  for (const [key, val] of Object.entries(input.materialSupplies ?? {})) {
    if (!validIdSet.has(key) || !val) continue;
    const qty =
      typeof val.qty === "number" && Number.isFinite(val.qty) && val.qty >= 0
        ? val.qty
        : null;
    const source = MOCKUP_MATERIAL_SOURCES.includes(
      val.source as MockupMaterialSource
    )
      ? val.source
      : "order";
    const status = MOCKUP_MATERIAL_STATUSES.includes(
      val.status as MockupMaterialStatus
    )
      ? val.status
      : "pending";
    const submittalStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
      val.submittalStatus as MockupSubmittalsStatus
    )
      ? val.submittalStatus
      : "not_submitted";
    const submittalDate = (val.submittalDate ?? "").trim().slice(0, 30);
    materialSupplies[key] = {
      qty,
      source,
      status,
      submittalStatus,
      submittalDate,
    };
  }

  const seenCustomIds = new Set<string>();
  const customMaterials: MockupCustomMaterial[] = [];
  for (const entry of input.customMaterials ?? []) {
    if (!entry) continue;
    const id = entry.id.trim().slice(0, 128);
    const material = entry.material.trim().slice(0, 200);
    if (!id || !material || seenCustomIds.has(id)) continue;
    seenCustomIds.add(id);
    const category = (entry.category.trim() || "Other").slice(0, 80);
    const finish = entry.finish.trim().slice(0, 120);
    const unit = entry.unit.trim().slice(0, 40);
    const qty =
      typeof entry.qty === "number" &&
      Number.isFinite(entry.qty) &&
      entry.qty >= 0
        ? entry.qty
        : null;
    const source = MOCKUP_MATERIAL_SOURCES.includes(
      entry.source as MockupMaterialSource
    )
      ? entry.source
      : "order";
    const status = MOCKUP_MATERIAL_STATUSES.includes(
      entry.status as MockupMaterialStatus
    )
      ? entry.status
      : "pending";
    const submittalStatus = MOCKUP_SUBMITTALS_STATUSES.includes(
      entry.submittalStatus as MockupSubmittalsStatus
    )
      ? entry.submittalStatus
      : "not_submitted";
    const submittalDate = (entry.submittalDate ?? "").trim().slice(0, 30);
    customMaterials.push({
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
    if (customMaterials.length >= 150) break;
  }

  const summary = summarizeMockupSubmittals(
    materialIds,
    materialSupplies,
    customMaterials
  );

  return {
    ...input,
    name: input.name.trim().slice(0, 200),
    location: input.location.trim().slice(0, 200),
    internalOwner: input.internalOwner.trim().slice(0, 120),
    responsibleCompany: input.responsibleCompany.trim().slice(0, 120),
    scope: input.scope.trim().slice(0, 2000),
    plannedDate: input.plannedDate.trim().slice(0, 30),
    completedDate: input.completedDate.trim().slice(0, 30),
    submittalsStatus: summary.aggregateStatus,
    submittalsDate: summary.latestDate,
    reviewer: input.reviewer.trim().slice(0, 120),
    comments: input.comments.trim().slice(0, 4000),
    nextAction: input.nextAction.trim().slice(0, 500),
    nextActionDate: input.nextActionDate.trim().slice(0, 30),
    materialIds,
    materialSupplies,
    customMaterials,
    evidenceLinks: input.evidenceLinks
      .map((e) => ({
        id: e.id.trim().slice(0, 128),
        label: e.label.trim().slice(0, 200),
        url: e.url.trim().slice(0, 2000),
      }))
      .filter((e) => e.url.length > 0 && e.id.length > 0)
      .slice(0, 20),
  };
}

function codeNumber(code: string): number {
  const match = /(\d+)\s*$/.exec(code);
  return match ? Number(match[1]) : 0;
}

export function MockupsProvider({ children }: { children: React.ReactNode }) {
  const { projects, isLoading: appLoading, isDemoMode, user } = useAppStore();
  const [allMockups, setAllMockups] = useState<MockupItem[]>([]);
  const allMockupsRef = useRef<MockupItem[]>(allMockups);
  allMockupsRef.current = allMockups;

  const [requested, setRequested] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const sessionKey = user ? `${user.uid}:${isDemoMode ? "demo" : "cloud"}` : null;

  // Reset cache when the signed-in user changes (logout / account switch)
  useEffect(() => {
    setAllMockups([]);
    setLoadedFor(null);
    setError(null);
  }, [sessionKey]);

  const projectIdsKey = useMemo(
    () => projects.map((p) => p.id).sort().join("|"),
    [projects]
  );

  useEffect(() => {
    if (!requested || appLoading || !sessionKey) return;
    const loadKey = `${sessionKey}#${reloadToken}`;
    if (loadedFor === loadKey) return;

    let cancelled = false;

    if (isDemoMode) {
      setAllMockups(loadDemoMockups());
      setLoadedFor(loadKey);
      return;
    }

    setIsLoading(true);
    setError(null);
    const projectIds = projectIdsKey ? projectIdsKey.split("|") : [];
    Promise.all(projectIds.map((pid) => listMockups(pid)))
      .then((lists) => {
        if (cancelled) return;
        setAllMockups(lists.flat());
        setLoadedFor(loadKey);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Erro ao carregar mockups do Firestore:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível ler os mockups no Firestore."
        );
        setLoadedFor(loadKey);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // projectIdsKey intentionally excluded: projects created after the first
    // load start without mockups, and deleted projects are filtered below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested, appLoading, sessionKey, isDemoMode, reloadToken, loadedFor]);

  // Persist demo mockups locally
  useEffect(() => {
    if (isDemoMode && loadedFor) {
      persistDemoMockups(allMockups);
    }
  }, [allMockups, isDemoMode, loadedFor]);

  // Only expose mockups whose parent project exists (e.g. after project deletion)
  const mockups = useMemo(() => {
    const existing = new Set(projects.map((p) => p.id));
    return allMockups
      .filter((m) => existing.has(m.projectId))
      .sort((a, b) =>
        a.projectId === b.projectId
          ? codeNumber(a.code) - codeNumber(b.code) ||
            a.code.localeCompare(b.code)
          : a.projectId.localeCompare(b.projectId)
      );
  }, [allMockups, projects]);

  const ensureLoaded = useCallback(() => setRequested(true), []);
  const reload = useCallback(() => {
    setRequested(true);
    setReloadToken((n) => n + 1);
  }, []);
  const clearError = useCallback(() => setError(null), []);

  const getMockup = useCallback(
    (projectId: string, mockupId: string) =>
      mockups.find((m) => m.projectId === projectId && m.id === mockupId),
    [mockups]
  );

  const nextCodeForProject = useCallback((projectId: string) => {
    const max = allMockupsRef.current
      .filter((m) => m.projectId === projectId)
      .reduce((acc, m) => Math.max(acc, codeNumber(m.code)), 0);
    return `MU-${String(max + 1).padStart(3, "0")}`;
  }, []);

  const isCodeTaken = useCallback(
    (projectId: string, code: string, exceptId?: string) => {
      const normalized = code.trim().toLowerCase();
      return allMockupsRef.current.some(
        (m) =>
          m.projectId === projectId &&
          m.id !== exceptId &&
          m.code.trim().toLowerCase() === normalized
      );
    },
    []
  );

  const runWrite = useCallback(async (write: () => Promise<void>) => {
    setPendingWrites((c) => c + 1);
    setError(null);
    try {
      await write();
      return true;
    } catch (err) {
      console.error("Erro ao salvar mockup:", err);
      setError("Could not save changes to Cloud Firestore.");
      return false;
    } finally {
      setPendingWrites((c) => Math.max(0, c - 1));
    }
  }, []);

  const createMockup = useCallback(
    async (projectId: string, input: MockupInput, customCode?: string) => {
      const now = new Date().toISOString();
      const code = (customCode?.trim() || nextCodeForProject(projectId)).slice(0, 40);
      const item: MockupItem = {
        ...sanitizeInput(input),
        id: `mku_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        projectId,
        code,
        createdAt: now,
        updatedAt: now,
      };

      if (!isDemoMode) {
        const ok = await runWrite(() => createMockupDoc(item));
        if (!ok) return null;
      }
      const next = [...allMockupsRef.current, item];
      allMockupsRef.current = next;
      setAllMockups(next);
      return item;
    },
    [isDemoMode, nextCodeForProject, runWrite]
  );

  const updateMockup = useCallback(
    async (
      projectId: string,
      mockupId: string,
      input: MockupInput,
      customCode?: string
    ) => {
      const current = allMockupsRef.current.find(
        (m) => m.projectId === projectId && m.id === mockupId
      );
      if (!current) return false;
      const code = (customCode?.trim() || current.code).slice(0, 40);
      const updated: MockupItem = {
        ...current,
        ...sanitizeInput(input),
        code,
        updatedAt: new Date().toISOString(),
      };

      const next = allMockupsRef.current.map((m) =>
        m.projectId === projectId && m.id === mockupId ? updated : m
      );
      allMockupsRef.current = next;
      setAllMockups(next);

      if (!isDemoMode) {
        const ok = await runWrite(() => updateMockupDoc(updated));
        if (!ok) return false;
      }
      return true;
    },
    [isDemoMode, runWrite]
  );

  const patchMockup = useCallback(
    async (
      projectId: string,
      mockupId: string,
      patch: Partial<MockupInput>
    ) => {
      const current = allMockupsRef.current.find(
        (m) => m.projectId === projectId && m.id === mockupId
      );
      if (!current) return false;

      const mergedInput: MockupInput = {
        name: patch.name ?? current.name,
        location: patch.location ?? current.location,
        internalOwner: patch.internalOwner ?? current.internalOwner,
        responsibleCompany:
          patch.responsibleCompany ?? current.responsibleCompany,
        materialIds: patch.materialIds ?? current.materialIds,
        materialSupplies: patch.materialSupplies ?? current.materialSupplies,
        customMaterials: patch.customMaterials ?? current.customMaterials,
        scope: patch.scope ?? current.scope,
        plannedDate: patch.plannedDate ?? current.plannedDate,
        completedDate: patch.completedDate ?? current.completedDate,
        submittalsStatus: patch.submittalsStatus ?? current.submittalsStatus,
        submittalsDate: patch.submittalsDate ?? current.submittalsDate,
        reviewer: patch.reviewer ?? current.reviewer,
        status: patch.status ?? current.status,
        reviewResult: patch.reviewResult ?? current.reviewResult,
        comments: patch.comments ?? current.comments,
        evidenceLinks: patch.evidenceLinks ?? current.evidenceLinks,
        nextAction: patch.nextAction ?? current.nextAction,
        nextActionDate: patch.nextActionDate ?? current.nextActionDate,
      };

      const updated: MockupItem = {
        ...current,
        ...sanitizeInput(mergedInput),
        updatedAt: new Date().toISOString(),
      };

      const next = allMockupsRef.current.map((m) =>
        m.projectId === projectId && m.id === mockupId ? updated : m
      );
      allMockupsRef.current = next;
      setAllMockups(next);

      if (!isDemoMode) {
        const ok = await runWrite(() => updateMockupDoc(updated));
        if (!ok) return false;
      }
      return true;
    },
    [isDemoMode, runWrite]
  );

  const deleteMockup = useCallback(
    async (projectId: string, mockupId: string) => {
      if (!isDemoMode) {
        const ok = await runWrite(() => deleteMockupDoc(projectId, mockupId));
        if (!ok) return false;
      }
      const next = allMockupsRef.current.filter(
        (m) => !(m.projectId === projectId && m.id === mockupId)
      );
      allMockupsRef.current = next;
      setAllMockups(next);
      return true;
    },
    [isDemoMode, runWrite]
  );

  const value: MockupsContextValue = {
    mockups,
    isLoading: isLoading || (requested && appLoading),
    isLoaded: loadedFor !== null,
    isSaving: pendingWrites > 0,
    error,
    clearError,
    ensureLoaded,
    reload,
    getMockup,
    nextCodeForProject,
    isCodeTaken,
    createMockup,
    updateMockup,
    patchMockup,
    deleteMockup,
  };

  return (
    <MockupsContext.Provider value={value}>{children}</MockupsContext.Provider>
  );
}

export function useMockups() {
  const ctx = useContext(MockupsContext);
  if (!ctx) {
    throw new Error("useMockups must be used inside MockupsProvider");
  }
  return ctx;
}
