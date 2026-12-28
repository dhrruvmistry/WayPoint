import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Header } from "@/components/Header";
import { NAME } from "@/lib/name";
import { PALETTES, themeCss, themeScript } from "@/lib/palette";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: { default: `${NAME}: a plan for every day of your trip`, template: `%s | ${NAME}` },
  description: "Pick a city and get a day-by-day plan with real places, walking routes, weather and costs.",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: PALETTES.light.page }, { media: "(prefers-color-scheme: dark)", color: PALETTES.dark.page }], viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><style dangerouslySetInnerHTML={{ __html: themeCss }} /><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-dvh">
        <Header />
        {children}
        <Toaster position="top-center" toastOptions={{ style: { background: "var(--ink)", color: "var(--page)", border: 0, borderRadius: 12, fontFamily: "inherit", fontWeight: 600, fontSize: "0.95rem" } }} />
      </body>
    </html>
  );
}
