"use client";
import { useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { City } from "@/lib/city";
import type { Scene } from "@/lib/day";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const minutes = (clock: string) => { const [h, m] = clock.split(":").map(Number); return h * 60 + m; };
const clock = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(Math.floor(n) % 60).padStart(2, "0")}`;
/** Where each next place opens, as a share of the screen. */
const DOORS = [[50, 58], [60, 60], [42, 58], [56, 62], [46, 58]];

/** The route of the day, drawn to scale in a 100 by 100 box. */
function route(day: Scene[]) {
  const k = Math.cos((day[0].lat * Math.PI) / 180), xs = day.map((s) => s.lon * k), ys = day.map((s) => -s.lat);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)], w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, size = Math.max(w, h) || 1;
  const at = day.map((_, i) => [10 + ((xs[i] - x0 + (size - w) / 2) / size) * 80, 10 + ((ys[i] - y0 + (size - h) / 2) / size) * 80]);
  let total = 0;
  const upTo = at.map((p, i) => (i ? (total += Math.hypot(p[0] - at[i - 1][0], p[1] - at[i - 1][1])) : 0));
  return { at, total: total || 1, upTo };
}

/** A real day in the chosen city. Scrolling walks from one stop into the next. */
export function DayWalk({ city, action, onPlan, busy }: { city: City; action: string; onPlan: () => void; busy: boolean }) {
  const [found, setFound] = useState<{ key: string; day: Scene[] | null }>({ key: "", day: null });
  const key = `${city.name}, ${city.country}`;
  useEffect(() => {
    const stop = new AbortController();
    const q = new URLSearchParams({ name: city.name, country: city.country, lat: String(city.lat), lon: String(city.lon) });
    // A short wait, so stepping through the cities asks only about the last one.
    const timer = setTimeout(() => fetch(`/api/day?${q}`, { signal: stop.signal }).then((r) => r.json())
      .then((b: { day?: Scene[] | null }) => setFound({ key, day: b.day ?? null }))
      .catch(() => { if (!stop.signal.aborted) setFound({ key, day: null }); }), 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [key, city.name, city.country, city.lat, city.lon]);

  if (found.key !== key) return <section aria-busy className="on-photo grid min-h-svh place-items-center bg-[#25292b]"><p className="title text-xl">Laying out a day in {city.name}</p></section>;
  return found.day && <Walk key={key} day={found.day} city={city.name} action={action} onPlan={onPlan} busy={busy} />;
}

function Walk({ day, city, action, onPlan, busy }: { day: Scene[]; city: string; action: string; onPlan: () => void; busy: boolean }) {
  const box = useRef<HTMLElement>(null), time = useRef<HTMLSpanElement>(null), line = useRef<SVGPolylineElement>(null), me = useRef<SVGCircleElement>(null);
  const shots = useRef<(HTMLDivElement | null)[]>([]), texts = useRef<(HTMLLIElement | null)[]>([]);
  const calm = useReducedMotion();
  const map = useMemo(() => route(day), [day]);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  const eased = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });

  /* One number, how far along the day we are, sets every photo, word and line. */
  const draw = (p: number) => {
    const at = p * (day.length - 1);
    const into = day.map((_, i) => (i === 0 ? 1 : smooth((at - i + 0.72) / 0.6)));
    day.forEach((s, i) => {
      const shot = shots.current[i], text = texts.current[i], next = into[i + 1] ?? 0;
      if (shot) {
        const [x, y] = DOORS[i % DOORS.length], [nx, ny] = DOORS[(i + 1) % DOORS.length], shut = 1 - into[i];
        shot.style.visibility = into[i] <= 0 || next >= 1 ? "hidden" : "visible";
        if (calm) shot.style.opacity = into[i] > 0.5 ? "1" : "0";
        else {
          shot.style.clipPath = shut > 0 ? `inset(${y * shut}% ${(100 - x) * shut}% ${(100 - y) * shut}% ${x * shut}% round ${22 * Math.min(1, shut * 4)}px)` : "none";
          const img = shot.firstElementChild as HTMLElement;
          img.style.transformOrigin = next > 0 ? `${nx}% ${ny}%` : `${x}% ${y}%`;
          img.style.transform = `scale(${1 + shut * 0.35 + next * 0.55})`;
        }
      }
      if (text) {
        const show = i === 0 ? 1 - smooth(next * 3) : Math.min(smooth((into[i] - 0.6) / 0.4), 1 - smooth(next * 3));
        text.style.opacity = String(show);
        text.style.visibility = show < 0.01 ? "hidden" : "visible";
        if (!calm) text.style.transform = `translateY(${(next > 0 ? -1 : 1) * (1 - show) * 34}px)`;
      }
    });
    const i = Math.min(day.length - 2, into.findLastIndex((v) => v > 0 && v < 1) - 1 >= 0 ? into.findLastIndex((v) => v > 0 && v < 1) - 1 : into.filter((v) => v >= 1).length - 1);
    const k = i < 0 ? 0 : into[i + 1], from = Math.max(0, i);
    const mix = (a: number, b: number) => a + (b - a) * k;
    if (time.current) time.current.textContent = clock(mix(minutes(day[from].start), minutes(day[from + 1].start)));
    line.current?.setAttribute("stroke-dashoffset", String(map.total - mix(map.upTo[from], map.upTo[from + 1])));
    me.current?.setAttribute("cx", String(mix(map.at[from][0], map.at[from + 1][0])));
    me.current?.setAttribute("cy", String(mix(map.at[from][1], map.at[from + 1][1])));
  };
  const source = calm ? scrollYProgress : eased;
  useMotionValueEvent(source, "change", draw);
  useEffect(() => { draw(source.get()); });

  const points = map.at.map((p) => p.join()).join(" ");
  return (
    <section ref={box} aria-label={`A day in ${city}`} className="on-photo relative bg-[#25292b]" style={{ height: `${day.length * 125}svh` }}>
      <div className="sticky top-0 isolate h-svh overflow-hidden">
        {day.map((s, i) => (
          <div key={s.id} ref={(e) => { shots.current[i] = e; }} className="absolute inset-0 -z-20 overflow-hidden" style={{ visibility: i ? "hidden" : "visible" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.small} srcSet={`${s.small} 960w, ${s.src} 1920w`} sizes="100vw" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover will-change-transform" />
          </div>
        ))}
        <div className="scrim pointer-events-none absolute inset-0 -z-10" />

        <div className="gutter absolute inset-x-0 top-0 flex items-start justify-between gap-6 pt-6 sm:pt-8">
          <h2 className="title text-[clamp(1.35rem,2.2vw,2rem)] [text-shadow:0_1px_16px_rgb(0_0_0/0.5)]">A day in {city}<span aria-hidden ref={time} className="display mt-1 block text-[clamp(3.4rem,8vw,7.5rem)] tabular-nums">{day[0].start}</span></h2>
          <svg viewBox="0 0 100 100" aria-hidden className="w-[clamp(6.5rem,17vw,15rem)] shrink-0 overflow-visible drop-shadow-[0_1px_8px_rgb(0_0_0/0.55)]" fill="none" stroke="#fff" strokeLinejoin="round" strokeLinecap="round">
            <polyline points={points} strokeWidth="1" opacity="0.5" />
            <polyline ref={line} points={points} strokeWidth="2" strokeDasharray={map.total} strokeDashoffset={map.total} />
            {map.at.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="#25292b" strokeWidth="1.2" />)}
            <circle ref={me} cx={map.at[0][0]} cy={map.at[0][1]} r="4" fill="#fff" stroke="none" />
          </svg>
        </div>

        <ol className="gutter absolute inset-x-0 bottom-24 sm:bottom-10 [&>li]:absolute [&>li]:bottom-0 [&>li]:left-[clamp(1rem,3.4vw,3.25rem)] [&>li]:right-[clamp(1rem,3.4vw,3.25rem)]">
          {day.map((s, i) => (
            <li key={s.id} ref={(e) => { texts.current[i] = e; }} style={{ opacity: i ? 0 : 1 }}>
              <h3 className={`display max-w-[16ch] text-balance pb-1 ${s.name.length > 22 ? "text-[clamp(2.1rem,4.6vw,4.6rem)]" : "text-[clamp(2.6rem,6.6vw,6.6rem)]"}`}><span className="sr-only">{s.start}, </span>{s.name}</h3>
              {s.why && <p className="mt-3 max-w-[46ch] text-lg leading-snug">{s.why}</p>}
              <p className="soft mt-3 max-w-[60ch] text-sm">{s.then && <>Then {s.then.name} at {s.then.start}. </>}Photo: <a className="link" href={s.href} target="_blank" rel="noreferrer">{s.credit}</a></p>
            </li>
          ))}
        </ol>
        <button className="btn absolute bottom-6 left-[clamp(1rem,3.4vw,3.25rem)] right-[clamp(1rem,3.4vw,3.25rem)] min-h-14 px-7 text-[1.05rem] sm:bottom-10 sm:left-auto" onClick={onPlan} disabled={busy}>{action}</button>
      </div>
    </section>
  );
}
