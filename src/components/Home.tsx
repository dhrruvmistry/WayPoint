"use client";
import { Dices, SlidersHorizontal, X } from "lucide-react";
import { motion, useMotionValue, useSpring } from "motion/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, ViewTransition } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { homeCity, loadCities, type City, type KnownCity } from "@/lib/city";
import { DESTINATIONS, destination, type Cover } from "@/lib/destinations";
import { distanceKm, flightHours, hoursText } from "@/lib/geo";
import { CURRENCIES } from "@/lib/money";
import { addDays, INTERESTS, MAX_CITIES, MAX_DAYS, PACES, placeNames, tripDays, type Interest, type Leg, type Pace } from "@/lib/trip";
import { CityInput } from "./CityInput";
import { DayWalk } from "./DayWalk";
import { Roll } from "./Roll";

const PhotoReveal = dynamic(() => import("./PhotoReveal"), { ssr: false });
const today = () => new Date().toLocaleDateString("en-CA");
const guessCurrency = (c: City) => ({ IN: "INR", US: "USD", GB: "GBP", AE: "AED", AU: "AUD", CA: "CAD", CH: "CHF", JP: "JPY", SG: "SGD" })[c.iso] ?? "EUR";
const plain = ({ name, country, iso, lat, lon, tz, code }: City): City => ({ name, country, iso, lat, lon, tz, code });
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function Home() {
  const router = useRouter();
  const [cities, setCities] = useState<KnownCity[]>([]);
  const [view, setView] = useState<Cover | null>(DESTINATIONS[0]);
  const [at, setAt] = useState(0); // which of our own cities was shown last
  const [hover, setHover] = useState<number | null>(null);
  const [wide, setWide] = useState(1);
  const [more, setMore] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [tripId, setTripId] = useState<string | null>(null);

  const [origin, setOrigin] = useState<City | null>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [editing, setEditing] = useState<"where" | "origin" | "next" | null>(null);
  const [startDate, setStartDate] = useState("");
  const [people, setPeople] = useState(2);
  const [currency, setCurrency] = useState("EUR");
  const [budget, setBudget] = useState("");
  const [interests, setInterests] = useState<Interest[]>(["Culture", "Food"]);
  const [pace, setPace] = useState<Pace>("Steady");

  const count = DESTINATIONS.length;
  const peek = hover ?? (at + 1) % count;
  const find = useCallback((i: number) => cities.find((c) => c.name === DESTINATIONS[i].name && c.country === DESTINATIONS[i].country), [cities]);

  useEffect(() => {
    loadCities().then((list) => {
      const home = homeCity(list), first = list.find((c) => c.name === DESTINATIONS[0].name)!;
      setCities(list);
      setOrigin(plain(home));
      setCurrency(guessCurrency(home));
      setStartDate(addDays(today(), 21));
      setLegs((l) => (l.length ? l : [{ city: plain(first), days: 4 }]));
    }).catch(() => toast.error("The list of cities didn't load. Refresh the page to try again."));
  }, []);

  /* The photo behind the page follows the city. */
  const looking = useRef("");
  const show = useCallback((city: City) => {
    looking.current = city.name;
    const i = DESTINATIONS.findIndex((d) => d === destination(city.name, city.country));
    if (i >= 0) { setAt(i); setHover(null); setView(DESTINATIONS[i]); return; }
    fetch(`/api/cover?${new URLSearchParams({ name: city.name, country: city.country, lat: String(city.lat), lon: String(city.lon) })}`)
      .then((r) => r.json()).then((b: { cover?: Cover | null }) => b.cover ?? null).catch(() => null)
      .then((cover) => { if (looking.current === city.name) setView(cover); });
  }, []);
  const goTo = useCallback((city: City) => {
    setEditing(null);
    setLegs((l) => [{ city: plain(city), days: l.length === 1 ? l[0].days : 4 }]);
    show(city);
  }, [show]);
  const add = (city: City) => {
    setEditing(null);
    if (legs.at(-1)?.city.name === city.name) return;
    if (legs.length >= MAX_CITIES || tripDays(legs) >= MAX_DAYS) { toast(`A trip can have up to ${MAX_CITIES} cities and ${MAX_DAYS} days.`); return; }
    setLegs([...legs, { city: plain(city), days: Math.min(2, MAX_DAYS - tripDays(legs)) }]);
    show(city);
  };
  const pick = (i: number) => { const c = find(i); if (c) goTo(c); };
  const surprise = () => {
    const options = cities.filter((c, i) => (i < 700 || c.people === 60) && c.code && origin && distanceKm(c, origin) > 900);
    const c = options[Math.floor(Math.random() * options.length)];
    if (c) goTo(c);
  };

  async function planTrip() {
    if (!origin || !legs.length) return;
    if (!startDate || startDate < today()) { toast("Pick a start date from today onwards."); return; }
    setPlanning(true);
    setMore(false);
    scrollTo({ top: 0, behavior: scrollY > innerHeight * 1.5 ? "instant" : "smooth" });
    try {
      const { data } = await authClient.getSession();
      if (!data) {
        const { error } = await authClient.signIn.anonymous();
        if (error) throw new Error(error.status === 429 ? "Too many tries. Wait a minute and plan again." : "Couldn't start your trip. Check your connection and try again.");
      }
      const response = await fetch("/api/plan", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ trip: { origin, cities: legs, startDate, people, currency, budget: Number(budget) || 0, interests, pace } }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Couldn't plan this trip. Try again.");
      setTripId(body.id);
      router.push(`/trips/${body.id}`);
    } catch (error) {
      toast.error(error instanceof TypeError ? "You seem to be offline. Check your connection and try again." : (error as Error).message);
      setPlanning(false);
    }
  }

  /* The name of the city under the cursor. */
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 26 }), y = useSpring(useMotionValue(0), { stiffness: 220, damping: 26 });
  const [near, setNear] = useState(false);
  const name = legs.length ? placeNames(legs) : DESTINATIONS[0].name;
  const total = tripDays(legs) || 4;
  const hops = origin ? [origin, ...legs.map((l) => l.city)].slice(1).map((c, i, all) => distanceKm(i ? all[i - 1] : origin, c)) : [];
  const away = planning ? "pointer-events-none translate-y-10 opacity-0" : "";
  const cell = "min-w-0 rounded-xl px-4 py-2.5 text-left transition-colors hover:bg-mist focus-within:bg-mist";
  const value = "block w-full min-w-0 appearance-none truncate bg-transparent text-[1.05rem] font-semibold outline-none";

  return (
    <main>
      <section className="on-photo relative isolate flex min-h-svh flex-col justify-end overflow-hidden bg-[#25292b] pt-24">
        <ViewTransition name={tripId ? `trip-${tripId}` : undefined} share="cover" default="none">
          <div className="absolute inset-0 -z-20 overflow-hidden">
            {/* The first photo is plain HTML, so it is there before any script runs. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {view && <img src={view.src} alt="" crossOrigin="anonymous" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />}
            <PhotoReveal photo={view?.src ?? null} peek={planning && view ? view.src : DESTINATIONS[peek].src} />
          </div>
        </ViewTransition>
        <div className="scrim pointer-events-none absolute inset-0 -z-10" />
        <div className="pointer-events-none absolute bottom-0 right-0 -z-10 hidden h-3/4 w-1/3 bg-radial-[at_100%_70%] from-[#101314]/60 to-transparent to-70% lg:block" />
        <button className="absolute inset-0 -z-10 cursor-default" tabIndex={-1} aria-hidden disabled={planning} onClick={() => pick(peek)}
          onPointerMove={(e) => { if (e.pointerType === "mouse") { if (!near) { x.jump(e.clientX); y.jump(e.clientY + scrollY); } setNear(true); x.set(e.clientX); y.set(e.clientY + scrollY); } }} onPointerLeave={() => setNear(false)} />
        <motion.span aria-hidden style={{ x, y }} className={`title pointer-events-none absolute left-5 top-5 z-10 text-lg transition-opacity duration-300 [text-shadow:0_1px_14px_rgb(0_0_0/0.6)] ${near && !planning ? "" : "opacity-0"}`}>{DESTINATIONS[peek].name}</motion.span>

        <div className="gutter pointer-events-none flex items-end justify-between gap-8">
          <h1 className={`display min-w-0 ${name.length > 24 ? "text-[clamp(2.4rem,6.4vw,6.5rem)]" : name.length > 9 ? "text-[clamp(3.1rem,min(9.6vw,19vh),10rem)]" : "text-[clamp(4.3rem,min(12.5vw,23vh),13rem)]"}`}>
            <Roll text={name} />
            <span className="mt-[0.12em] block text-[max(0.42em,1.7rem)] tracking-[-0.035em]" role="status"><Roll text={planning ? `Planning ${days(total)}` : "day by day"} /></span>
          </h1>
          <div role="group" aria-label="Cities" className={`pointer-events-auto hidden shrink-0 pb-3 text-right transition duration-500 lg:block ${away}`}>
            {DESTINATIONS.map((d, i) => {
              const on = legs.length === 1 && legs[0].city.name === d.name;
              return <button key={d.name} aria-pressed={on} onClick={() => pick(i)} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                className={`block w-full py-1 text-right text-lg font-medium transition-[opacity,translate] duration-500 ease-arrive [text-shadow:0_1px_12px_rgb(0_0_0/0.55)] hover:-translate-x-2 hover:opacity-100 ${on ? "font-semibold underline decoration-1 underline-offset-8" : "opacity-85"}`}>{d.name}</button>;
            })}
          </div>
        </div>

        <div className="gutter pb-5 pt-7 sm:pb-8">
          {planning && <div className="h-0.5 overflow-hidden rounded-full bg-white/30"><div className="wait-bar h-full bg-white" /></div>}
          <div inert={planning} className={`transition duration-500 ${planning ? "absolute inset-x-0 bottom-0 " + away : ""}`}>
            <div className="planner rise rounded-2xl p-2 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)]" style={{ "--i": 8 } as React.CSSProperties}>
              <div className="grid grid-cols-2 gap-1 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto]">
                <div className={`${cell} relative col-span-2 flex items-center justify-between gap-2 md:col-span-1`}>
                  <div className="min-w-0 flex-1"><span className="soft block text-sm">Where to</span>
                    {editing === "where" ? <CityInput bare cities={cities} autoFocus label="Where to?" placeholder="Any city or island" className="text-[1.05rem] font-semibold" onPick={goTo} onCancel={() => setEditing(null)} />
                      : <button className={`${value} text-left`} aria-label={`Where to: ${name}. Change`} onClick={() => setEditing("where")} disabled={!cities.length}>{name}</button>}
                  </div>
                  <button className="btn-icon -mr-2 shrink-0" title="Surprise me" aria-label="Surprise me" onClick={surprise} disabled={!cities.length}><Dices size={20} /></button>
                </div>
                <label className={`${cell} col-span-2 sm:col-span-1`}><span className="soft block text-sm">Start</span><input type="date" className={value} value={startDate} min={startDate ? today() : undefined} onChange={(e) => setStartDate(e.target.value)} /></label>
                {legs.length > 1 ? (
                  <button className={cell} onClick={() => setMore(true)}><span className="soft block text-sm">Days</span><span className={value}>{total}</span></button>
                ) : (
                  <label className={cell}><span className="soft block text-sm">Days</span>
                    <select className={value} value={legs[0]?.days ?? 4} onChange={(e) => setLegs(legs.map((l) => ({ ...l, days: +e.target.value })))}>{Array.from({ length: MAX_DAYS }, (_, d) => <option key={d} value={d + 1}>{d + 1}</option>)}</select>
                  </label>
                )}
                <label className={cell}><span className="soft block text-sm">People</span><select className={value} value={people} onChange={(e) => setPeople(+e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>
                <div className="col-span-2 flex gap-1.5 md:col-span-1">
                  <button className="btn btn-line !h-full min-h-14 w-14 !px-0" aria-expanded={more} aria-controls="more" aria-label="More options" title="More options" onClick={() => setMore(!more)}><SlidersHorizontal size={20} /></button>
                  <button className="btn min-h-14 flex-1 px-7 text-[1.05rem]" onClick={planTrip} disabled={!legs.length || planning}>Plan trip</button>
                </div>
              </div>

              <div id="more" inert={!more} className={`grid transition-[grid-template-rows] duration-700 ease-arrive ${more ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className={more ? "" : "overflow-hidden"}>
                  <div className="grid gap-x-8 gap-y-5 px-4 pb-4 pt-5 lg:grid-cols-2">
                    <div>
                      <p className="soft text-sm">Cities</p>
                      <ul className="mt-1.5 space-y-1.5">
                        {legs.map((l, i) => (
                          <li key={l.city.name + i} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate font-semibold">{l.city.name} <span className="soft font-normal">{l.city.country}</span></span>
                            <select aria-label={`Days in ${l.city.name}`} className="field !w-28" value={l.days} onChange={(e) => setLegs(legs.map((k, n) => (n === i ? { ...k, days: +e.target.value } : k)))}>
                              {Array.from({ length: MAX_DAYS - tripDays(legs) + l.days }, (_, d) => <option key={d} value={d + 1}>{days(d + 1)}</option>)}
                            </select>
                            <button className="btn-icon shrink-0" aria-label={`Remove ${l.city.name}`} disabled={legs.length === 1} onClick={() => setLegs(legs.filter((_, k) => k !== i))}><X size={19} /></button>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 max-w-sm">
                        {editing === "next" ? <CityInput cities={cities} autoFocus label="Add a city" placeholder="Then where?" onPick={add} onCancel={() => setEditing(null)} />
                          : legs.length < MAX_CITIES && tripDays(legs) < MAX_DAYS ? <button className="btn btn-line" onClick={() => setEditing("next")}>Add a city</button> : null}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 content-start gap-3">
                      <div className="min-w-0 text-sm"><span className="soft">From</span>
                        {editing === "origin" ? <CityInput cities={cities} autoFocus label="From" placeholder="City" className="mt-1.5 text-base" onPick={(c) => { setOrigin(c); setEditing(null); }} onCancel={() => setEditing(null)} />
                          : <button className="field mt-1.5 truncate text-left text-base" onClick={() => setEditing("origin")}>{origin?.name ?? "Your city"}</button>}
                      </div>
                      <label className="text-sm"><span className="soft">Pace</span><select className="field mt-1.5 text-base" value={pace} onChange={(e) => setPace(e.target.value as Pace)}>{PACES.map((p) => <option key={p}>{p}</option>)}</select></label>
                      <div className="col-span-2 text-sm"><span className="soft">Budget, optional</span>
                        <div className="mt-1.5 flex gap-2 text-base">
                          <select aria-label="Currency" className="field !w-24" value={currency} onChange={(e) => setCurrency(e.target.value)}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select>
                          <input aria-label="Budget, optional" inputMode="numeric" className="field min-w-0 flex-1" value={budget} maxLength={9} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))} />
                        </div>
                      </div>
                    </div>
                    <fieldset className="flex flex-wrap items-center gap-2 lg:col-span-2">
                      <legend className="soft mb-1.5 text-sm">Interests</legend>
                      {INTERESTS.map((i) => <button key={i} className="chip" aria-pressed={interests.includes(i)} onClick={() => setInterests(interests.includes(i) ? interests.filter((k) => k !== i) : [...interests, i])}>{i}</button>)}
                      {hops.length > 0 && <p className="soft ml-auto py-2 text-sm">{Math.round(hops.reduce((n, d) => n + d, 0)).toLocaleString("en-GB")} km from {origin?.name}, about {hoursText(hops.reduce((n, d) => n + flightHours(d), 0))} by air</p>}
                    </fieldset>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {legs[0] && <DayWalk city={legs[0].city} busy={planning} onPlan={planTrip} action={`Plan ${days(total)} in ${name}`} />}

      <section aria-label="Cities to start from" className="open-up mt-20 bg-mist sm:mt-28">
        <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto p-2 lg:h-[82vh] lg:overflow-hidden" onPointerLeave={() => setWide(1)}>
          {DESTINATIONS.map((d, i) => {
            const c = find(i), on = wide === i;
            return (
              <li key={d.name} className={`relative w-[74vw] shrink-0 snap-center transition-[flex-grow] duration-[900ms] ease-arrive sm:w-[44vw] lg:w-0 lg:shrink lg:basis-0 ${on ? "lg:grow-[6]" : "lg:grow"}`} onPointerEnter={() => setWide(i)}>
                <button onFocus={() => setWide(i)} onClick={() => { pick(i); scrollTo({ top: 0, behavior: "instant" }); }}
                  className="group on-photo relative block h-[62vh] w-full overflow-hidden rounded-xl bg-[#25292b] text-left lg:h-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.small} srcSet={`${d.small} 900w, ${d.src} 2200w`} sizes="(min-width: 64rem) 55vw, 74vw" alt="" loading="lazy" style={{ objectPosition: `${d.focus[0] * 100}% ${d.focus[1] * 100}%` }} className={`absolute left-1/2 top-0 h-full w-full max-w-none -translate-x-1/2 object-cover transition-transform duration-[1400ms] ease-arrive lg:w-[56vw] ${on ? "lg:scale-100" : "lg:scale-110"}`} />
                  <span className="absolute inset-0 bg-linear-to-t from-[#101314]/75 to-transparent to-55%" />
                  <span className={`absolute bottom-5 left-5 whitespace-nowrap transition duration-500 ease-arrive ${on ? "" : "lg:translate-y-5 lg:opacity-0"}`}>
                    <span className="display block pb-1 text-[clamp(2.6rem,4.6vw,4.6rem)]"><span className="sr-only">Plan </span>{d.name}</span>
                    <span className="block text-lg">{d.country}{c && origin && c.name !== origin.name && `, ${hoursText(flightHours(distanceKm(origin, c)))} from ${origin.name}`}</span>
                  </span>
                  <span aria-hidden className={`title absolute bottom-5 left-1/2 hidden rotate-180 -translate-x-1/2 whitespace-nowrap text-xl transition-opacity duration-300 [writing-mode:vertical-rl] lg:block ${on ? "opacity-0" : "delay-200"}`}>{d.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="gutter soft flex flex-wrap justify-between gap-x-16 gap-y-4 py-14 text-sm">
        <p className="max-w-3xl">Photos from Wikimedia Commons: {DESTINATIONS.map((d, i) => <span key={d.name}>{i > 0 && "; "}<a className="link" href={d.href} target="_blank" rel="noreferrer">{d.name}</a> by {d.credit}</span>)}.</p>
        <p>Places from <a className="link" href="https://en.wikivoyage.org" target="_blank" rel="noreferrer">Wikivoyage</a>, maps from <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</p>
      </footer>
    </main>
  );
}
