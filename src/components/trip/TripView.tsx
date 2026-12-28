"use client";
import { CalendarPlus, Cloud, CloudLightning, CloudRain, Link2, Play, Plus, Printer, Snowflake, Square, Sun, Trash2 } from "lucide-react";
import { motion, Reorder } from "motion/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, ViewTransition } from "react";
import { toast } from "sonner";
import { deleteTrip, moveTrip, savePlan, shareTrip } from "@/app/actions";
import type { Trip } from "@/db/schema";
import type { Cover } from "@/lib/destinations";
import { distanceKm, offsetMinutes } from "@/lib/geo";
import { useTheme } from "@/lib/theme";
import type { Rates } from "@/lib/money";
import { photo } from "@/lib/photo";
import { schedule, shortestOrder } from "@/lib/planner";
import { addDays, dateText, placeNames, status, type Kind, type Plan, type Stop } from "@/lib/trip";
import type { Weather } from "@/lib/weather";
import { Roll } from "../Roll";
import { PlacePicker } from "./PlacePicker";
import { StopCard } from "./StopCard";
import { Ask, Money, Packing, Phrases } from "./Tools";
import type { MapHandle } from "./TripMap";

const TripMap = dynamic(() => import("./TripMap"), { ssr: false });
export type TripData = Omit<Trip, "userId" | "createdAt" | "updatedAt">;
const SKY = { clear: Sun, cloud: Cloud, rain: CloudRain, snow: Snowflake, storm: CloudLightning };
const SKY_NAME = { clear: "clear", cloud: "cloudy", rain: "rain", snow: "snow", storm: "storms" };
type Tab = "Plan" | "Ask" | "Money" | "Packing" | "Phrases";

export function TripView({ trip, cover, weather, rates, aiOn, readOnly }: { trip: TripData; cover: Cover | null; weather: Weather[]; rates: Rates; aiOn: boolean; readOnly: boolean }) {
  const router = useRouter();
  const theme = useTheme();
  const map = useRef<MapHandle>(null);
  const [plan, setPlan] = useState<Plan>(trip.plan);
  const [tab, setTab] = useState<Tab>("Plan");
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [noMap, setNoMap] = useState(false);
  const [touring, setTouring] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ swap?: Stop; kind: Kind | null } | null>(null);
  const [shareId, setShareId] = useState(trip.shareId);
  const stopTour = useRef<(() => void) | null>(null);

  /* Every change shows at once and is saved half a second later. */
  const waiting = useRef<Plan | null>(null);
  const timer = useRef(0);
  const flush = useCallback(() => {
    const p = waiting.current;
    if (!p) return;
    waiting.current = null;
    savePlan(trip.id, p).catch(() => toast.error("That change wasn't saved. Check your connection, then change it again."));
  }, [trip.id]);
  const change = useCallback((p: Plan) => {
    setPlan(p);
    if (readOnly) return;
    waiting.current = p;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 500);
  }, [flush, readOnly]);
  useEffect(() => {
    const hide = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); flush(); };
  }, [flush]);

  const d = plan.days[Math.min(day, plan.days.length - 1)];
  const city = trip.cities[d.city].city;
  const setStops = (stops: Stop[], at = day) => change({ ...plan, days: plan.days.map((x, i) => (i === at ? { ...x, stops: schedule(stops) } : x)) });
  const date = (i: number) => addDays(trip.startDate, i);
  const dayNames = plan.days.map((_, i) => dateText(date(i), { weekday: "short", day: "numeric" }));
  const w = weather.find((x) => x.date === date(day));
  const walk = useMemo(() => d.stops.reduce((n, s, i) => (i ? n + distanceKm(d.stops[i - 1], s) * 1.3 : 0), 0), [d.stops]);
  const zones = offsetMinutes(city.tz) - offsetMinutes(trip.origin.tz);
  const tabs: Tab[] = readOnly ? ["Plan", "Packing", "Phrases"] : ["Plan", ...(aiOn ? (["Ask"] as const) : []), "Money", "Packing", "Phrases"];

  const goDay = (i: number) => { stopTour.current?.(); setDay(i); setOpen(null); };
  function tour() {
    if (touring !== null) { stopTour.current?.(); return; }
    stopTour.current = map.current?.tour(d.stops, (i) => { setTouring(i); if (i === null) stopTour.current = null; }) ?? null;
  }
  function remove(s: Stop) {
    const before = plan;
    setStops(d.stops.filter((x) => x.id !== s.id));
    toast(`${s.name} removed`, { action: { label: "Undo", onClick: () => change(before) } });
  }
  function toDay(s: Stop, to: number) {
    if (to === day) return;
    change({ ...plan, days: plan.days.map((x, i) => (i === day ? { ...x, stops: schedule(x.stops.filter((k) => k.id !== s.id)) } : i === to ? { ...x, stops: schedule([...x.stops, s]) } : x)) });
    toast(`${s.name} moved to ${dayNames[to]}`);
    setOpen(null);
  }
  async function share() {
    let id = shareId;
    if (!id) {
      id = await shareTrip(trip.id, true).catch(() => null);
      if (!id) { toast.error("Couldn't make a link. Try again."); return; }
      setShareId(id);
    }
    const url = `${location.origin}/t/${id}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: `${placeNames(trip.cities)} trip`, url });
      else { await navigator.clipboard.writeText(url); toast("Link copied. Anyone with it can see this trip, but not change it."); }
    } catch (e) { if ((e as Error).name !== "AbortError") toast(url); }
  }

  const title = placeNames(trip.cities);
  return (
    <main className="print:block">
      <section className="on-photo relative isolate flex min-h-[82svh] flex-col justify-end overflow-hidden bg-[#25292b] pt-24 print:min-h-0">
        <ViewTransition name={`trip-${trip.id}`} share="cover" default="none">
          <div className="no-print absolute inset-0 -z-20 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cover && <img src={cover.src} alt="" fetchPriority="high" className="drift h-full w-full object-cover" />}
          </div>
        </ViewTransition>
        <div className="scrim no-print absolute inset-0 -z-10" />
        <div className="gutter pb-7 sm:pb-10">
          <h1 className={`display ${title.length > 24 ? "text-[clamp(2.4rem,6.4vw,6.5rem)]" : title.length > 9 ? "text-[clamp(3.1rem,min(9.6vw,19vh),10rem)]" : "text-[clamp(4.3rem,min(12.5vw,23vh),13rem)]"}`}><Roll text={title} /></h1>
          <div className="rise mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4" style={{ "--i": 6 } as React.CSSProperties}>
            <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-lg font-medium">
              {readOnly ? <span>{dateText(trip.startDate, { day: "numeric", month: "long", year: "numeric" })}</span> : (
                <input type="date" aria-label="Start date" className="field !w-auto text-base" defaultValue={trip.startDate} onBlur={(e) => { const v = e.target.value; if (v && v !== trip.startDate) moveTrip(trip.id, v).then(() => { toast(`Moved to ${dateText(v)}`); router.refresh(); }).catch(() => toast.error("Couldn't move the trip. Try again.")); }} />
              )}
              <span>{status(trip.startDate, plan.days.length)}</span>
              <span>{plan.days.length} {plan.days.length === 1 ? "day" : "days"}, {trip.people} {trip.people === 1 ? "person" : "people"}</span>
            </p>
            {!readOnly && (
              <div className="no-print flex flex-wrap items-center gap-2">
                <button className="btn" onClick={share}><Link2 size={18} />Share</button>
                <a className="btn btn-line" href={`/api/trips/${trip.id}/calendar`} download><CalendarPlus size={18} />Calendar</a>
                <button className="btn-icon" aria-label="Print the plan" title="Print" onClick={() => print()}><Printer size={20} /></button>
                <button className="btn-icon" aria-label="Delete this trip" title="Delete" onClick={() => toast(`Delete ${title}?`, { duration: 8000, action: { label: "Delete", onClick: () => { waiting.current = null; deleteTrip(trip.id).then(() => router.push("/trips")).catch(() => toast.error("Couldn't delete the trip. Try again.")); } } })}><Trash2 size={19} /></button>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="gutter grid gap-x-14 gap-y-3 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <p className="title max-w-[34ch] text-[clamp(1.5rem,2.5vw,2.3rem)] !font-medium leading-[1.18]">{plan.summary}</p>
        <div className="soft self-end">
          {zones !== 0 && <p>{city.name} is {Math.floor(Math.abs(zones) / 60)} h {Math.abs(zones) % 60 ? `${Math.abs(zones) % 60} min ` : ""}{zones > 0 ? "ahead of" : "behind"} {trip.origin.name}.</p>}
          {shareId && !readOnly && <p className="no-print">Shared by link. <button className="link font-semibold" onClick={() => shareTrip(trip.id, false).then(() => { setShareId(null); toast("The link no longer works."); }).catch(() => toast.error("Couldn't turn the link off. Try again."))}>Stop sharing</button></p>}
          {cover && <p className="no-print text-sm">Photo: <a className="link" href={cover.href} target="_blank" rel="noreferrer">{cover.credit}</a></p>}
        </div>
      </div>

      <nav aria-label="Trip" className="no-print gutter sticky top-0 z-20 flex gap-7 overflow-x-auto bg-page">
        {tabs.map((t) => <button key={t} aria-current={tab === t ? "true" : undefined} onClick={() => { stopTour.current?.(); setTab(t); }} className={`title relative min-h-16 shrink-0 text-xl transition-opacity ${tab === t ? "" : "opacity-70 hover:opacity-100"}`}>{t}{tab === t && <motion.span layoutId="tab" className="absolute inset-x-0 bottom-2.5 h-0.5 bg-current" transition={{ type: "spring", stiffness: 380, damping: 36 }} />}</button>)}
      </nav>

      <div className="gutter grid gap-x-10 gap-y-6 pb-24 pt-4 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] print:block">
        <div className="min-h-[70vh] min-w-0">
          <div hidden={tab !== "Plan"}>
            <div role="group" aria-label="Days" className="no-print -mx-1 flex gap-2 overflow-x-auto p-1 pb-3">
              {plan.days.map((x, i) => {
                const f = weather.find((y) => y.date === date(i));
                const Icon = f && SKY[f.sky], image = x.stops.find((k) => k.image)?.image, on = i === day;
                return (
                  <button key={i} aria-pressed={on} onClick={() => goDay(i)} className={`group on-photo relative h-28 shrink-0 overflow-hidden rounded-xl bg-[#25292b] text-left transition-[width] duration-700 ease-arrive ${on ? "w-52" : "w-32 hover:w-36"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {image && <img src={photo(image, 480)} alt="" className={`absolute left-1/2 top-0 h-full w-52 max-w-none -translate-x-1/2 object-cover transition duration-700 ${on ? "" : "scale-110 brightness-75"}`} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                    <span className="absolute inset-0 bg-linear-to-t from-[#101314]/85 to-[#101314]/15" />
                    <span className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2 whitespace-nowrap">
                      <span className="title text-lg leading-tight">{dayNames[i]}</span>
                      <span className="flex items-center gap-1 text-[0.95rem] font-medium">{Icon && <><Icon size={16} aria-label={SKY_NAME[f.sky]} />{Math.round(f.high)}°</>}</span>
                    </span>
                    {trip.cities.length > 1 && <span className="absolute left-3 top-2 max-w-[calc(100%-1.5rem)] truncate text-sm font-medium [text-shadow:0_1px_8px_rgb(0_0_0/0.8)]">{trip.cities[x.city].city.name}</span>}
                  </button>
                );
              })}
            </div>
            <div key={`day ${day}`} className="rise mt-7 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1 basis-72">
                <h2 className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">{d.title}</h2>
                <p className="soft mt-2">
                  {w ? `${w.forecast ? "Forecast" : "Usually"} ${Math.round(w.low)} to ${Math.round(w.high)}°, ${w.rain}% chance of rain` : city.name}{d.stops.length > 1 && `. ${walk.toFixed(1)} km between stops`}
                </p>
              </div>
              {d.stops.length > 0 && !noMap && <button className="btn no-print" onClick={tour}>{touring !== null ? <><Square size={16} fill="currentColor" />Stop</> : <><Play size={16} fill="currentColor" />Preview the day</>}</button>}
            </div>

            <Reorder.Group key={day} axis="y" values={d.stops} onReorder={(s) => setStops(s)} className="mt-5">
              {d.stops.map((s, i) => (
                <StopCard
                  key={s.id} stop={s} index={i} count={d.stops.length} next={d.stops[i + 1]} open={open === s.id} live={touring === i} currency={trip.currency} readOnly={readOnly} dayNames={dayNames} day={day}
                  onOpen={() => { setOpen(open === s.id ? null : s.id); if (open !== s.id) map.current?.show(s); }}
                  onChange={(n) => setStops(d.stops.map((x) => (x.id === n.id ? n : x)))}
                  onMove={(by) => { const n = [...d.stops]; [n[i], n[i + by]] = [n[i + by], n[i]]; setStops(n); }}
                  onDay={(to) => toDay(s, to)} onSwap={() => setPicker({ swap: s, kind: s.kind })} onRemove={() => remove(s)}
                />
              ))}
            </Reorder.Group>
            {d.stops.length === 0 && <p className="mt-4 max-w-prose text-lg">Nothing planned today. {readOnly ? "" : "Add a place, or leave it free on purpose."}</p>}
            {!readOnly && (
              <div className="no-print mt-5 flex flex-wrap gap-2">
                <button className="btn btn-line" disabled={d.stops.length >= 16} onClick={() => setPicker({ kind: null })}><Plus size={19} />Add a stop</button>
                {d.stops.length > 2 && <button className="btn btn-line" onClick={() => { setStops(shortestOrder(d.stops)); toast("Put in the shortest order"); }}>Shortest route</button>}
              </div>
            )}
            <p className="soft mt-9 max-w-prose text-sm">
              {trip.writtenByAi ? "Written by AI from places in" : "Planned from places in"} the free travel guide Wikivoyage{plan.sources.length > 0 && <> ({plan.sources.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a className="link" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></span>)})</>}, shared under <a className="link" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Check opening hours before you go. Weather by <a className="link" href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a>.
            </p>
          </div>
          {tab === "Ask" && <div className="rise pt-5"><Ask tripId={trip.id} onPlan={(p) => { waiting.current = null; setPlan(p); }} /></div>}
          {tab === "Money" && <div className="rise pt-5"><Money trip={trip} plan={plan} rates={rates} /></div>}
          {tab === "Packing" && <div className="rise pt-5"><Packing trip={trip} plan={plan} weather={weather} change={change} readOnly={readOnly} /></div>}
          {tab === "Phrases" && <div className="rise pt-5"><Phrases cities={trip.cities} /></div>}

          <div className="print-all hidden">
            {plan.days.map((x, i) => (
              <section key={i} className="mb-6 break-inside-avoid"><h2 className="text-xl font-bold">{dayNames[i]}: {x.title}</h2><ul>{x.stops.map((s) => <li key={s.id}><b>{s.start}</b> {s.name}{s.address && `, ${s.address}`}{s.note && ` (${s.note})`}</li>)}</ul></section>
            ))}
          </div>
        </div>
        <aside aria-label="Map" className={`no-print relative order-first h-[46svh] ${tab === "Plan" ? "" : "max-lg:hidden"} overflow-hidden rounded-2xl bg-mist lg:sticky lg:top-20 lg:order-none lg:h-[calc(100dvh-6rem)]`}>
          <TripMap ref={map} onFail={() => setNoMap(true)} stops={d.stops} centre={city} theme={theme} active={touring !== null ? d.stops[touring]?.id ?? null : open} onPick={(id) => { setTab("Plan"); setOpen(id); }} />
          {touring !== null && d.stops[touring] && (
            <div aria-live="polite" key={touring} className="on-photo pointer-events-none absolute inset-x-3 top-3 max-w-sm overflow-hidden rounded-xl bg-[#25292b] max-sm:[&_.unveil]:hidden sm:right-auto sm:w-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {d.stops[touring].image && <div className="unveil h-40"><img src={photo(d.stops[touring].image!, 640)} alt="" className="h-full w-full object-cover" /></div>}
              <p className="rise p-4"><b className="title block text-xl leading-tight">{d.stops[touring].name}</b>{d.stops[touring].start}</p>
            </div>
          )}
        </aside>
      </div>
      {picker && (
        <PlacePicker tripId={trip.id} city={d.city} kind={picker.kind} currency={trip.currency} title={picker.swap ? `Instead of ${picker.swap.name}` : `Add to ${dayNames[day]}`}
          near={picker.swap ?? d.stops.at(-1) ?? city} onClose={() => setPicker(null)}
          onPick={(s) => { const { swap } = picker; setStops(swap ? d.stops.map((x) => (x.id === swap.id ? s : x)) : [...d.stops, s]); setOpen(null); }} />
      )}
    </main>
  );
}
