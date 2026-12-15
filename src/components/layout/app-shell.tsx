"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Database,
  FolderKanban,
  Globe,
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
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { BuildCoreLogo } from "@/components/ui/buildcore-logo";
import { ThemeSwitcher } from "./theme-switcher";
import { LanguageToggle } from "./language-toggle";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "buildcore:sidebar-collapsed";

function AuthLoadingSplash({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] px-4 text-slate-900 dark:bg-[#090D16] dark:text-[#F8FAFC]">
      <BuildCoreLogo size="lg" />
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B82F6] dark:text-[#22D3EE]" />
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
    user,
    signOutUser,
  } = useAppStore();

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
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
  };

  const initials = (user?.displayName || user?.email || "BC")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const sidebarContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-[#1F2937] dark:bg-[#111827]">
        {/* BuildCore Logo + Collapse Toggle */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-slate-200 px-3 dark:border-[#1F2937]",
            isCompact ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="min-w-0"
          >
            <BuildCoreLogo compact={isCompact} />
          </Link>

          {!isMobile && !isCompact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title={t("nav.collapseSidebar")}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] cursor-pointer"
            >
              <X className="h-4 w-4" />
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
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick Project Selector */}
        {!isCompact && (
          <div className="border-b border-slate-200 p-3 dark:border-[#1F2937]">
            <label
              htmlFor="sidebar-project-select"
              className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" />
              {t("nav.activeProject")}
            </label>
            <select
              id="sidebar-project-select"
              value={currentProjectInView?.id ?? activeProject?.id ?? ""}
              onChange={(e) => handleProjectSwitch(e.target.value)}
              disabled={projects.length === 0}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-slate-700 dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16]"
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

        {/* Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]/80">
                {t("nav.general")}
              </p>
            )}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              title={t("nav.portfolio")}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                pathname === "/"
                  ? "bg-blue-50 text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/30"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <FolderKanban
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/" ? "text-[#3B82F6] dark:text-[#22D3EE]" : ""
                )}
              />
              {!isCompact && (
                <span className="truncate">{t("nav.portfolio")}</span>
              )}
            </Link>
          </div>

          {activeProject && (
            <div className="space-y-1">
              {!isCompact && (
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]/80">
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
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === "/project" &&
                  urlProjectId === activeProject.id &&
                  (activeTab ?? "overview") === item.key;

                return (
                  <Link
                    key={item.key}
                    href={`/project?id=${activeProject.id}&tab=${item.key}`}
                    onClick={() => setMobileOpen(false)}
                    title={item.label}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                      isActive
                        ? "bg-blue-50 text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/30"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                      isCompact && "justify-center px-0"
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#3B82F6] dark:text-[#22D3EE]" : ""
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
                            ? "bg-blue-100 text-[#2563EB] dark:bg-[#3B82F6]/25 dark:text-[#22D3EE]"
                            : "bg-slate-100 text-slate-600 dark:bg-[#1F2937] dark:text-[#94A3B8]"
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

          {/* System / Profile Settings Link */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]/80">
                {t("nav.system")}
              </p>
            )}
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              title={t("nav.settings")}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                pathname === "/settings"
                  ? "bg-blue-50 text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#F8FAFC] dark:ring-1 dark:ring-[#3B82F6]/30"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937]/70 dark:hover:text-[#F8FAFC]",
                isCompact && "justify-center px-0"
              )}
            >
              <Settings
                className={cn(
                  "h-4 w-4 shrink-0",
                  pathname === "/settings"
                    ? "text-[#3B82F6] dark:text-[#22D3EE]"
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
          ref={sidebarMenuRef}
          className="relative space-y-2.5 border-t border-slate-200 p-3 dark:border-[#1F2937]"
        >
          <ThemeSwitcher collapsed={isCompact} />

          {/* Profile Popover Menu */}
          {profileMenuOpen && (
            <div
              className={cn(
                "absolute bottom-[74px] z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-[#1F2937] dark:bg-[#111827]",
                isCompact ? "left-14" : "left-3 right-3 w-auto"
              )}
            >
              <div className="border-b border-slate-100 px-2.5 py-2 dark:border-[#1F2937]">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {user?.displayName || "User"}
                </p>
                <p className="truncate text-[10px] text-slate-500 dark:text-[#94A3B8]">
                  {user?.jobTitle || user?.email}
                </p>
              </div>

              <div className="py-1">
                <Link
                  href="/settings"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setMobileOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-[#F8FAFC] dark:hover:bg-[#1F2937]"
                >
                  <UserCog className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#22D3EE]" />
                  {t("nav.settings")}
                </Link>

                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                    <Globe className="h-3.5 w-3.5" />
                    {t("nav.language")}
                  </span>
                  <LanguageToggle />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-1 dark:border-[#1F2937]">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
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
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition-colors hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#090D16] dark:hover:border-slate-700 cursor-pointer",
              isCompact && "justify-center px-0"
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#3B82F6]/30 bg-[#3B82F6]/15 font-display text-[11px] font-bold text-[#3B82F6] dark:text-[#22D3EE]">
              {initials}
            </span>
            {!isCompact && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {user?.displayName || "User"}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-[#94A3B8]">
                    {user?.email}
                  </p>
                </div>
                <ChevronUp
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform dark:text-[#94A3B8]",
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
      {/* Fixed Desktop Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-[#090D16]/75 backdrop-blur-[1px]" />
          <aside className="relative z-10 w-68 max-w-[85vw]">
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
        {/* Clean Sticky Breadcrumb Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-[#1F2937] dark:bg-[#111827]/95">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t("nav.openMenu")}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-xs"
            >
              <Link
                href="/"
                className={cn(
                  "truncate font-medium transition-colors",
                  pathname === "/"
                    ? "text-slate-900 dark:text-[#F8FAFC]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                {t("nav.portfolioShort")}
              </Link>

              {pathname === "/project" && currentProjectInView && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <Link
                    href={`/project?id=${currentProjectInView.id}&tab=overview`}
                    className="max-w-[200px] truncate font-medium text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] sm:max-w-xs"
                  >
                    {currentProjectInView.name}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <span className="whitespace-nowrap font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {tabLabelMap[activeTab ?? "overview"] ?? t("nav.overview")}
                  </span>
                  <Badge
                    variant="info"
                    className="ml-1 hidden font-mono text-[10px] sm:inline-flex"
                  >
                    {currentProjectInView.revision}
                  </Badge>
                </>
              )}

              {pathname === "/settings" && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <span className="whitespace-nowrap font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("nav.settings")}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="success" className="hidden md:inline-flex">
              <Database className="h-3 w-3" />
              {t("nav.firestoreLive")}
            </Badge>

            <LanguageToggle compact />

            {/* Header Profile Dropdown */}
            <div ref={headerMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setHeaderMenuOpen((v) => !v)}
                aria-label={t("nav.profileMenu")}
                className="flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937] cursor-pointer"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#3B82F6]/15 font-display text-[10px] font-bold text-[#3B82F6] dark:text-[#22D3EE]">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {user?.displayName || t("nav.settingsShort")}
                </span>
              </button>

              {headerMenuOpen && (
                <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-[#1F2937] dark:bg-[#111827]">
                  <div className="border-b border-slate-100 px-2.5 py-2 dark:border-[#1F2937]">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {user?.displayName || "User"}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-[#94A3B8]">
                      {user?.email}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      href="/settings"
                      onClick={() => setHeaderMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-[#F8FAFC] dark:hover:bg-[#1F2937]"
                    >
                      <UserCog className="h-3.5 w-3.5 text-[#3B82F6] dark:text-[#22D3EE]" />
                      {t("nav.settings")}
                    </Link>
                    <div className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                        <Globe className="h-3.5 w-3.5" />
                        {t("nav.language")}
                      </span>
                      <LanguageToggle />
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-1 dark:border-[#1F2937]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t("nav.signOutAccount")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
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
