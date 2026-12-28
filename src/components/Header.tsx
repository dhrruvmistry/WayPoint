"use client";
import { LogOut, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { NAME } from "@/lib/name";
import { setTheme, useTheme } from "@/lib/theme";

/** The mark: a route that turns at a point. */
const Mark = () => (
  <svg viewBox="0 0 28 24" className="h-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 4l6.5 16L14 8.5M17.4 13.8L19.8 20 26 4" /><circle cx="14" cy="7" r="3" fill="currentColor" stroke="none" />
  </svg>
);
const PLAIN = ["/trips", "/places", "/sign-in", "/sign-up"];

export function Header() {
  const { data } = authClient.useSession();
  const router = useRouter();
  const path = usePathname();
  const theme = useTheme();
  const member = data && !data.user.isAnonymous;
  const over = !PLAIN.includes(path); // every other page opens on a photo
  const item = (href: string, label: string) => (
    <Link href={href} aria-current={path === href ? "page" : undefined} className="group relative whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-3.5">
      {label}<span className="absolute inset-x-2.5 bottom-2 h-px origin-right scale-x-0 bg-current transition-transform duration-500 ease-arrive group-hover:origin-left group-hover:scale-x-100 group-aria-[current]:scale-x-100 sm:inset-x-3.5" />
    </Link>
  );
  return (
    <header className={`site-header no-print gutter z-30 flex h-[4.5rem] items-center justify-between gap-2 ${over ? "absolute inset-x-0 top-0 text-white" : "relative"}`}>
      <Link href="/" className="title flex items-center gap-2 text-xl" aria-label={`${NAME}, home`}><Mark /><span className="max-[24.3rem]:hidden">{NAME}</span></Link>
      <nav aria-label="Main" className="-mr-2 flex items-center">
        {item("/trips", "Trips")}
        {item("/places", "Places")}
        {member ? (
          <button className="btn-icon" title={`Sign out ${data.user.name}`} aria-label="Sign out" onClick={async () => { await authClient.signOut(); router.push("/"); router.refresh(); }}><LogOut size={18} /></button>
        ) : item("/sign-in", "Sign in")}
        <button className="btn-icon" aria-label="Switch between light and dark" title="Light or dark" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setTheme(theme === "dark" ? "light" : "dark", { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}>
          <span className="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:transition-transform [&>*]:duration-700 [&>*]:ease-arrive">
            <Sun size={18} className="scale-0 -rotate-90 dark:scale-100 dark:rotate-0" /><Moon size={18} className="dark:scale-0 dark:rotate-90" />
          </span>
        </button>
      </nav>
    </header>
  );
}
