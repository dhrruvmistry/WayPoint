"use client";
import { ChevronLeft, ChevronRight, Dices, Plane, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { homeCity, loadCities, nearestCity, type City, type KnownCity } from "@/lib/city";
import { distanceKm, flightHours, hoursText } from "@/lib/geo";
import { useLivery } from "@/lib/livery-store";
import { CURRENCIES } from "@/lib/money";
import { chime, engine } from "@/lib/sound";
import { addDays, INTERESTS, MAX_CITIES, MAX_DAYS, PACES, placeNames, tripDays, type Interest, type Leg, type Pace } from "@/lib/trip";
import type { Telemetry } from "@/scene/globe";
import { CityInput } from "./CityInput";
import { Instruments, SoundButton, useSound } from "./Flight";
import type { GlobeHandle } from "./Globe";
import { LiveryPicker } from "./LiveryPicker";
import { wipe } from "./Wipe";

const Globe = dynamic(() => import("./Globe"), { ssr: false });
const today = () => new Date().toLocaleDateString("en-CA");
const guessCurrency = (c: City) => ({ IN: "INR", US: "USD", GB: "GBP", AE: "AED", AU: "AUD", CA: "CAD", CH: "CHF", JP: "JPY", SG: "SGD" })[c.iso] ?? "EUR";

export function Home() {
  const router = useRouter();
  const livery = useLivery();
  const globe = useRef<GlobeHandle>(null);
  const [cities, setCities] = useState<KnownCity[]>([]);
  const [world, setWorld] = useState<"loading" | "ready" | "none">("loading");
  const [phase, setPhase] = useState<"choose" | "flight" | "pilot">("choose");
  const [now, setNow] = useState<Telemetry | null>(null);
  const [sound, toggleSound] = useSound();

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
  const landed = useRef(false);

  useEffect(() => {
    loadCities().then((list) => {
      const home = homeCity(list);
      setCities(list);
      setOrigin(home);
      setCurrency(guessCurrency(home));
      setStartDate(addDays(today(), 21));
    }).catch(() => toast.error("The list of cities didn't load. Refresh the page to try again."));
  }, []);

  /* Keep the globe beside the words on a wide screen and below them on a phone. */
  const picked = legs.length > 0;
  useEffect(() => {
    const scene = globe.current?.scene;
    if (world !== "ready" || !scene) return;
    const place = () => {
      if (innerWidth >= 900) scene.frameAt(picked ? 0.27 : 0.2, picked ? 0.04 : 0.14, picked ? 345 : 300);
      else scene.frameAt(0, picked ? 0.42 : 0.24, picked ? 500 : 470);
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [world, picked]);
  useEffect(() => {
    if (world === "ready" && phase === "choose") globe.current?.scene?.showRoute(origin && legs.length ? [origin, ...legs.map((l) => l.city)] : []);
  }, [world, origin, legs, phase]);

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

  async function takeOff() {
    if (!origin || !legs.length) return;
    if (!startDate || startDate < today()) { toast("Pick a start date from today onwards."); return; }
    landed.current = false;
    setTripId(null);
    setNow(null);
    setPhase("flight");
    const still = world === "none" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) globe.current?.scene?.takeOff();
    else landed.current = true;
    try {
      const { data } = await authClient.getSession();
      if (!data) {
        const { error } = await authClient.signIn.anonymous();
        if (error) throw new Error(error.status === 429 ? "Too many tries. Wait a minute and take off again." : "Couldn't start your trip. Check your connection and try again.");
      }
      const response = await fetch("/api/plan", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ livery: livery.id, trip: { origin: plain(origin), cities: legs, startDate, people, currency, budget: Number(budget) || 0, interests, pace } }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Couldn't plan this trip. Try again.");
      setTripId(body.id);
      router.prefetch(`/trips/${body.id}`);
      if (still) router.push(`/trips/${body.id}`);
      else globe.current?.scene?.land();
    } catch (error) {
      toast.error(error instanceof TypeError ? "You seem to be offline. Check your connection and try again." : (error as Error).message);
      leave();
    }
  }
  function leave() {
    globe.current?.scene?.home();
    engine(false);
    setPhase("choose");
  }
  const arrive = () => {
    if (landed.current || !tripId) return;
    landed.current = true;
    chime();
    wipe(() => router.push(`/trips/${tripId}`));
  };

  /* Flying it yourself */
  const startPilot = () => { if (origin) { globe.current?.scene?.flyFree(origin); setNow(null); setPhase("pilot"); } };
  const landHere = () => {
    if (!now?.near) return;
    setLegs([{ city: plain(now.near), days: 4 }]);
    leave();
  };
  useEffect(() => {
    if (phase !== "pilot") return;
    const key = (e: KeyboardEvent) => {
      const keys = globe.current?.scene?.keys;
      if (!keys) return;
      const down = e.type === "keydown";
      if (["ArrowLeft", "a", "A"].includes(e.key)) keys.left = down;
      else if (["ArrowRight", "d", "D"].includes(e.key)) keys.right = down;
      else if (["ArrowUp", "w", "W"].includes(e.key)) keys.fast = down;
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    return () => { removeEventListener("keydown", key); removeEventListener("keyup", key); };
  }, [phase]);
  const hold = (k: "left" | "right" | "fast") => {
    const set = (on: boolean) => () => { const keys = globe.current?.scene?.keys; if (keys) keys[k] = on; };
    return { onPointerDown: set(true), onPointerUp: set(false), onPointerLeave: set(false), onPointerCancel: set(false) };
  };

  const km = origin && legs.length ? [origin, ...legs.map((l) => l.city)].reduce((n, c, i, a) => (i ? n + distanceKm(a[i - 1], c) : 0), 0) : 0;
  const hours = origin && legs.length ? [origin, ...legs.map((l) => l.city)].reduce((n, c, i, a) => (i ? n + flightHours(distanceKm(a[i - 1], c)) : 0), 0) : 0;

  return (
    <main className={phase === "choose" ? "" : "[&~*]:hidden"}>
      <Globe
        ref={globe} onReady={() => setWorld("ready")} onFail={() => setWorld("none")} onTelemetry={setNow} onArrive={arrive}
        onPick={(p) => cities.length && phase === "choose" && add(plain(nearestCity(cities, p, 130)))}
      />

      {phase === "choose" && (
        <div className="pointer-events-none relative z-10 flex min-h-[calc(100dvh-5.5rem)] flex-col justify-between gap-6 px-4 pb-4 sm:px-8 sm:pb-7">
          <div className="pointer-events-auto max-w-[min(100%,50rem)]">
            {!picked ? (
              <>
                <h1 className="sr-only">Plan a trip by flying there</h1>
                <CityInput big cities={cities} onPick={add} label="Where to?" placeholder="Where to?" className="mt-[3vh] max-w-[44rem]" />
                <p className="mt-5 max-w-md text-lg font-medium leading-snug sm:text-xl">{world === "none" ? "Type a city." : "Type a city or tap the globe."} We fly you there, and your days are planned by the time you land.</p>
              </>
            ) : (
              <>
                <h1 className="display text-[clamp(2.7rem,7.4vw,6rem)]">
                  {legs.map((l, i) => (
                    <span key={l.city.name + i} className="mr-4 inline-flex items-start">
                      {l.city.name}
                      <button className="btn-icon -ml-0.5 not-italic" aria-label={`Remove ${l.city.name}`} onClick={() => setLegs(legs.filter((_, k) => k !== i))}><X size={22} strokeWidth={3} /></button>
                    </span>
                  ))}
                </h1>
                <p className="mt-2 text-lg font-medium">{Math.round(km).toLocaleString("en-GB")} km, about {hoursText(hours)} in the air</p>

                <div className="mt-5 max-w-[37rem] text-xl font-medium leading-[2.15] sm:text-[1.6rem]">
                  From{" "}
                  {editing === "origin" ? (
                    <CityInput cities={cities} autoFocus label="Fly from" placeholder="City" className="inline-block w-52" onPick={(c) => { setOrigin(c); setEditing(null); }} onCancel={() => setEditing(null)} />
                  ) : <button className="blank" onClick={() => setEditing("origin")}>{origin?.name ?? "home"}</button>}{" "}
                  on{" "}
                  <input type="date" aria-label="Start date" className="blank" value={startDate} min={today()} onChange={(e) => setStartDate(e.target.value)} />{" "}
                  for{" "}
                  {legs.map((l, i) => (
                    <span key={l.city.name + i}>
                      <select aria-label={`Days in ${l.city.name}`} className="blank" value={l.days} onChange={(e) => setLegs(legs.map((x, k) => (k === i ? { ...x, days: +e.target.value } : x)))}>
                        {Array.from({ length: MAX_DAYS - tripDays(legs) + l.days }, (_, d) => <option key={d} value={d + 1}>{d + 1} {d ? "days" : "day"}</option>)}
                      </select>
                      {legs.length > 1 && ` in ${l.city.name}${i < legs.length - 2 ? ", " : i === legs.length - 2 ? " and " : ""}`}
                    </span>
                  ))}
                  , with{" "}
                  <select aria-label="People" className="blank" value={people} onChange={(e) => setPeople(+e.target.value)}>
                    <option value={1}>just me</option>
                    {Array.from({ length: 11 }, (_, i) => <option key={i} value={i + 2}>{i + 2} of us</option>)}
                  </select>
                  . Keep it{" "}
                  <select aria-label="Pace" className="blank" value={pace} onChange={(e) => setPace(e.target.value as Pace)}>{PACES.map((p) => <option key={p} value={p}>{p.toLowerCase()}</option>)}</select>
                  , and spend up to{" "}
                  <select aria-label="Currency" className="blank" value={currency} onChange={(e) => setCurrency(e.target.value)}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select>{" "}
                  <input aria-label="Budget, optional" inputMode="numeric" placeholder="anything" className="blank w-36 placeholder:text-current placeholder:opacity-100" value={budget} maxLength={9} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))} />
                  .
                </div>

                <fieldset className="mt-4 flex flex-wrap gap-2">
                  <legend className="mb-2 font-semibold">We love</legend>
                  {INTERESTS.map((i) => (
                    <button key={i} className="chip" aria-pressed={interests.includes(i)} onClick={() => setInterests(interests.includes(i) ? interests.filter((x) => x !== i) : [...interests, i])}>{i}</button>
                  ))}
                </fieldset>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button className="btn min-h-14 px-7 text-lg" onClick={takeOff}><Plane size={21} fill="currentColor" className="rotate-45" />Take off</button>
                  {editing === "next" ? (
                    <CityInput cities={cities} autoFocus label="Add a city" placeholder="Then where?" className="w-56 text-xl" onPick={add} onCancel={() => setEditing(null)} />
                  ) : legs.length < MAX_CITIES && tripDays(legs) < MAX_DAYS ? <button className="btn btn-solid min-h-14 text-lg" onClick={() => setEditing("next")}>Add a city</button> : null}
                </div>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <LiveryPicker />
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-solid" onClick={surprise} disabled={!cities.length}><Dices size={19} />Surprise me</button>
              {world === "ready" && <button className="btn btn-solid" onClick={startPilot} disabled={!origin}><Plane size={18} />Fly it yourself</button>}
            </div>
          </div>
        </div>
      )}

      {phase === "flight" && origin && (
        <>
          <h1 className="display pointer-events-none absolute left-4 top-20 z-10 text-3xl sm:left-8 sm:top-24 sm:text-5xl">{(legs[now?.leg ?? 0] ?? legs[0]).city.name}</h1>
          <Instruments now={now} stops={[origin, ...legs.map((l) => l.city)]} note={tripId ? "Your plan is ready" : `Planning ${placeNames(legs)}`}>
            <div className="flex items-center gap-2">
              <SoundButton on={sound} toggle={toggleSound} />
              <button className="btn" disabled={!tripId} onClick={() => globe.current?.scene?.skip()}>Land now</button>
            </div>
          </Instruments>
        </>
      )}

      {phase === "pilot" && (
        <>
          <h1 className="sr-only">Fly it yourself</h1>
          <p className="panel pointer-events-none absolute left-4 top-20 z-10 rounded-2xl px-4 py-2 font-semibold sm:left-8 sm:top-24">
            <span className="hidden sm:inline">Steer with the left and right arrow keys. Hold up to go faster.</span><span className="sm:hidden">Hold the arrows to steer.</span>
          </p>
          <div className="absolute inset-x-4 bottom-52 z-10 flex justify-between sm:hidden">
            <button className="panel grid h-16 w-16 touch-none place-items-center rounded-full" aria-label="Turn left" {...hold("left")}><ChevronLeft size={32} strokeWidth={3} /></button>
            <button className="panel h-16 touch-none rounded-full px-6 font-bold" {...hold("fast")}>Faster</button>
            <button className="panel grid h-16 w-16 touch-none place-items-center rounded-full" aria-label="Turn right" {...hold("right")}><ChevronRight size={32} strokeWidth={3} /></button>
          </div>
          <Instruments now={now} stops={[]} note="">
            <div className="flex flex-1 items-center justify-end gap-2">
              <SoundButton on={sound} toggle={toggleSound} />
              <button className="btn btn-line" onClick={leave}>Stop</button>
              <button className="btn max-w-60" disabled={!now?.near} onClick={landHere}><span className="truncate">Land in {now?.near?.name ?? "a city"}</span></button>
            </div>
          </Instruments>
        </>
      )}
    </main>
  );
}
