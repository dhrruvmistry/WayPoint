import type { Metadata } from "next";
import Link from "next/link";
import { TripList } from "@/components/TripList";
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
    <main className="px-4 pb-16 pt-[7vh] sm:px-8">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]"><span className="lift"><span>Trips</span></span></h1>
      {user?.isAnonymous && rows.length > 0 && <p className="mt-4 max-w-prose text-lg">You&apos;re using WayPoint as a guest, so these trips stay in this browser for 30 days. <Link className="link font-semibold" href="/sign-up">Create an account</Link> to keep them.</p>}
      {rows.length === 0 ? (
        <div className="mt-10">
          <p className="max-w-prose text-lg">No trips yet. Pick a city and your plan will show up here.</p>
          <Link className="btn mt-6" href="/">Plan a trip</Link>
        </div>
      ) : (
        <TripList rows={rows.map((t) => ({
          id: t.id, name: placeNames(t.cities), date: dateText(t.startDate, { day: "numeric", month: "short", year: "numeric" }), when: status(t.startDate, t.plan.days.length),
          image: t.plan.days.flatMap((d) => d.stops).find((x) => x.image)?.image ?? null,
        }))} />
      )}
    </main>
  );
}
