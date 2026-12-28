import type { Metadata } from "next";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { distanceKm, flightHours } from "@/lib/geo";
import { addDays, dateText, daysUntil } from "@/lib/trip";
import { listTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Places" };
type Visit = { country: string; city: string; date: string; been: boolean };

export default async function Page() {
  const user = await getUser();
  const trips = user ? await listTrips(user.id) : [];
  const seen = new Map<string, Visit>();
  let km = 0, hours = 0;
  for (const t of [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    let at = 0;
    const hops = [t.origin, ...t.cities.map((c) => c.city), t.origin];
    hops.slice(1).forEach((c, i) => { const d = distanceKm(hops[i], c); km += d; hours += flightHours(d); });
    for (const c of t.cities) {
      const date = addDays(t.startDate, at);
      at += c.days;
      const s = { country: c.city.country, city: c.city.name, date, been: daysUntil(date) <= 0 };
      if (!seen.has(s.city)) seen.set(s.city, s);
    }
  }
  const visits = [...seen.values()];
  const countries = Map.groupBy(visits, (v) => v.country);
  const round = km / 40_075;
  return (
    <main className="px-4 pb-20 pt-[7vh] sm:px-8">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]"><span className="lift"><span>Places</span></span></h1>
      {visits.length === 0 ? (
        <div className="mt-6">
          <p className="max-w-prose text-lg">Every city you plan is listed here by country, with when you went or when you&apos;re going.</p>
          <Link className="btn mt-6" href="/">Plan a trip</Link>
        </div>
      ) : (
        <>
          <p className="mt-6 max-w-3xl text-lg">
            {visits.length} {visits.length === 1 ? "city" : "cities"} in {countries.size} {countries.size === 1 ? "country" : "countries"}. {Math.round(km).toLocaleString("en-GB")} km there and back, about {Math.round(hours)} hours by air, {round >= 1 ? `${round.toFixed(1)} times round the Earth` : `${Math.max(1, Math.round(round * 100))}% of the way round the Earth`}.
          </p>
          <dl className="mt-10 border-t border-line">
            {[...countries].sort(([a], [b]) => a.localeCompare(b)).map(([country, list], i) => (
              <div key={country} className="rise grid gap-x-8 gap-y-2 border-b border-line py-6 sm:grid-cols-2" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
                <dt className="title text-2xl sm:text-3xl">{country}</dt>
                {list.map((v) => <dd key={v.city} className="flex items-baseline justify-between gap-4 text-lg sm:col-start-2"><span className="font-semibold">{v.city}</span><span className="soft">{v.been ? "" : "Planned, "}{dateText(v.date, { month: "short", year: "numeric" })}</span></dd>)}
              </div>
            ))}
          </dl>
        </>
      )}
    </main>
  );
}
