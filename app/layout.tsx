import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { AppSidebarServer } from "@/components/app-sidebar-server";
import { BottomNav } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { SwRegister } from "@/components/sw-register";
import { ThemeProvider } from "@/components/theme-provider";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description: `${APP_TAGLINE} Biblioteca particular para livros, e-books, mangás e manhwas.`,
  applicationName: APP_NAME,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF7F0" },
    { media: "(prefers-color-scheme: dark)", color: "#17131F" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${fraunces.variable} ${nunito.variable}`}
    >
      <body className="antialiased selection:bg-accent selection:text-accent-ink">
        <ThemeProvider>
          <SwRegister />
          <div className="flex min-h-dvh w-full pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[calc(5.25rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:pb-0">
            <Suspense fallback={null}>
              <AppSidebarServer />
            </Suspense>

            <div className="flex min-w-0 flex-1 flex-col">
              <AppHeader />
              <OfflineBanner />
              <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-8 md:px-8 md:pt-5">
                {children}
              </main>
            </div>
          </div>

          <Suspense fallback={null}>
            <BottomNav />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
