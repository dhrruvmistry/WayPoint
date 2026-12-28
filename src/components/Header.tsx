"use client";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { NAME } from "@/lib/name";
import { Mark } from "./Ribbon";

export function Header() {
  const { data } = authClient.useSession();
  const router = useRouter();
  const path = usePathname();
  const member = data && !data.user.isAnonymous;
  const item = (href: string, label: string) => (
    <Link href={href} aria-current={path === href ? "page" : undefined} className="whitespace-nowrap rounded-full px-2 py-2.5 font-semibold underline-offset-4 hover:underline aria-[current]:underline aria-[current]:decoration-[3px] sm:px-4">{label}</Link>
  );
  return (
    <header className="no-print pointer-events-none relative z-30 flex items-center justify-between gap-2 px-4 py-3 sm:px-8 sm:py-5 [&>*]:pointer-events-auto">
      <Link href="/" className="display flex items-center gap-2 rounded text-lg sm:text-2xl" aria-label={`${NAME}, home`}><Mark />{NAME}</Link>
      <nav aria-label="Main" className="flex items-center text-[0.95rem]">
        {item("/trips", "Trips")}
        {item("/passport", "Passport")}
        {member ? (
          <button className="btn-icon" title={`Sign out ${data.user.name}`} aria-label="Sign out" onClick={async () => { await authClient.signOut(); router.push("/"); router.refresh(); }}><LogOut size={19} /></button>
        ) : item("/sign-in", "Sign in")}
      </nav>
    </header>
  );
}
