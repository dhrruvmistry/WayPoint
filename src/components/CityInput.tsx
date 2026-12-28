"use client";
import { useEffect, useId, useRef, useState } from "react";
import { searchAnywhere, searchCities, type City, type KnownCity } from "@/lib/city";

type Props = { cities: KnownCity[]; onPick: (c: City) => void; label: string; placeholder: string; className?: string; autoFocus?: boolean; onCancel?: () => void; big?: boolean };

/** Finds a city as you type: ours first, then anywhere on Earth. */
export function CityInput({ cities, onPick, label, placeholder, className = "", autoFocus, onCancel, big }: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const [far, setFar] = useState<{ for: string; found: City[] }>({ for: "", found: [] });
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const known = searchCities(cities, text);
  const extra = far.for === text ? far.found.filter((f) => !known.some((k) => k.name === f.name && k.iso === f.iso)) : [];
  const options = [...known, ...extra].slice(0, 6);
  const few = known.length < 3;

  useEffect(() => {
    const q = text.trim();
    if (q.length < 3 || !few) return;
    let live = true;
    const t = setTimeout(() => searchAnywhere(q, cities).then((found) => live && setFar({ for: text, found })).catch(() => live && setFar({ for: text, found: [] })), 260);
    return () => { live = false; clearTimeout(t); };
  }, [text, few, cities]);

  const pick = (c: City) => { setText(""); setOpen(false); onPick({ name: c.name, country: c.country, iso: c.iso, lat: c.lat, lon: c.lon, tz: c.tz, code: c.code }); };
  const show = open && text.trim().length > 0;
  const empty = show && options.length === 0 && far.for === text;

  return (
    <div className={`relative ${className}`} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); if (!text) onCancel?.(); } }}>
      <input
        ref={input} value={text} placeholder={placeholder} aria-label={label} autoFocus={autoFocus} autoComplete="off" spellCheck={false} enterKeyHint="go"
        role="combobox" aria-expanded={show && options.length > 0} aria-controls={`${id}-list`} aria-activedescendant={show && options[at] ? `${id}-${at}` : undefined} aria-autocomplete="list"
        className={`field font-normal ${big ? "!min-h-13 text-lg" : ""}`}
        onChange={(e) => { setText(e.target.value); setAt(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => (options.length ? (a + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length : 0)); }
          else if (e.key === "Enter" && options[at]) { e.preventDefault(); pick(options[at]); }
          else if (e.key === "Escape") { setText(""); setOpen(false); onCancel?.(); }
        }}
      />
      <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!show || !options.length} className="panel absolute left-0 top-full z-40 mt-2 w-full min-w-72 max-w-md overflow-hidden rounded-xl p-1.5 font-normal shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45),0_0_0_1px_var(--color-line)]">
        {options.map((c, i) => (
          <li key={`${c.name}${c.lat}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => { e.preventDefault(); pick(c); }} onPointerMove={() => setAt(i)}
            className="flex cursor-pointer items-baseline justify-between gap-4 rounded-lg px-3 py-2.5 text-base aria-selected:bg-tint">
            <span className="min-w-0 truncate"><span className="font-semibold">{c.name}</span> <span className="soft">{c.country}</span></span><span className="soft text-sm">{c.code}</span>
          </li>
        ))}
      </ul>
      {empty && <p role="status" className="panel absolute left-0 top-full z-40 mt-2 rounded-xl px-4 py-3 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45)] text-base">No place called “{text.trim()}”. Check the spelling.</p>}
    </div>
  );
}
