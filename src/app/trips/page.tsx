import type { Metadata } from "next";
import Link from "next/link";
import { FlapText } from "@/components/FlapText";
import { getUser } from "@/lib/auth";
import { addDays, dateText, daysUntil, placeNames, status } from "@/lib/trip";
import { listTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Trips" };

export default async function Page() {
  const user = await getUser();
  const all = user ? await listTrips(user.id) : [];
  const over = (t: (typeof all)[number]) => daysUntil(addDays(t.startDate, t.plan.days.length)) <= 0;
  const rows = [...all.filter((t) => !over(t)).sort((a, b) => a.startDate.localeCompare(b.startDate)), ...all.filter(over).sort((a, b) => b.startDate.localeCompare(a.startDate))];
  return (
    <main className="px-4 pb-16 pt-[3vh] sm:px-8">
      <h1 className="display text-[clamp(2.9rem,8.2vw,6.4rem)]">Departures</h1>
      {user?.isAnonymous && rows.length > 0 && <p className="mt-4 max-w-prose text-lg font-medium">You&apos;re flying as a guest, so these trips live in this browser for 30 days. <Link className="link font-bold" href="/sign-up">Create an account</Link> to keep them.</p>}
      {rows.length === 0 ? (
        <div className="mt-10">
          <p className="max-w-prose text-xl font-medium">The board is empty. Pick a city and it will show up here.</p>
          <Link className="btn mt-6 min-h-14 px-7 text-lg" href="/">Plan a trip</Link>
        </div>
      ) : (
        <ul className="mt-9 space-y-3">
          {rows.map((t, r) => {
            const to = t.cities[0].city;
            return (
              <li key={t.id}>
                <Link href={`/trips/${t.id}`} className="group flex flex-wrap items-center gap-x-7 gap-y-1.5 rounded-xl py-2 text-[clamp(1.05rem,2.05vw,1.9rem)] sm:flex-nowrap">
                  <FlapText text={dateText(t.startDate)} size={6} delay={r * 110} />
                  <span className="order-last sm:order-none"><FlapText text={to.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")} size={13} delay={r * 110 + 90} /></span>
                  <FlapText text={to.code || "   "} size={3} delay={r * 110 + 180} />
                  <span className="sr-only whitespace-nowrap text-xl font-bold group-hover:underline group-hover:decoration-[3px] group-hover:underline-offset-4 lg:not-sr-only">{status(t.startDate, t.plan.days.length)}{t.cities.length > 1 && `, then ${placeNames(t.cities.slice(1))}`}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
