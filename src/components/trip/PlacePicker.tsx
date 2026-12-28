"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Point } from "@/lib/geo";
import { money } from "@/lib/money";
import { photo } from "@/lib/photo";
import { KIND_NAMES, KINDS, type Kind, type Stop } from "@/lib/trip";

type Found = Stop & { km: number };
type Props = { tripId: string; city: number; near: Point; kind: Kind | null; title: string; currency: string; onPick: (s: Stop) => void; onClose: () => void };

/** Real places near a stop, to add or swap in. */
export function PlacePicker({ tripId, city, near, kind: first, title, currency, onPick, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind | null>(first);
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const q = new URLSearchParams({ city: String(city), lat: String(near.lat), lon: String(near.lon), ...(kind && { kind }), ...(text && { q: text }) });
      try {
        const r = await fetch(`/api/trips/${tripId}/places?${q}`);
        const body = await r.json();
        if (!live) return;
        if (r.ok) { setFound(body.places); setError(""); } else setError(body.error);
      } catch { if (live) setError("Couldn't look up places. Check your connection and try again."); }
    }, text ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [tripId, city, near.lat, near.lon, kind, text]);
  return (
    <dialog ref={box} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }} aria-label={title}
      className="reveal-down m-auto bg-panel text-ink max-h-[86dvh] w-[min(38rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl p-0 backdrop:bg-[#101314]/65 backdrop:backdrop-blur-sm open:flex">
      <div className="p-5 pb-3 sm:p-6 sm:pb-3">
        <div className="flex items-start justify-between gap-3"><h2 className="title text-2xl">{title}</h2><button className="btn-icon -mr-2 -mt-1.5" aria-label="Close" onClick={() => box.current?.close()}><X size={22} /></button></div>
        <input className="field mt-3" placeholder="Search by name" aria-label="Search places by name" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {[null, ...KINDS].map((k) => <button key={k ?? "all"} className="chip shrink-0" aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? KIND_NAMES[k] : "Everything"}</button>)}
        </div>
      </div>
      <ul className="min-h-40 overflow-y-auto px-3 pb-4 sm:px-4">
        {error && <li className="p-3 font-semibold">{error}</li>}
        {!found && !error && <li className="soft p-3">Looking nearby</li>}
        {found?.length === 0 && <li className="p-3">Nothing here that isn&apos;t already on your trip. Try another kind of place.</li>}
        {found?.map(({ km, ...s }) => (
          <li key={s.id}>
            <button className="flex w-full gap-4 rounded-xl p-3 text-left transition-colors hover:bg-mist" onClick={() => { onPick(s); box.current?.close(); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.image && <img src={photo(s.image, 320)} alt="" loading="lazy" className="h-20 w-24 shrink-0 rounded-lg bg-mist object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
              <span className="min-w-0 flex-1">
              <span className="flex justify-between gap-3"><b className="text-lg leading-snug">{s.name}</b><span className="shrink-0 font-semibold">{km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`}</span></span>
              <span className="soft line-clamp-2">{s.why || KIND_NAMES[s.kind]}</span>
              {s.cost !== null && <span className="font-semibold">{s.cost ? money(s.cost, currency) : "Free"}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
