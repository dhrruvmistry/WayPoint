"use client";
import { Check, Send, Volume2 } from "lucide-react";
import { useState } from "react";
import { convert, localCurrency, money, type Rates } from "@/lib/money";
import { packingList } from "@/lib/packing";
import { LANGUAGES, languageOf, MEANINGS } from "@/lib/phrases";
import { KIND_NAMES, KINDS, type Leg, type Plan } from "@/lib/trip";
import type { Weather } from "@/lib/weather";
import type { TripData } from "./TripView";

export function Money({ trip, plan, rates }: { trip: TripData; plan: Plan; rates: Rates }) {
  const stops = plan.days.flatMap((d) => d.stops);
  const unknown = stops.filter((s) => s.cost === null).length;
  const byKind = KINDS.map((k) => ({ k, sum: stops.filter((s) => s.kind === k).reduce((n, s) => n + (s.cost ?? 0), 0) * trip.people })).filter((x) => x.sum > 0);
  const total = byKind.reduce((n, x) => n + x.sum, 0);
  const left = trip.budget - total;
  const locals = [...new Set(trip.cities.map((c) => localCurrency(c.city.iso)))].filter((c) => c !== trip.currency && rates[c]);
  return (
    <div className="space-y-9">
      <section>
        <h2 className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">{total > 0 ? `About ${money(total, trip.currency)} for ${trip.people === 1 ? "one" : trip.people}` : "No costs yet"}</h2>
        <p className="soft mt-2 max-w-prose">Food, tickets and activities on the plan. Flights and the place you stay aren&apos;t included.{unknown > 0 && ` ${unknown} of ${stops.length} stops have no price in the guide. Open a stop to set one.`}</p>
        {byKind.length > 0 && (
          <ul className="mt-5 space-y-3">
            {byKind.map(({ k, sum }) => (
              <li key={k}>
                <div className="flex justify-between font-semibold"><span>{KIND_NAMES[k]}</span><span>{money(sum, trip.currency)}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]"><div className="grow-bar h-full rounded-full" style={{ width: `${(sum / total) * 100}%`, background: "var(--accent)" }} /></div>
              </li>
            ))}
          </ul>
        )}
        {trip.budget > 0 && total > 0 && (
          <p className="mt-5 text-lg font-semibold">{left >= 0 ? `That leaves ${money(left, trip.currency)} of your ${money(trip.budget, trip.currency)} for flights, the stay and surprises.` : `That's ${money(-left, trip.currency)} over your ${money(trip.budget, trip.currency)} budget. Swap a few stops, or open one to change its cost.`}</p>
        )}
      </section>
      {locals.map((c) => <Converter key={c} from={c} to={trip.currency} rates={rates} />)}
      {locals.length > 0 && <p className="soft text-sm">Rates by <a className="link" href="https://www.exchangerate-api.com">Exchange Rate API</a>, updated daily.</p>}
    </div>
  );
}

function Converter({ from, to, rates }: { from: string; to: string; rates: Rates }) {
  const [text, setText] = useState(String(rates[from] > 50 ? 1000 : 10));
  const value = convert(Number(text) || 0, from, to, rates);
  return (
    <section>
      <h2 className="title text-xl">On the street</h2>
      <label className="mt-3 flex flex-wrap items-center gap-3 text-2xl font-semibold">
        <span>{from}</span><input className="field !w-40 text-2xl font-semibold" inputMode="decimal" value={text} maxLength={9} aria-label={`Amount in ${from}`} onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ""))} />
        <output>is {value === null ? "unknown" : money(value, to)}</output>
      </label>
    </section>
  );
}

export function Packing({ trip, plan, weather, change, readOnly }: { trip: TripData; plan: Plan; weather: Weather[]; change: (p: Plan) => void; readOnly: boolean }) {
  const stops = plan.days.flatMap((d) => d.stops.map((s) => s.name));
  const abroad = trip.cities.some((c) => c.city.iso !== trip.origin.iso);
  const list = packingList(weather, plan.days.length, trip.interests, abroad, stops);
  const done = new Set(plan.packed);
  const n = list.filter((i) => done.has(i)).length;
  return (
    <section>
      <h2 className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">{n === list.length ? "All packed" : `${n} of ${list.length} packed`}</h2>
      <p className="soft mt-2 max-w-prose">Worked out from the weather, how long you&apos;re away and what&apos;s on your plan.</p>
      <ul className="mt-5 grid gap-x-6 sm:grid-cols-2">
        {list.map((item) => (
          <li key={item}>
            <label className="flex min-h-12 items-center gap-3 rounded-lg text-[1.05rem] font-medium">
              <input type="checkbox" className="peer sr-only" disabled={readOnly} checked={done.has(item)} onChange={(e) => change({ ...plan, packed: e.target.checked ? [...plan.packed, item] : plan.packed.filter((x) => x !== item) })} />
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-md shadow-[inset_0_0_0_1.5px_currentColor] peer-checked:bg-accent peer-checked:text-accent-ink peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-current [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"><Check size={18} strokeWidth={3.5} /></span>
              <span className="peer-checked:line-through peer-checked:opacity-75">{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Phrases({ cities }: { cities: Leg[] }) {
  const langs = [...new Set(cities.map((c) => languageOf(c.city.iso)).filter((l): l is string => Boolean(l)))];
  const speak = (text: string, voice: string) => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\s*\(.*?\)/g, ""));
    u.lang = voice;
    u.voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-") === voice) ?? speechSynthesis.getVoices().find((v) => v.lang.startsWith(voice.slice(0, 2))) ?? null;
    u.rate = 0.85;
    speechSynthesis.speak(u);
  };
  if (!langs.length) return <p className="max-w-prose text-lg">There&apos;s no phrase list for {cities.map((c) => c.city.country).join(" or ")} yet. English is a good place to start.</p>;
  return (
    <div className="space-y-10">
      {langs.map((id) => {
        const l = LANGUAGES[id];
        return (
          <section key={id}>
            <h2 className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">A little {l.name}</h2>
            <p className="soft mt-1">Tap a phrase to hear it.</p>
            <ul className="mt-4 divide-y divide-[color-mix(in_srgb,var(--ink)_12%,transparent)]">
              {l.say.map((text, i) => (
                <li key={MEANINGS[i]}>
                  <button className="group flex w-full items-center gap-4 py-3.5 text-left" onClick={() => speak(text, l.voice)}>
                    <span className="min-w-0 flex-1"><span className="soft block text-sm">{MEANINGS[i]}</span><span lang={l.voice} dir="auto" className="block text-xl font-semibold leading-snug">{text}</span>{l.sound && <span className="soft block">{l.sound[i]}</span>}</span>
                    <Volume2 size={22} className="shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const IDEAS = ["Make day 1 easier", "More local food, fewer museums", "What if it rains?", "Add somewhere with a view at sunset"];
export function Ask({ tripId, onPlan }: { tripId: string; onPlan: (p: Plan) => void }) {
  const [log, setLog] = useState<{ me: boolean; text: string }[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(message: string) {
    if (!message.trim() || busy) return;
    setText("");
    setBusy(true);
    setLog((l) => [...l, { me: true, text: message }]);
    try {
      const r = await fetch(`/api/trips/${tripId}/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });
      const body = await r.json().catch(() => ({}));
      if (r.ok) onPlan(body.plan);
      setLog((l) => [...l, { me: false, text: r.ok ? body.reply : body.error || "That didn't work. Try again." }]);
    } catch {
      setLog((l) => [...l, { me: false, text: "You seem to be offline. Check your connection and try again." }]);
    }
    setBusy(false);
  }
  return (
    <section>
      <h2 className="title text-[clamp(1.8rem,3vw,2.6rem)] !leading-[1.05]">Ask for a change</h2>
      <p className="soft mt-2 max-w-prose">Say it the way you&apos;d say it to a friend who knows the city. Only real places from the guide are added.</p>
      <ol aria-live="polite" className="mt-5 space-y-3">
        {log.map((m, i) => <li key={i} className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 ${m.me ? "ml-auto bg-accent text-accent-ink" : "bg-[color-mix(in_srgb,var(--ink)_9%,transparent)]"}`}>{m.text}</li>)}
        {busy && <li className="soft font-medium">Redrawing your route</li>}
      </ol>
      {log.length === 0 && <div className="flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} className="btn btn-line" onClick={() => send(i)}>{i}</button>)}</div>}
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Your message" placeholder="Swap the museum for a beach" />
        <button className="btn" disabled={busy || !text.trim()} aria-label="Send"><Send size={18} /></button>
      </form>
    </section>
  );
}
