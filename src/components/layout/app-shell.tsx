"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  FolderKanban,
  Globe,
  HardDrive,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  UserCog,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useMockups } from "@/lib/mockups-store";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { BuildCoreLogo } from "@/components/ui/buildcore-logo";
import { APP_VERSION_LABEL } from "@/lib/app-version";
import { ThemeSwitcher } from "./theme-switcher";
import { LanguageToggle } from "./language-toggle";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "buildcore:sidebar-collapsed";

function AuthLoadingSplash({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] px-4 text-slate-900 dark:bg-[#090D16] dark:text-[#F8FAFC]"
    >
      <BuildCoreLogo size="lg" />
      <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
        <Loader2
          className="h-3.5 w-3.5 animate-spin text-[#2563EB] dark:text-[#22D3EE]"
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
    </div>
  );
}

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const {
    projects,
    authResolved,
    isAuthenticated,
    firebaseReady,
    isDemoMode,
    syncStatus,
    user,
    signOutUser,
  } = useAppStore();
  const {
    mockups,
    isLoaded: mockupsLoaded,
    isSaving: mockupsSaving,
    error: mockupsError,
  } = useMockups();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  const sidebarMenuRef = useRef<HTMLDivElement>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  const isLoginRoute = pathname === "/login";
  const requiresLogin = firebaseReady && !isAuthenticated;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  // Close mobile drawer on route or query change
  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
    setHeaderMenuOpen(false);
  }, [pathname, searchParams]);

  // Close popovers & drawer on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        sidebarMenuRef.current &&
        !sidebarMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setHeaderMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setHeaderMenuOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!authResolved || !firebaseReady) return;
    if (!isAuthenticated && !isLoginRoute) {
      router.replace("/login");
    } else if (isAuthenticated && isLoginRoute) {
      router.replace("/");
    }
  }, [authResolved, firebaseReady, isAuthenticated, isLoginRoute, router]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    setHeaderMenuOpen(false);
    setMobileOpen(false);
    await signOutUser();
    router.replace("/login");
  };

  if (!authResolved) {
    return <AuthLoadingSplash label={t("nav.verifyingSession")} />;
  }

  if (requiresLogin) {
    if (!isLoginRoute) {
      return <AuthLoadingSplash label={t("nav.redirectingLogin")} />;
    }
    return <>{children}</>;
  }

  if (isLoginRoute && isAuthenticated) {
    return <AuthLoadingSplash label={t("nav.openingApp")} />;
  }

  const isProjectRoute =
    pathname === "/project" || pathname === "/project/import";
  const urlProjectId = isProjectRoute ? searchParams.get("id") : null;
  const activeTab =
    pathname === "/project"
      ? searchParams.get("tab") ?? "overview"
      : pathname === "/project/import"
        ? "materials"
        : null;

  const activeProject =
    (urlProjectId ? projects.find((p) => p.id === urlProjectId) : null) ??
    projects[0] ??
    null;

  const currentProjectInView = urlProjectId
    ? projects.find((p) => p.id === urlProjectId) ?? null
    : null;

  const handleProjectSwitch = (nextProjectId: string) => {
    if (!nextProjectId) {
      router.push("/");
      return;
    }
    const targetTab = activeTab ?? "overview";
    router.push(`/project?id=${nextProjectId}&tab=${targetTab}`);
    setMobileOpen(false);
  };

  const tabLabelMap: Record<string, string> = {
    overview: t("nav.overview"),
    materials: t("nav.materialCheck"),
    vendors: t("nav.vendorComparison"),
    mockups: t("nav.mockups"),
  };

  const initials = (user?.displayName || user?.email || "BC")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const effectiveSyncStatus =
    syncStatus === "saving" || mockupsSaving
      ? "saving"
      : syncStatus === "error" || Boolean(mockupsError)
        ? "error"
        : syncStatus;

  // User-oriented sync/connection indicator (technical details preserved in tooltip)
  const syncBadge = isDemoMode
    ? {
        variant: "warning" as const,
        icon: HardDrive,
        label: t("nav.syncDemo"),
        tip: t("nav.syncDemoTip"),
        spin: false,
      }
    : effectiveSyncStatus === "saving"
      ? {
          variant: "cobalt" as const,
          icon: Loader2,
          label: t("nav.syncSaving"),
          tip: t("nav.syncSavingTip"),
          spin: true,
        }
      : effectiveSyncStatus === "error"
        ? {
            variant: "danger" as const,
            icon: AlertCircle,
            label: t("nav.syncError"),
            tip: t("nav.syncErrorTip"),
            spin: false,
          }
        : effectiveSyncStatus === "saved"
          ? {
              variant: "success" as const,
              icon: CheckCircle2,
              label: t("nav.syncSaved"),
              tip: t("nav.syncSavedTip"),
              spin: false,
            }
          : {
              variant: "success" as const,
              icon: CheckCircle2,
              label: t("nav.syncConnected"),
              tip: t("nav.syncConnectedTip"),
              spin: false,
            };

  const SyncIcon = syncBadge.icon;

  const sidebarContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    const selectId = isMobile
      ? "mobile-sidebar-project-select"
      : "desktop-sidebar-project-select";

    return (
      <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-[#1F2937] dark:bg-[#111827]">
        {/* BuildCore Logo + Collapse / Close Toggle */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-slate-200 px-3 dark:border-[#1F2937]",
            isCompact ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            title={`BuildCore ${APP_VERSION_LABEL}`}
            className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <BuildCoreLogo compact={isCompact} />
            {!isCompact && (
              <span
                aria-label={`Version ${APP_VERSION_LABEL}`}
                className="shrink-0 rounded-md border border-slate-200/90 bg-slate-100/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tracking-tight text-slate-600 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#94A3B8]"
              >
                {APP_VERSION_LABEL}
              </span>
            )}
          </Link>

          {!isMobile && !isCompact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title={t("nav.collapseSidebar")}
              aria-label={t("nav.collapseSidebar")}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t("a11y.closeMenu")}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Expand Button when Collapsed */}
        {!isMobile && isCompact && (
          <div className="flex justify-center border-b border-slate-200 py-2 dark:border-[#1F2937]">
            <button
              type="button"
              onClick={toggleCollapsed}
              title={t("nav.expandSidebar")}
              aria-label={t("nav.expandSidebar")}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav
          aria-label={t("a11y.primaryNav")}
          className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3.5"
        >
          {/* Global Navigation */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t("nav.general")}
              </p>
            )}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              title={t("nav.portfolio")}
              aria-current={pathname === "/" ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                pathname === "/"
                  ? "bg-blue-50 font-semibold text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/35"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <FolderKanban
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/" ? "text-[#2563EB] dark:text-[#22D3EE]" : ""
                )}
              />
              {!isCompact && (
                <span className="truncate">{t("nav.portfolio")}</span>
              )}
            </Link>
            <Link
              href="/analytics"
              onClick={() => setMobileOpen(false)}
              title={t("nav.analytics")}
              aria-current={pathname === "/analytics" ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                pathname === "/analytics"
                  ? "bg-blue-50 font-semibold text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/35"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <BarChart3
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/analytics"
                    ? "text-[#2563EB] dark:text-[#22D3EE]"
                    : ""
                )}
              />
              {!isCompact && (
                <span className="truncate">{t("nav.analytics")}</span>
              )}
            </Link>
            <Link
              href="/mockups"
              onClick={() => setMobileOpen(false)}
              title={t("nav.mockups")}
              aria-current={pathname === "/mockups" ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                pathname === "/mockups"
                  ? "bg-blue-50 font-semibold text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/35"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <Layers
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/mockups"
                    ? "text-[#2563EB] dark:text-[#22D3EE]"
                    : ""
                )}
              />
              {!isCompact && (
                <span className="truncate">{t("nav.mockups")}</span>
              )}
            </Link>
          </div>

          {/* Project Context Block (Selector + Project-scoped Nav visually grouped) */}
          <div
            className={cn(
              !isCompact &&
                "space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-[#0B111E]"
            )}
          >
            {!isCompact && (
              <div>
                <label
                  htmlFor={selectId}
                  className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#2563EB] dark:bg-[#22D3EE]"
                    aria-hidden="true"
                  />
                  {t("nav.activeProject")}
                </label>
                <select
                  id={selectId}
                  value={currentProjectInView?.id ?? activeProject?.id ?? ""}
                  onChange={(e) => handleProjectSwitch(e.target.value)}
                  disabled={projects.length === 0}
                  className="h-8 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-slate-600 dark:focus-visible:border-[#60A5FA]"
                >
                  {projects.length === 0 ? (
                    <option
                      value=""
                      className="bg-white text-slate-900 dark:bg-[#111827] dark:text-[#F8FAFC]"
                    >
                      {t("nav.noProjects")}
                    </option>
                  ) : (
                    projects.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        className="bg-white text-slate-900 dark:bg-[#111827] dark:text-[#F8FAFC]"
                      >
                        {p.name} ({p.revision})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {activeProject && (
              <div className="space-y-1">
                {!isCompact && (
                  <p className="px-1.5 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t("nav.projectControl")}
                  </p>
                )}

                {(
                  [
                    {
                      key: "overview",
                      label: t("nav.overview"),
                      icon: LayoutDashboard,
                      count: null,
                    },
                    {
                      key: "materials",
                      label: t("nav.materialCheck"),
                      icon: ClipboardCheck,
                      count: activeProject.materials.length,
                    },
                    {
                      key: "vendors",
                      label: t("nav.vendorComparison"),
                      icon: Scale,
                      count: activeProject.vendors.length,
                    },
                    {
                      key: "mockups",
                      label: t("nav.mockups"),
                      icon: Layers,
                      count: mockupsLoaded
                        ? mockups.filter((m) => m.projectId === activeProject.id)
                            .length
                        : null,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    isProjectRoute &&
                    urlProjectId === activeProject.id &&
                    (activeTab ?? "overview") === item.key;

                  return (
                    <Link
                      key={item.key}
                      href={`/project?id=${activeProject.id}&tab=${item.key}`}
                      onClick={() => setMobileOpen(false)}
                      title={item.label}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-h-9 items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                        isActive
                          ? "bg-white font-semibold text-[#1D4ED8] shadow-xs ring-1 ring-slate-200 dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-[#3B82F6]/35"
                          : "text-slate-700 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                        isCompact && "justify-center px-0"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive
                              ? "text-[#2563EB] dark:text-[#22D3EE]"
                              : ""
                          )}
                        />
                        {!isCompact && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </span>
                      {!isCompact && item.count !== null && (
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                            isActive
                              ? "bg-blue-50 text-[#1D4ED8] dark:bg-[#3B82F6]/25 dark:text-[#22D3EE]"
                              : "bg-slate-200/75 text-slate-700 dark:bg-[#1F2937] dark:text-slate-300"
                          )}
                        >
                          {item.count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* System / Profile Settings Link */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t("nav.system")}
              </p>
            )}
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              title={t("nav.settings")}
              aria-current={pathname === "/settings" ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                pathname === "/settings"
                  ? "bg-blue-50 font-semibold text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/35"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <Settings
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/settings"
                    ? "text-[#2563EB] dark:text-[#22D3EE]"
                    : ""
                )}
              />
              {!isCompact && (
                <span className="truncate">{t("nav.settings")}</span>
              )}
            </Link>
          </div>
        </nav>

        {/* Bottom: Theme Switcher + Interactive Profile Menu */}
        <div
          ref={isMobile ? undefined : sidebarMenuRef}
          className="relative shrink-0 space-y-2.5 border-t border-slate-200 p-3 dark:border-[#1F2937]"
        >
          <ThemeSwitcher collapsed={isCompact} />

          {/* Profile Popover Menu */}
          {profileMenuOpen && (
            <div
              role="menu"
              aria-label={t("nav.profileMenu")}
              className={cn(
                "absolute bottom-[74px] z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[var(--shadow-popover)] dark:border-slate-700 dark:bg-[#111827]",
                isCompact ? "left-14" : "left-3 right-3 w-auto"
              )}
            >
              <div className="border-b border-slate-100 px-2.5 py-2 dark:border-[#1F2937]">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {user?.displayName || "User"}
                </p>
                <p className="truncate text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  {user?.jobTitle || user?.email}
                </p>
              </div>

              <div className="py-1">
                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setMobileOpen(false);
                  }}
                  className="flex min-h-8 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937]"
                >
                  <UserCog
                    className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                  {t("nav.settings")}
                </Link>

                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("nav.language")}
                  </span>
                  <LanguageToggle />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-1 dark:border-[#1F2937]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("nav.signOutAccount")}
                </button>
              </div>
            </div>
          )}

          {/* Profile Trigger Button */}
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-label={t("nav.profileMenu")}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            className={cn(
              "flex min-h-10 w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-800 dark:bg-[#090D16] dark:hover:border-slate-700 cursor-pointer",
              isCompact && "justify-center px-0"
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#2563EB]/30 bg-[#2563EB]/10 font-display text-[11px] font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#22D3EE]">
              {initials}
            </span>
            {!isCompact && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {user?.displayName || "User"}
                  </p>
                  <p className="truncate text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {user?.email}
                  </p>
                </div>
                <ChevronUp
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform dark:text-[#94A3B8]",
                    profileMenuOpen ? "rotate-180" : ""
                  )}
                />
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#090D16] dark:text-[#F8FAFC]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-[#2563EB] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        {t("a11y.skipToContent")}
      </a>

      {/* Fixed Desktop Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile / Tablet Drawer Sidebar */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("a11y.primaryNav")}
          className="fixed inset-0 z-50 flex lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div
            className="fixed inset-0 bg-[#090D16]/75 backdrop-blur-[1px]"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-[68px]" : "lg:pl-64"
        )}
      >
        {/* Clean Sticky Breadcrumb & Sync Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-sm sm:px-6 dark:border-[#1F2937] dark:bg-[#111827]/95">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t("nav.openMenu")}
              aria-expanded={mobileOpen}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-xs sm:gap-1.5"
            >
              <Link
                href="/"
                className={cn(
                  "shrink-0 rounded px-1 py-0.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                  pathname === "/"
                    ? "font-semibold text-slate-900 dark:text-[#F8FAFC]"
                    : isProjectRoute && currentProjectInView
                      ? "hidden text-slate-600 hover:text-slate-900 sm:inline dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                {t("nav.portfolioShort")}
              </Link>

              {isProjectRoute && currentProjectInView && (
                <>
                  <ChevronRight
                    className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <Link
                    href={`/project?id=${currentProjectInView.id}&tab=overview`}
                    className="min-w-0 max-w-[115px] truncate rounded px-1 py-0.5 font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] sm:max-w-[200px] md:max-w-xs"
                  >
                    {currentProjectInView.name}
                  </Link>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  {pathname === "/project/import" ? (
                    <>
                      <Link
                        href={`/project?id=${currentProjectInView.id}&tab=materials`}
                        className="hidden whitespace-nowrap rounded px-1 py-0.5 font-medium text-slate-600 hover:text-slate-900 sm:inline dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                      >
                        {t("nav.materialCheck")}
                      </Link>
                      <ChevronRight
                        className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {t("nav.import")}
                      </span>
                    </>
                  ) : (
                    <span className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {tabLabelMap[activeTab ?? "overview"] ?? t("nav.overview")}
                    </span>
                  )}
                </>
              )}

              {pathname === "/analytics" && (
                <>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("nav.analytics")}
                  </span>
                </>
              )}

              {pathname === "/mockups" && (
                <>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("nav.mockups")}
                  </span>
                </>
              )}

              {pathname === "/settings" && (
                <>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("nav.settings")}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* User-oriented Sync / Connection Status */}
            <Badge
              variant={syncBadge.variant}
              title={syncBadge.tip}
              role="status"
              aria-label={`${syncBadge.label} — ${syncBadge.tip}`}
              className="py-1"
            >
              <SyncIcon
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  syncBadge.spin && "animate-spin"
                )}
              />
              <span className="hidden sm:inline">{syncBadge.label}</span>
            </Badge>

            <LanguageToggle compact />

            {/* Mobile/Tablet Header Profile Dropdown (Desktop uses sidebar profile control to avoid duplication) */}
            <div ref={headerMenuRef} className="relative lg:hidden">
              <button
                type="button"
                onClick={() => setHeaderMenuOpen((v) => !v)}
                aria-label={t("nav.profileMenu")}
                aria-expanded={headerMenuOpen}
                aria-haspopup="menu"
                className="flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937] cursor-pointer"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#2563EB]/10 font-display text-[10px] font-bold text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#22D3EE]">
                  {initials}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user?.displayName || t("nav.settingsShort")}
                </span>
              </button>

              {headerMenuOpen && (
                <div
                  role="menu"
                  aria-label={t("nav.profileMenu")}
                  className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[var(--shadow-popover)] dark:border-slate-700 dark:bg-[#111827]"
                >
                  <div className="border-b border-slate-100 px-2.5 py-2 dark:border-[#1F2937]">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {user?.displayName || "User"}
                    </p>
                    <p className="truncate text-[11px] text-slate-600 dark:text-[#94A3B8]">
                      {user?.email}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setHeaderMenuOpen(false)}
                      className="flex min-h-8 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937]"
                    >
                      <UserCog
                        className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
                        aria-hidden="true"
                      />
                      {t("nav.settings")}
                    </Link>
                    <div className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("nav.language")}
                      </span>
                      <LanguageToggle />
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-1 dark:border-[#1F2937]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("nav.signOutAccount")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 focus:outline-none sm:px-6 sm:py-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AuthLoadingSplash label="BuildCore..." />}>
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
