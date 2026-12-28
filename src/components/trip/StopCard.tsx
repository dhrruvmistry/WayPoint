"use client";
import { ArrowDown, ArrowUp, Bus, Check, Footprints, GripVertical, Repeat2, Trash2 } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { hoursText } from "@/lib/geo";
import { money } from "@/lib/money";
import { photo } from "@/lib/photo";
import { travel } from "@/lib/planner";
import { KIND_NAMES, type Stop } from "@/lib/trip";

type Props = {
  stop: Stop; index: number; count: number; next?: Stop; open: boolean; live: boolean; currency: string; readOnly: boolean;
  dayNames: string[]; day: number; onOpen: () => void; onChange: (s: Stop) => void; onMove: (by: -1 | 1) => void; onDay: (day: number) => void; onSwap: () => void; onRemove: () => void;
};

export function StopCard({ stop: s, index, count, next, open, live, currency, readOnly, dayNames, day, ...on }: Props) {
  const controls = useDragControls();
  const hop = next ? travel(s, next) : null;
  return (
    <Reorder.Item as="li" value={s} dragListener={false} dragControls={controls} className="relative list-none bg-page" whileDrag={{ scale: 1.02, zIndex: 20 }}>
      <div className={`rise group/stop -mx-3 grid grid-cols-[3.4rem_minmax(0,1fr)] gap-x-3 rounded-2xl p-3 transition-colors duration-300 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-x-4 ${live || open ? "bg-mist" : "hover:bg-mist"}`} style={{ "--i": index } as React.CSSProperties}>
        <div className="flex flex-col items-start gap-2.5 pt-1">
          <span className="title text-lg leading-none">{s.start}</span>
          {readOnly ? <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-sm font-semibold text-page">{index + 1}</span> : (
            <button className="grid h-7 w-7 place-items-center rounded-full bg-ink text-sm font-semibold text-page" aria-pressed={!!s.done} title={s.done ? "Done" : "Mark done"} onClick={() => on.onChange({ ...s, done: !s.done })}>
              {s.done ? <Check size={16} strokeWidth={3.5} /> : index + 1}
              <span className="sr-only">, {s.name} done</span>
            </button>
          )}
        </div>
        <div className="flex min-w-0 gap-3">
          <button className="min-w-0 flex-1 text-left" aria-expanded={open} onClick={on.onOpen}>
            <span className={`title block text-[1.35rem] !leading-[1.15] ${s.done ? "line-through opacity-75" : ""}`}>{s.name}</span>
            <span className="soft mt-1 block text-[0.95rem]">{KIND_NAMES[s.kind]}, {hoursText(s.minutes / 60)}{s.cost !== null && `, ${s.cost ? `about ${money(s.cost, currency)} each` : "free"}`}</span>
            {s.why && <span className={`mt-2 max-w-prose ${open ? "block" : "line-clamp-2"}`}>{s.why}</span>}
            {s.note && !open && <span className="mt-1.5 block font-semibold">{s.note}</span>}
          </button>
          {s.image && !open && (
            // Photos come straight from Wikimedia Commons at the size asked for.
            <span className="unveil h-24 w-24 shrink-0 rounded-xl sm:h-32 sm:w-48" style={{ "--i": index } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo(s.image, 480)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-1000 ease-arrive group-hover/stop:scale-110" onError={(e) => { e.currentTarget.parentElement!.style.display = "none"; }} />
            </span>
          )}
          {!readOnly && <button className="no-print hidden h-11 w-8 shrink-0 cursor-grab touch-none place-items-center opacity-70 sm:grid" aria-hidden tabIndex={-1} onPointerDown={(e) => controls.start(e)}><GripVertical size={20} /></button>}
        </div>

        {open && (
          <div className="reveal-down col-span-2 mt-4 space-y-4 sm:col-span-1 sm:col-start-2">
            {s.image && (
              <div className="unveil aspect-[16/10] rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo(s.image, 1280)} alt={s.name} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.parentElement!.style.display = "none"; }} />
              </div>
            )}
            <dl className="soft space-y-0.5 text-[0.95rem]">
              {s.hours && <div><dt className="inline font-bold">Open: </dt><dd className="inline">{s.hours}</dd></div>}
              {s.price && <div><dt className="inline font-bold">Price: </dt><dd className="inline">{s.price}</dd></div>}
              {s.address && <div><dt className="inline font-bold">Address: </dt><dd className="inline">{s.address}</dd></div>}
            </dl>
            <p className="flex flex-wrap gap-x-5 gap-y-1 font-semibold">
              {s.url && <a className="link" href={s.url} target="_blank" rel="noreferrer nofollow">Website</a>}
              <a className="link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name)}%20${s.lat}%2C${s.lon}`} target="_blank" rel="noreferrer">Directions</a>
              {s.image && <a className="link" href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(s.image)}`} target="_blank" rel="noreferrer">Photo credit</a>}
            </p>
            {!readOnly && (
              <div className="no-print space-y-3">
                <textarea className="field min-h-20" aria-label={`Note for ${s.name}`} placeholder="Add a note, like a booking number" maxLength={500} defaultValue={s.note} onBlur={(e) => { if (e.target.value !== (s.note ?? "")) on.onChange({ ...s, note: e.target.value || undefined }); }} />
                <div className="flex flex-wrap gap-3">
                  <label className="grid text-sm font-semibold">Cost each, {currency}
                    <input className="field mt-1 !w-32" inputMode="decimal" defaultValue={s.cost ?? ""} maxLength={9} onBlur={(e) => { const v = e.target.value.trim(); const n = v === "" ? null : Number(v.replace(",", ".")); if (n === null || (Number.isFinite(n) && n >= 0)) on.onChange({ ...s, cost: n }); }} />
                  </label>
                  <label className="grid text-sm font-semibold">Stay
                    <select className="field mt-1 !w-36" value={s.minutes} onChange={(e) => on.onChange({ ...s, minutes: +e.target.value })}>
                      {[...new Set([15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 420, s.minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{hoursText(m / 60)}</option>)}
                    </select>
                  </label>
                  {dayNames.length > 1 && (
                    <label className="grid text-sm font-semibold">Day
                      <select className="field mt-1 !w-36" value={day} onChange={(e) => on.onDay(+e.target.value)}>{dayNames.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <button className="btn btn-line mr-1" onClick={on.onSwap}><Repeat2 size={18} />Swap</button>
                  <button className="btn-icon" aria-label={`Move ${s.name} earlier`} title="Earlier" disabled={index === 0} onClick={() => on.onMove(-1)}><ArrowUp size={20} /></button>
                  <button className="btn-icon" aria-label={`Move ${s.name} later`} title="Later" disabled={index === count - 1} onClick={() => on.onMove(1)}><ArrowDown size={20} /></button>
                  <button className="btn-icon" aria-label={`Remove ${s.name}`} title="Remove" onClick={on.onRemove}><Trash2 size={19} /></button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {hop && <p className="soft flex items-center gap-2 py-1.5 pl-[4.15rem] text-[0.95rem] sm:pl-20">{hop.walk ? <Footprints size={16} /> : <Bus size={16} />}{Math.max(1, hop.minutes)} min {hop.walk ? "walk" : "by transport"}</p>}
    </Reorder.Item>
  );
}
