"use client";
import { LogOut, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { NAME } from "@/lib/name";
import { setTheme, useTheme } from "@/lib/theme";

/** The mark: a route that turns at a point. */
const Mark = () => (
  <svg viewBox="0 0 28 24" className="h-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 4l6.5 16L14 8.5M17.4 13.8L19.8 20 26 4" /><circle cx="14" cy="7" r="3" fill="var(--accent)" stroke="none" />
  </svg>
);

export function Header() {
  const { data } = authClient.useSession();
  const router = useRouter();
  const path = usePathname();
  const theme = useTheme();
  const member = data && !data.user.isAnonymous;
  const item = (href: string, label: string) => (
    <Link href={href} aria-current={path === href ? "page" : undefined} className="whitespace-nowrap rounded-[10px] px-2.5 py-2 font-medium transition-colors hover:bg-tint aria-[current]:text-accent sm:px-3.5">{label}</Link>
  );
  return (
    <header className="no-print relative z-30 flex h-16 items-center justify-between gap-2 border-b border-line bg-page px-4 sm:px-8">
      <Link href="/" className="title flex items-center gap-2 rounded text-lg" aria-label={`${NAME}, home`}><Mark /><span className="max-[22rem]:hidden">{NAME}</span></Link>
      <nav aria-label="Main" className="flex items-center text-[0.95rem]">
        {item("/trips", "Trips")}
        {item("/places", "Places")}
        {member ? (
          <button className="btn-icon" title={`Sign out ${data.user.name}`} aria-label="Sign out" onClick={async () => { await authClient.signOut(); router.push("/"); router.refresh(); }}><LogOut size={18} /></button>
        ) : item("/sign-in", "Sign in")}
        <button className="btn-icon" aria-label="Switch between light and dark" title="Light or dark" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setTheme(theme === "dark" ? "light" : "dark", { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}>
          <span className="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:transition-transform [&>*]:duration-500">
            <Sun size={18} className="scale-0 -rotate-90 dark:scale-100 dark:rotate-0" /><Moon size={18} className="dark:scale-0 dark:rotate-90" />
          </span>
        </button>
      </nav>
    </header>
  );
}
