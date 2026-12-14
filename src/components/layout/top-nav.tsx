"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Database,
  LogIn,
  LogOut,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function TopNav() {
  const pathname = usePathname();
  const { isDemoMode, firebaseReady, user, resetDemoData, signOutUser } =
    useAppStore();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-[1.03]">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                Material Control Hub
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Financial &amp; Procurement Suite
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                pathname === "/"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              Portfólio de Projetos
            </Link>
            <Link
              href="/login"
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                pathname === "/login"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              Acesso &amp; Firebase
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {isDemoMode ? (
            <div className="flex items-center gap-2">
              <span
                title={
                  firebaseReady
                    ? "Firebase configurado — faça login para sincronizar no Firestore"
                    : "Rodando com dados locais no navegador até configurar .env.local com Firebase"
                }
                className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 sm:inline-flex"
              >
                <Database className="h-3 w-3" />
                Modo Demo Local
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={resetDemoData}
                title="Restaurar dados iniciais de demonstração"
                className="text-slate-500 hover:text-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Resetar Demo</span>
              </Button>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  <LogIn className="h-3.5 w-3.5" />
                  Entrar
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
                <UserCheck className="h-3 w-3" />
                {user?.displayName || user?.email}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => signOutUser()}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
