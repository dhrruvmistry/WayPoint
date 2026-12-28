import type { Metadata } from "next";
import Link from "next/link";
import { Ribbon } from "@/components/Ribbon";
import { getUser } from "@/lib/auth";
import { distanceKm, flightHours } from "@/lib/geo";
import { addDays, dateText, daysUntil } from "@/lib/trip";
import { listTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Passport" };
type Stamp = { country: string; city: string; code: string; date: string; been: boolean };
const SHAPES = [
  <rect key="a" x="6" y="22" width="188" height="116" rx="10" />, <ellipse key="b" cx="100" cy="80" rx="94" ry="66" />, <circle key="c" cx="100" cy="80" r="74" />,
  <path key="d" d="M50 10H150L194 80L150 150H50L6 80Z" />, <path key="e" d="M100 6L186 146H14Z" transform="translate(0 2) scale(1 1)" />,
];
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

function StampMark({ s, i }: { s: Stamp; i: number }) {
  const h = hash(s.country + s.city);
  const shape = SHAPES[h % 4];
  const long = Math.max(s.country.length, 8);
  return (
    <li className="stamp" style={{ "--i": i, rotate: `${(h % 17) - 8}deg`, color: ["var(--paper-ink)", "var(--night)", "color-mix(in srgb, var(--s1) 55%, var(--paper-ink))"][h % 3] } as React.CSSProperties}>
      <svg viewBox="0 0 200 160" className="w-full" role="img" aria-label={`${s.country}, ${s.city}, ${dateText(s.date, { month: "long", year: "numeric" })}${s.been ? "" : ", planned"}`}>
        <g fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray={s.been ? undefined : "9 7"}>{shape}</g>
        {s.been && <g fill="none" stroke="currentColor" strokeWidth="1.6" transform="translate(8 6.4) scale(.92)">{shape}</g>}
        <g fill="currentColor" textAnchor="middle" fontWeight="800">
          <text x="100" y="68" fontSize={Math.min(23, 215 / long)} style={{ fontStretch: "112%" }}>{s.country}</text>
          <text x="100" y="92" fontSize="15" fontWeight="650">{s.city}</text>
          <text x="100" y="114" fontSize="14" fontWeight="650">{dateText(s.date, { day: "numeric", month: "short", year: "numeric" })}</text>
        </g>
      </svg>
    </li>
  );
}

export default async function Page() {
  const user = await getUser();
  const trips = user ? await listTrips(user.id) : [];
  const seen = new Map<string, Stamp>();
  let km = 0, hours = 0;
  for (const t of [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    let at = 0;
    const hops = [t.origin, ...t.cities.map((c) => c.city), t.origin];
    hops.slice(1).forEach((c, i) => { const d = distanceKm(hops[i], c); km += d; hours += flightHours(d); });
    for (const c of t.cities) {
      const date = addDays(t.startDate, at);
      at += c.days;
      const s = { country: c.city.country, city: c.city.name, code: c.city.code, date, been: daysUntil(date) <= 0 };
      if (!seen.has(s.city)) seen.set(s.city, s);
    }
  }
  const stamps = [...seen.values()];
  const countries = new Set(stamps.map((s) => s.country)).size;
  const round = km / 40_075;
  return (
    <main className="px-4 pb-16 pt-[3vh] sm:px-8">
      <h1 className="display text-[clamp(2.9rem,8.2vw,6.4rem)]">Passport</h1>
      {stamps.length === 0 ? (
        <div className="mt-8">
          <p className="max-w-prose text-xl font-medium">Every city you plan leaves a stamp here. Dashed ones are still to come, solid ones you&apos;ve been to.</p>
          <Link className="btn mt-6 min-h-14 px-7 text-lg" href="/">Get your first stamp</Link>
        </div>
      ) : (
        <>
          <p className="mt-5 max-w-3xl text-xl font-medium leading-snug sm:text-2xl">
            {stamps.length} {stamps.length === 1 ? "city" : "cities"} in {countries} {countries === 1 ? "country" : "countries"}. {Math.round(km).toLocaleString("en-GB")} km there and back, about {Math.round(hours)} hours in the air, {round >= 1 ? `${round.toFixed(1)} times round the Earth` : `${Math.max(1, Math.round(round * 100))}% of the way round the Earth`}.
          </p>
          <section aria-label="Stamps" className="mt-9 overflow-hidden rounded-3xl">
            <Ribbon className="h-4" />
            <ul className="panel grid grid-cols-2 gap-x-4 gap-y-7 p-6 sm:grid-cols-3 sm:gap-x-8 sm:p-10 lg:grid-cols-5">{stamps.map((s, i) => <StampMark key={s.city} s={s} i={Math.min(i, 12)} />)}</ul>
          </section>
          <p className="mt-4 font-medium">Dashed stamps are planned. They turn solid on the day you arrive.</p>
        </>
      )}
    </main>
  );
}
