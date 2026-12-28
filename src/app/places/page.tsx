import type { Metadata } from "next";
import Link from "next/link";
import { Roll } from "@/components/Roll";
import { getUser } from "@/lib/auth";
import type { City } from "@/lib/city";
import { coverOf } from "@/lib/cover";
import { distanceKm, flightHours } from "@/lib/geo";
import { addDays, dateText, daysUntil } from "@/lib/trip";
import { listTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Places" };
type Visit = { country: string; city: string; date: string; been: boolean; image: string | null };

export default async function Page() {
  const user = await getUser();
  const trips = user ? await listTrips(user.id) : [];
  const seen = new Map<string, Visit & { at: City }>();
  let km = 0, hours = 0;
  for (const t of [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    let at = 0;
    const hops = [t.origin, ...t.cities.map((c) => c.city), t.origin];
    hops.slice(1).forEach((c, i) => { const d = distanceKm(hops[i], c); km += d; hours += flightHours(d); });
    for (const c of t.cities) {
      const date = addDays(t.startDate, at);
      at += c.days;
      const s = { country: c.city.country, city: c.city.name, date, been: daysUntil(date) <= 0, image: null, at: c.city };
      if (!seen.has(s.city)) seen.set(s.city, s);
    }
  }
  const visits: Visit[] = await Promise.all([...seen.values()].map(async ({ at, ...v }) => ({ ...v, image: (await coverOf(at))?.src ?? null })));
  const countries = Map.groupBy(visits, (v) => v.country);
  const round = km / 40_075;
  return (
    <main className="gutter pb-24 pt-[6vh]">
      <h1 className="display text-[clamp(3.6rem,10vw,9rem)]"><Roll text="Places" /></h1>
      {visits.length === 0 ? (
        <div className="mt-6">
          <p className="max-w-prose text-lg">Every city you plan is listed here by country, with when you went or when you&apos;re going.</p>
          <Link className="btn mt-6" href="/">Plan a trip</Link>
        </div>
      ) : (
        <>
          <p className="title mt-8 max-w-[44ch] text-[clamp(1.4rem,2.3vw,2rem)] !font-medium leading-[1.2]">
            {visits.length} {visits.length === 1 ? "city" : "cities"} in {countries.size} {countries.size === 1 ? "country" : "countries"}. {Math.round(km).toLocaleString("en-GB")} km there and back, about {Math.round(hours)} hours by air, {round >= 1 ? `${round.toFixed(1)} times round the Earth` : `${Math.max(1, Math.round(round * 100))}% of the way round the Earth`}.
          </p>
          <dl className="mt-14 space-y-14">
            {[...countries].sort(([a], [b]) => a.localeCompare(b)).map(([country, list]) => (
              <div key={country} className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <dt className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">{country}</dt>
                <dd className={`grid gap-x-5 gap-y-7 ${list.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {list.map((v, i) => (
                    <div key={v.city}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <div className={`unveil rounded-[14px] bg-mist ${list.length > 1 ? "aspect-[3/2]" : "aspect-[3/2] lg:aspect-[2/1]"}`} style={{ "--i": i } as React.CSSProperties}>{v.image && <img src={v.image} alt="" className="h-full w-full object-cover" />}</div>
                      <p className="mt-3 flex items-baseline justify-between gap-4"><span className="title text-xl">{v.city}</span><span className="soft">{v.been ? "" : "Planned, "}{dateText(v.date, { month: "short", year: "numeric" })}</span></p>
                    </div>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </main>
  );
}
