import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Header } from "@/components/Header";
import { Wipe } from "@/components/Wipe";
import { LIVERIES, liveryVars } from "@/lib/liveries";
import { NAME } from "@/lib/name";
import { liveryScript } from "@/lib/livery-script";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: { default: `${NAME}: plan a trip by flying there`, template: `%s | ${NAME}` },
  description: "Pick a city and fly there on a 3D globe. By the time you land, your days are planned with real places, routes, weather and costs.",
};
export const viewport: Viewport = { themeColor: LIVERIES[0].sky, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={liveryVars(LIVERIES[0]) as React.CSSProperties} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: liveryScript }} /></head>
      <body className="min-h-dvh">
        <Header />
        {children}
        <Wipe />
        <Toaster position="top-center" toastOptions={{ style: { background: "var(--action)", color: "var(--action-ink)", border: 0, borderRadius: 14, fontFamily: "inherit", fontWeight: 600, fontSize: "0.95rem" } }} />
      </body>
    </html>
  );
}
