import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { MockupsProvider } from "@/lib/mockups-store";
import { LocaleProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AppShell } from "@/components/layout/app-shell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://material-control-hub-1acdd.web.app"),
  title: "BuildCore — Material Control Hub",
  description:
    "BuildCore: plataforma corporativa de controle financeiro de materiais, conferência MBT e comparativo de cotações de fornecedores para projetos de construção.",
  icons: {
    icon: "/brand/favicon.png",
    apple: "/brand/favicon.png",
  },
  openGraph: {
    title: "BuildCore — Material Control Hub",
    description:
      "Controle financeiro de materiais, conferência MBT e comparativo de fornecedores para projetos de construção.",
    images: ["/brand/buildcore-og.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${plusJakartaSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 antialiased dark:bg-[#090D16] dark:text-[#F8FAFC]">
        <ThemeProvider>
          <LocaleProvider>
            <AppProvider>
              <MockupsProvider>
                <AppShell>{children}</AppShell>
              </MockupsProvider>
            </AppProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
