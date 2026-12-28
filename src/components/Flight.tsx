"use client";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { City } from "@/lib/city";
import { distanceKm, localTime } from "@/lib/geo";
import { engine, throttle } from "@/lib/sound";
import type { Telemetry } from "@/scene/globe";
import { Ribbon } from "./Ribbon";

type Borders = (lat: number, lon: number) => string | null;
let borders: Promise<Borders> | null = null;
/** Finds the country under the plane. */
const loadBorders = () =>
  (borders ??= (async () => {
    const [{ feature }, { geoContains, geoBounds }, topo] = await Promise.all([import("topojson-client"), import("d3-geo"), fetch("/world/countries.json").then((r) => r.json())]);
    const list = (feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection).features.map((f) => ({ f, name: String(f.properties?.name ?? ""), box: geoBounds(f) }));
    let last: (typeof list)[number] | null = null;
    return (lat, lon) => {
      if (last && geoContains(last.f, [lon, lat])) return last.name;
      last = list.find(({ f, box: [[w, s], [e, n]] }) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e) && geoContains(f, [lon, lat])) ?? null;
      return last?.name ?? null;
    };
  })());

export function useSound() {
  const [on, setOn] = useState(false);
  useEffect(() => () => engine(false), []);
  const toggle = () => { engine(!on); setOn(!on); };
  return [on, toggle] as const;
}

export function SoundButton({ on, toggle }: { on: boolean; toggle: () => void }) {
  return <button className="btn-icon" aria-pressed={on} aria-label="Cabin sound" title="Cabin sound" onClick={toggle}>{on ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>;
}

const Dial = ({ name, value, className = "" }: { name: string; value: string; className?: string }) => (
  <div className={`min-w-0 ${className}`}>
    <dt className="soft text-sm">{name}</dt>
    <dd className="wide truncate text-lg leading-tight sm:text-2xl">{value}</dd>
  </div>
);

/** The instruments along the bottom of the screen while flying. */
export function Instruments({ now, stops, children, note }: { now: Telemetry | null; stops: City[]; children: React.ReactNode; note: string }) {
  const [find, setFind] = useState<{ at: Borders } | null>(null);
  useEffect(() => { let live = true; loadBorders().then((at) => live && setFind({ at })).catch(() => {}); return () => { live = false; }; }, []);
  useEffect(() => { if (now) throttle(now.speed); }, [now]);
  const lat = now ? Math.round(now.at.lat * 2) / 2 : null, lon = now ? Math.round(now.at.lon * 2) / 2 : null;
  const over = useMemo(() => (find && lat !== null && lon !== null ? find.at(lat, lon) ?? "Open water" : "Climbing"), [find, lat, lon]);
  const to = stops[(now?.leg ?? 0) + 1];
  const left = now && to ? distanceKm(now.at, to) : null;
  return (
    <section aria-label="Flight" className="panel absolute inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <Ribbon className="h-3" />
      <div className="mx-auto flex max-w-[96rem] flex-wrap items-center gap-x-10 gap-y-3 px-4 py-4 sm:px-8 sm:py-5">
        <dl className="grid flex-1 grid-cols-3 gap-x-5 gap-y-2.5 sm:grid-cols-5">
          <Dial name="Now over" value={over} className="col-span-3 sm:col-span-1" />
          <Dial name="Altitude" value={`${Math.round((now?.altitude ?? 0) * 10) * 100} m`} />
          <Dial name="Speed" value={`${Math.round((now?.speed ?? 0) / 10) * 10} km/h`} />
          {left !== null && to ? <Dial name={`To ${to.name}`} value={`${Math.round(left).toLocaleString("en-GB")} km`} /> : <Dial name="Nearest city" value={now?.near?.name ?? "None yet"} />}
          {to ? <Dial name="Time there" value={localTime(to.tz)} className="hidden sm:block" /> : now?.near ? <Dial name="Time there" value={localTime(now.near.tz)} className="hidden sm:block" /> : null}
        </dl>
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
          <p role="status" className="font-semibold sm:max-w-56">{note}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
