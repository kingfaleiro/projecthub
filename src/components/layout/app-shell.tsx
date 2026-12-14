"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ClipboardCheck,
  Database,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "./theme-switcher";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "mch:sidebar-collapsed";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { projects, isDemoMode, firebaseReady, user, resetDemoData, signOutUser } =
    useAppStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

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

  const urlProjectId = pathname === "/project" ? searchParams.get("id") : null;
  const activeTab =
    pathname === "/project" ? searchParams.get("tab") ?? "overview" : null;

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
    overview: "Overview",
    materials: "Material Check",
    vendors: "Vendor Comparison",
  };

  const sidebarContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#0F1623] border-r border-slate-200 dark:border-slate-800">
        {/* Brand + Collapse Toggle */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-slate-200 dark:border-slate-800 px-3",
            isCompact ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white">
              <Building2 className="h-4 w-4" />
            </div>
            {!isCompact && (
              <div className="truncate leading-tight">
                <span className="block truncate text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  Material Control Hub
                </span>
                <span className="block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Construction Finance
                </span>
              </div>
            )}
          </Link>

          {!isMobile && !isCompact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Recolher sidebar"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Expand Button when Collapsed */}
        {!isMobile && isCompact && (
          <div className="flex justify-center border-b border-slate-200 py-2 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expandir sidebar"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick Project Selector */}
        {!isCompact && (
          <div className="border-b border-slate-200 p-3 dark:border-slate-800">
            <label
              htmlFor="sidebar-project-select"
              className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              Projeto Ativo
            </label>
            <select
              id="sidebar-project-select"
              value={currentProjectInView?.id ?? activeProject?.id ?? ""}
              onChange={(e) => handleProjectSwitch(e.target.value)}
              disabled={projects.length === 0}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:border-teal-500"
            >
              {projects.length === 0 ? (
                <option value="">Sem projetos</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.revision})
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {/* Workspace Section */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Geral
              </p>
            )}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              title="Portfólio de Projetos"
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                pathname === "/"
                  ? "bg-teal-50 text-[#0F766E] dark:bg-teal-500/15 dark:text-teal-400"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100",
                isCompact && "justify-center px-0"
              )}
            >
              <FolderKanban className="h-4 w-4 shrink-0" />
              {!isCompact && <span className="truncate">Portfólio de Projetos</span>}
            </Link>
          </div>

          {/* Active Project Tabs */}
          {activeProject && (
            <div className="space-y-1">
              {!isCompact && (
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Controle do Projeto
                </p>
              )}

              {(
                [
                  {
                    key: "overview",
                    label: "Overview",
                    icon: LayoutDashboard,
                    count: null,
                  },
                  {
                    key: "materials",
                    label: "Material Check",
                    icon: ClipboardCheck,
                    count: activeProject.materials.length,
                  },
                  {
                    key: "vendors",
                    label: "Vendor Comparison",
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
                        ? "bg-teal-50 text-[#0F766E] dark:bg-teal-500/15 dark:text-teal-400"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100",
                      isCompact && "justify-center px-0"
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && item.count !== null && (
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                          isActive
                            ? "bg-teal-100 text-[#0F766E] dark:bg-teal-500/25 dark:text-teal-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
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

          {/* Account & Firebase */}
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Sistema
              </p>
            )}
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              title="Acesso & Firebase"
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                pathname === "/login"
                  ? "bg-teal-50 text-[#0F766E] dark:bg-teal-500/15 dark:text-teal-400"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100",
                isCompact && "justify-center px-0"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!isCompact && <span className="truncate">Acesso &amp; Firebase</span>}
            </Link>
          </div>
        </nav>

        {/* Bottom: Theme Switcher + Account Footer */}
        <div className="space-y-2.5 border-t border-slate-200 p-3 dark:border-slate-800">
          <ThemeSwitcher collapsed={isCompact} />

          {!isCompact ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                  {user?.displayName || "Modo Demo"}
                </p>
                <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {isDemoMode
                    ? firebaseReady
                      ? "Offline • Demo local"
                      : "Demo local"
                    : user?.email}
                </p>
              </div>
              {isDemoMode ? (
                <Link href="/login" title="Entrar com Firebase">
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <LogIn className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  title="Sair"
                  onClick={() => signOutUser()}
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ) : (
            <div className="flex justify-center">
              {isDemoMode ? (
                <Link href="/login" title="Entrar">
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <LogIn className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  title="Sair"
                  onClick={() => signOutUser()}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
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
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]" />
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
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-[#0B0F17]/95">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Breadcrumbs */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs min-w-0"
            >
              <Link
                href="/"
                className={cn(
                  "font-medium transition-colors truncate",
                  pathname === "/"
                    ? "text-slate-900 dark:text-slate-100"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                Portfólio
              </Link>

              {pathname === "/project" && currentProjectInView && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <Link
                    href={`/project?id=${currentProjectInView.id}&tab=overview`}
                    className="truncate font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 max-w-[200px] sm:max-w-xs"
                  >
                    {currentProjectInView.name}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {tabLabelMap[activeTab ?? "overview"] ?? "Overview"}
                  </span>
                  <Badge
                    variant="default"
                    className="ml-1 hidden font-mono text-[10px] sm:inline-flex"
                  >
                    {currentProjectInView.revision}
                  </Badge>
                </>
              )}

              {pathname === "/login" && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Acesso &amp; Firebase
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDemoMode ? (
              <>
                <Badge variant="warning" className="hidden sm:inline-flex">
                  <Database className="h-3 w-3" />
                  Modo Demo
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetDemoData}
                  title="Restaurar dados de demonstração"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Resetar</span>
                </Button>
                <Link href="/login">
                  <Button variant="outline" size="sm">
                    <LogIn className="h-3.5 w-3.5" />
                    Entrar
                  </Button>
                </Link>
              </>
            ) : (
              <Badge variant="success" className="hidden sm:inline-flex">
                <Database className="h-3 w-3" />
                Firestore Sincronizado
              </Badge>
            )}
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
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17]" />
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
