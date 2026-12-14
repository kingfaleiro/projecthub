import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "Material Control Hub — Controle Financeiro de Materiais e Cotações",
  description:
    "Plataforma corporativa para controle de orçamento MBT, conferência de quantidades e comparativo de cotações de fornecedores em múltiplos projetos de construção.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 antialiased dark:bg-[#0B0F17] dark:text-slate-100">
        <ThemeProvider>
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
