"use client";
import { LIVERIES } from "@/lib/liveries";
import { setLivery, useLivery } from "@/lib/livery-store";

/** Repaints the plane, and everything else with it. */
export function LiveryPicker() {
  const now = useLivery();
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">Paint the plane</legend>
      {LIVERIES.map((l) => (
        <label key={l.id} title={l.name} className="grid h-11 w-10 place-items-center">
          <input type="radio" name="livery" className="peer sr-only" checked={now.id === l.id} onChange={() => setLivery(l.id)} />
          <span className="sr-only">{l.name}</span>
          <svg viewBox="0 0 24 32" aria-hidden className="h-8 w-6 rounded-[4px] transition-transform duration-150 peer-checked:-translate-y-1 peer-checked:outline-3 peer-checked:outline-offset-2 peer-checked:outline-current peer-focus-visible:outline-3 peer-focus-visible:outline-dashed peer-focus-visible:outline-offset-4 peer-focus-visible:outline-current">
            <rect width="24" height="32" fill={l.sky} /><rect y="0" width="24" height="12" fill={l.sea} />
            {l.stripes.map((s, i) => <rect key={s} y={12 + i * 3.4} width="24" height="3.5" fill={s} />)}
            <rect x=".75" y=".75" width="22.5" height="30.5" rx="3.4" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
          </svg>
        </label>
      ))}
    </fieldset>
  );
}
