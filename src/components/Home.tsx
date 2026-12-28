"use client";
import { ArrowLeft, Dices, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { homeCity, loadCities, type City, type KnownCity } from "@/lib/city";
import { distanceKm, flightHours, hoursText } from "@/lib/geo";
import { HERO } from "@/lib/hero";
import { CURRENCIES } from "@/lib/money";
import { useTheme } from "@/lib/theme";
import { addDays, INTERESTS, MAX_CITIES, MAX_DAYS, PACES, placeNames, tripDays, type Interest, type Leg, type Pace } from "@/lib/trip";
import { CityInput } from "./CityInput";
import type { RouteHandle } from "./RouteMap";

const Reveal = dynamic(() => import("./Reveal"), { ssr: false });
const RouteMap = dynamic(() => import("./RouteMap"), { ssr: false });
const HEADLINE = ["Every trip", "starts as", "a map"];
const today = () => new Date().toLocaleDateString("en-CA");
const guessCurrency = (c: City) => ({ IN: "INR", US: "USD", GB: "GBP", AE: "AED", AU: "AUD", CA: "CAD", CH: "CHF", JP: "JPY", SG: "SGD" })[c.iso] ?? "EUR";

export function Home() {
  const router = useRouter();
  const theme = useTheme();
  const route = useRef<RouteHandle>(null);
  const words = useRef<HTMLHeadingElement>(null);
  const [cities, setCities] = useState<KnownCity[]>([]);
  const [hero, setHero] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [planning, setPlanning] = useState(false);

  const [origin, setOrigin] = useState<City | null>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [editing, setEditing] = useState<"origin" | "next" | null>(null);
  const [startDate, setStartDate] = useState("");
  const [people, setPeople] = useState(2);
  const [currency, setCurrency] = useState("EUR");
  const [budget, setBudget] = useState("");
  const [interests, setInterests] = useState<Interest[]>(["Culture", "Food"]);
  const [pace, setPace] = useState<Pace>("Steady");
  const [tripId, setTripId] = useState<string | null>(null);
  const picked = legs.length > 0;
  const stops = useMemo(() => (origin ? [origin, ...legs.map((l) => l.city)] : []), [origin, legs]);

  useEffect(() => {
    loadCities().then((list) => {
      const home = homeCity(list);
      setCities(list);
      setOrigin(home);
      setCurrency(guessCurrency(home));
      setStartDate(addDays(today(), 21));
    }).catch(() => toast.error("The list of cities didn't load. Refresh the page to try again."));
  }, []);

  const add = useCallback((city: City) => {
    setEditing(null);
    setLegs((all) => {
      if (all.at(-1)?.city.name === city.name) return all;
      if (all.length >= MAX_CITIES || tripDays(all) >= MAX_DAYS) { toast(`A trip can have up to ${MAX_CITIES} cities and ${MAX_DAYS} days.`); return all; }
      return [...all, { city, days: Math.min(all.length ? 2 : 4, MAX_DAYS - tripDays(all)) }];
    });
  }, []);
  const plain = ({ name, country, iso, lat, lon, tz, code }: City): City => ({ name, country, iso, lat, lon, tz, code });

  const surprise = () => {
    const options = cities.slice(0, 700).filter((c) => c.code && origin && distanceKm(c, origin) > 900);
    const extra = cities.filter((c) => c.people === 60);
    const from = Math.random() < 0.55 ? extra : options;
    const c = from[Math.floor(Math.random() * from.length)];
    if (c) setLegs([{ city: plain(c), days: 4 }]);
  };

  const pickHero = () => {
    const c = cities.find((x) => x.name === HERO[hero].name);
    if (c) add(plain(c));
  };
  const back = () => { setLegs([]); setDrawn(false); setEditing(null); };

  async function planTrip() {
    if (!origin || !legs.length) return;
    if (!startDate || startDate < today()) { toast("Pick a start date from today onwards."); return; }
    setTripId(null);
    setPlanning(true);
    const journey = route.current?.travel() ?? Promise.resolve();
    try {
      const { data } = await authClient.getSession();
      if (!data) {
        const { error } = await authClient.signIn.anonymous();
        if (error) throw new Error(error.status === 429 ? "Too many tries. Wait a minute and plan again." : "Couldn't start your trip. Check your connection and try again.");
      }
      const response = await fetch("/api/plan", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ trip: { origin: plain(origin), cities: legs, startDate, people, currency, budget: Number(budget) || 0, interests, pace } }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Couldn't plan this trip. Try again.");
      setTripId(body.id);
      router.prefetch(`/trips/${body.id}`);
      await journey;
      router.push(`/trips/${body.id}`);
    } catch (error) {
      toast.error(error instanceof TypeError ? "You seem to be offline. Check your connection and try again." : (error as Error).message);
      setPlanning(false);
    }
  }

  const hops = stops.slice(1).map((c, i) => distanceKm(stops[i], c));
  const km = hops.reduce((n, d) => n + d, 0);
  const hours = hops.reduce((n, d) => n + flightHours(d), 0);

  if (!picked) return (
    <main className="relative isolate flex min-h-[calc(100dvh-4rem)] flex-col justify-between gap-10 overflow-hidden px-4 pb-4 pt-[7vh] sm:px-8 sm:pb-8">
      <div className="absolute inset-0 -z-10"><Reveal city={hero} theme={theme} words={words} onReady={() => setDrawn(true)} onBusy={setBusy} /></div>
      <div>
        <h1 ref={words} className={`display pointer-events-none text-[clamp(3.4rem,min(10.5vw,16.5vh),10rem)] ${drawn ? "text-transparent" : ""}`}>
          {HEADLINE.map((l, i) => <span key={l} className="lift" style={{ "--i": i } as React.CSSProperties}><span data-line className="!w-fit">{l}</span></span>)}
        </h1>
        <div className="panel rise mt-12 max-w-xl rounded-2xl p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.35)] sm:p-5" style={{ "--i": 7 } as React.CSSProperties}>
          <div className="flex gap-2">
            <CityInput cities={cities} onPick={add} label="Where to?" placeholder="Where to?" className="flex-1" big />
            <button className="btn-icon !h-13 !w-13 shrink-0" title="Surprise me" aria-label="Surprise me" onClick={surprise} disabled={!cities.length}><Dices size={21} /></button>
          </div>
          <p className="soft mt-3">Pick a city and get a plan for every day: real places, walking routes, weather and costs.</p>
        </div>
      </div>
      <div className="panel flex w-fit max-w-full flex-wrap items-center gap-x-1 rounded-2xl p-1.5 text-[0.95rem]">
        <div role="group" aria-label="City on the map" className="flex flex-wrap">
          {HERO.map((c, i) => <button key={c.name} aria-pressed={i === hero} disabled={busy} onClick={() => setHero(i)} className="min-h-10 rounded-[10px] px-3 font-medium transition-colors hover:bg-tint aria-pressed:bg-ink aria-pressed:text-page">{c.name}</button>)}
        </div>
        <button className="link min-h-10 px-3 font-medium" onClick={pickHero} disabled={!cities.length}>Plan {HERO[hero].name}</button>
        <span className="soft px-3 text-sm">Photo <a className="link" href={HERO[hero].href} target="_blank" rel="noreferrer">{HERO[hero].credit}</a>, map <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span>
      </div>
    </main>
  );

  return (
    <main className="relative min-h-[calc(100dvh-4rem)] overflow-hidden lg:h-[calc(100dvh-4rem)]">
      <div className={planning ? "fixed inset-x-0 bottom-0 top-16" : "relative h-[34dvh] lg:absolute lg:inset-0 lg:h-auto"}><RouteMap ref={route} stops={stops} theme={theme} inset={!planning} /></div>

      {planning ? (
        <div className="panel rise fixed inset-x-4 bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)] sm:inset-x-auto sm:bottom-8 sm:left-8 sm:min-w-[26rem] sm:p-5">
          <div role="status"><h1 className="title text-2xl">{placeNames(legs)}</h1><p className="soft">{tripId ? "Your plan is ready" : `Planning ${tripDays(legs)} ${tripDays(legs) === 1 ? "day" : "days"}`}</p></div>
          <button className="btn" disabled={!tripId} onClick={() => router.push(`/trips/${tripId}`)}>Open plan</button>
        </div>
      ) : (
        <div className="panel rise relative z-10 p-4 sm:p-7 lg:absolute lg:left-8 lg:top-6 lg:max-h-[calc(100%-3rem)] lg:w-[29rem] lg:overflow-y-auto lg:rounded-2xl lg:shadow-[0_24px_60px_-24px_rgb(0_0_0/0.35)]">
          <button className="btn-icon -ml-2.5 -mt-2" aria-label="Start again" title="Start again" onClick={back}><ArrowLeft size={20} /></button>
          <h1 className="display mt-1 text-[clamp(2.4rem,5vw,3.4rem)]">
            {legs.map((l, i) => (
              <span key={l.city.name + i} className="flex items-center justify-between gap-2">
                <span className="lift min-w-0 break-words"><span>{l.city.name}</span></span>
                {legs.length > 1 && <button className="btn-icon shrink-0" aria-label={`Remove ${l.city.name}`} onClick={() => setLegs(legs.filter((_, k) => k !== i))}><X size={19} /></button>}
              </span>
            ))}
          </h1>
          <p className="soft mt-2">{Math.round(km).toLocaleString("en-GB")} km, about {hoursText(hours)} by air</p>

          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-4 text-[0.95rem] font-medium">
            <div>From
              {editing === "origin" ? <CityInput cities={cities} autoFocus label="From" placeholder="City" className="mt-1" onPick={(c) => { setOrigin(c); setEditing(null); }} onCancel={() => setEditing(null)} />
                : <button className="field mt-1 truncate text-left font-normal" onClick={() => setEditing("origin")}>{origin?.name ?? "Your city"}</button>}
            </div>
            <label>Start<input type="date" className="field mt-1 font-normal" value={startDate} min={today()} onChange={(e) => setStartDate(e.target.value)} /></label>
            {legs.map((l, i) => (
              <label key={l.city.name + i} className="min-w-0"><span className="block truncate">{legs.length > 1 ? `Days in ${l.city.name}` : "Days"}</span>
                <select className="field mt-1 font-normal" value={l.days} onChange={(e) => setLegs(legs.map((x, k) => (k === i ? { ...x, days: +e.target.value } : x)))}>
                  {Array.from({ length: MAX_DAYS - tripDays(legs) + l.days }, (_, d) => <option key={d} value={d + 1}>{d + 1}</option>)}
                </select>
              </label>
            ))}
            <label>People<select className="field mt-1 font-normal" value={people} onChange={(e) => setPeople(+e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>
            <label>Pace<select className="field mt-1 font-normal" value={pace} onChange={(e) => setPace(e.target.value as Pace)}>{PACES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <div>Budget, optional
              <div className="mt-1 flex gap-1.5">
                <select aria-label="Currency" className="field !w-auto font-normal" value={currency} onChange={(e) => setCurrency(e.target.value)}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select>
                <input aria-label="Budget, optional" inputMode="numeric" className="field min-w-0 font-normal" value={budget} maxLength={9} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))} />
              </div>
            </div>
          </div>

          <fieldset className="mt-5 flex flex-wrap gap-2">
            <legend className="mb-1.5 text-[0.95rem] font-medium">Interests</legend>
            {INTERESTS.map((i) => <button key={i} className="chip" aria-pressed={interests.includes(i)} onClick={() => setInterests(interests.includes(i) ? interests.filter((x) => x !== i) : [...interests, i])}>{i}</button>)}
          </fieldset>

          <div className="mt-7 flex flex-wrap items-center gap-2">
            <button className="btn min-h-12 px-6" onClick={planTrip}>Plan trip</button>
            {editing === "next" ? <CityInput cities={cities} autoFocus label="Add a city" placeholder="Then where?" className="w-48" onPick={add} onCancel={() => setEditing(null)} />
              : legs.length < MAX_CITIES && tripDays(legs) < MAX_DAYS ? <button className="btn btn-line min-h-12" onClick={() => setEditing("next")}>Add a city</button> : null}
          </div>
        </div>
      )}
    </main>
  );
}
