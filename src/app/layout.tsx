import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { TopNav } from "@/components/layout/top-nav";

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
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <AppProvider>
          <TopNav />
          <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </AppProvider>
      </body>
    </html>
  );
}
