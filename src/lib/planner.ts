import { distanceKm, type Point } from "./geo";
import type { Day, Interest, Kind, Pace, Stop } from "./trip";

/** A real place from the travel guide. `fame` counts the Wikipedia languages that cover it. */
export type Place = Point & {
  id: string; name: string; kind: Kind; about: string; fame: number; page: string;
  price: string | null; hours: string | null; address: string | null; url: string | null; image: string | null;
};

const bare = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)|,.*$/g, "").replace(/\b(the|temple|shrine|church|cathedral|castle|palace|museum|park|garden|gardens|of|and)\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");

/** Drops second listings of one place, such as "Kinkaku-ji" and "Kinkaku-ji Temple", or two names over one photo. The first in the list wins. */
export function withoutTwins(list: Place[]): Place[] {
  const seen = new Map<string, Place[]>(), kept: { key: string; p: Place }[] = [];
  return list.filter((p) => {
    const keys = [bare(p.name) || p.name, ...(p.image ? [`photo ${p.image}`] : [])];
    if (keys.some((k) => seen.get(k)?.some((s) => distanceKm(s, p) < 0.6))) return false;
    // "Holyrood Palace" and "Abbey and Palace of Holyroodhouse": one name inside the other, on the same spot.
    const key = keys[0], inside = (a: string, b: string) => a.length >= 6 && b.includes(a);
    if (kept.some((k) => k.p.kind === p.kind && (inside(k.key, key) || inside(key, k.key)) && distanceKm(k.p, p) < 0.2)) return false;
    kept.push({ key, p });
    for (const k of keys) seen.set(k, [...(seen.get(k) ?? []), p]);
    return true;
  });
}

const WORDS: Record<Interest, RegExp> = {
  Culture: /temple|shrine|church|cathedral|mosque|monaster|palace|castle|fort|historic|monument|old town|ruin|heritage|square|tower|theat|opera|architect/i,
  Museums: /museum|gallery|exhibit|collection|\bart\b/i,
  Nature: /park|garden|beach|mountain|hill|lake|river|forest|island|waterfall|viewpoint|hik|trail|botanic|wildlife|zoo|aquarium/i,
  Food: /food|market|tasting|cook|cuisine|bakery|café|cafe|wine/i,
  Nightlife: /night|\bbar\b|\bclub\b|live music|jazz|cocktail|\bpub\b/i,
  Shopping: /market|shop|mall|bazaar|souvenir|boutique|store/i,
};
const PER_DAY: Record<Pace, number> = { Easy: 3, Steady: 4, Packed: 6 };

export function worth(p: Place, interests: readonly Interest[]) {
  const text = `${p.name} ${p.about}`;
  let w = 1 + Math.log2(1 + p.fame) * 1.5 + (p.image ? 1 : 0) + Math.min(1, p.about.length / 300);
  for (const i of interests) if (WORDS[i].test(p.name)) w += 2.4; else if (WORDS[i].test(text)) w += 1.1;
  if (p.kind === "buy") w += interests.includes("Shopping") ? 2 : -2.5;
  return w;
}

export const stay = (p: Pick<Place, "kind" | "name" | "about">) => {
  if (p.kind === "eat") return 75;
  if (p.kind === "drink") return 60;
  if (/museum|gallery|palace|castle|zoo|aquarium/i.test(p.name)) return 110;
  if (p.kind === "do") return 120;
  if (/park|garden|beach|old town|market|island/i.test(p.name)) return 80;
  return 55;
};

/** Minutes between two places: on foot when it's close, by public transport when it isn't. */
export function travel(a: Point, b: Point) {
  const km = distanceKm(a, b) * 1.3;
  return km < 2 ? { minutes: Math.round((km / 4.8) * 60), walk: true, km } : { minutes: Math.round(10 + (km / 20) * 60), walk: false, km };
}

const toClock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
const five = (m: number) => Math.ceil(m / 5) * 5;

/** Gives every stop a start time that leaves room to get there. Meals wait for a sensible hour. */
export function schedule(stops: Stop[], begin = 9 * 60 + 30): Stop[] {
  let now = begin;
  let meals = 0;
  return stops.map((s, i) => {
    if (i > 0) now += travel(stops[i - 1], s).minutes;
    if (s.kind === "eat") {
      const early = meals === 0 && now < 16 * 60 ? 12 * 60 : 18 * 60 + 30;
      if (i > 0) now = Math.max(now, early);
      meals++;
    }
    if (s.kind === "drink" && i > 2) now = Math.max(now, 19 * 60);
    now = five(now);
    const start = toClock(Math.min(now, 23 * 60 + 45));
    now += s.minutes;
    return { ...s, start };
  });
}

/** Shortest walk through the stops, starting from whichever end suits. Days are small, so trying swaps is enough. */
export function shortestOrder<T extends Point>(stops: T[]): T[] {
  if (stops.length < 3) return stops;
  const length = (o: T[]) => o.reduce((n, s, i) => (i ? n + distanceKm(o[i - 1], s) : 0), 0);
  let best = stops;
  for (const start of stops) {
    const left = stops.filter((s) => s !== start);
    let order = [start];
    while (left.length) {
      const from = order.at(-1)!;
      let k = 0;
      for (let i = 1; i < left.length; i++) if (distanceKm(from, left[i]) < distanceKm(from, left[k])) k = i;
      order.push(left.splice(k, 1)[0]);
    }
    for (let improved = true; improved; ) {
      improved = false;
      for (let i = 0; i < order.length - 1; i++) for (let j = i + 1; j < order.length; j++) {
        const next = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        if (length(next) < length(order) - 1e-9) { order = next; improved = true; }
      }
    }
    if (length(order) < length(best) - 1e-9) best = order;
  }
  return best;
}

export const firstLines = (raw: string, max = 260) => {
  const text = raw.charAt(0).toUpperCase() + raw.slice(1);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
  return end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

export const toStop = (p: Place, cost: number | null): Stop => ({
  id: p.id, name: p.name, kind: p.kind, lat: p.lat, lon: p.lon, start: "09:30", minutes: stay(p), cost, why: firstLines(p.about),
  price: p.price ?? undefined, hours: p.hours ?? undefined, address: p.address ?? undefined, url: p.url ?? undefined, image: p.image ?? undefined,
});

type Options = { days: number; city: number; cityName: string; interests: readonly Interest[]; pace: Pace; cost: (p: Place) => number | null };

/** Builds the days of one city by hand: famous places first, each day kept to one part of town. */
export function planCity(places: Place[], centre: Point, o: Options): Day[] {
  const near = places.filter((p) => distanceKm(p, centre) < 40 && p.name.trim().toLowerCase() !== o.cityName.toLowerCase()); // the city itself is not a stop
  const rank = new Map(near.map((p) => [p, worth(p, o.interests) - distanceKm(p, centre) * 0.09]));
  const byRank = (a: Place, b: Place) => rank.get(b)! - rank.get(a)!;
  const sights = near.filter((p) => p.kind === "see" || p.kind === "do" || (p.kind === "buy" && o.interests.includes("Shopping"))).sort(byRank);
  const perDay = PER_DAY[o.pace];
  const pool = sights.slice(0, Math.ceil(o.days * perDay * 1.5));
  const used = new Set<Place>();

  /** The best day that could be built around one place, and how good it is. */
  const around = (seed: Place) => {
    const group = [seed];
    let score = rank.get(seed)!;
    while (group.length < perDay) {
      let best: Place | null = null, gain = -Infinity;
      for (const p of pool) {
        if (used.has(p) || group.includes(p)) continue;
        const s = rank.get(p)! - Math.min(...group.map((g) => distanceKm(g, p))) * 2.6;
        if (s > gain) { gain = s; best = p; }
      }
      if (!best || distanceKm(best, seed) > 18) break;
      group.push(best);
      score += gain;
    }
    return { group, score };
  };
  const groups = Array.from({ length: o.days }, () => {
    const free = pool.filter((p) => !used.has(p));
    const seeds = free.length ? free.slice(0, 10) : sights.filter((p) => !used.has(p)).slice(0, 1);
    const best = seeds.map(around).reduce<ReturnType<typeof around> | null>((x, y) => (x && x.score >= y.score ? x : y), null);
    best?.group.forEach((p) => used.add(p));
    return best?.group ?? [];
  });

  const nearest = (kinds: Kind[], at: Point, test: RegExp | null = null) => {
    let best: Place | null = null, score = Infinity;
    for (const p of near) {
      if (used.has(p) || !kinds.includes(p.kind) || (test && !test.test(`${p.name} ${p.about}`))) continue;
      const s = distanceKm(p, at) - worth(p, o.interests) * 0.12;
      if (s < score) { score = s; best = p; }
    }
    if (best && distanceKm(best, at) < 12) { used.add(best); return best; }
    return null;
  };

  return groups.map((group) => {
    const path = shortestOrder(group);
    const half = Math.max(1, Math.ceil(path.length / 2));
    const out = [...path];
    if (path.length) {
      const lunch = nearest(["eat"], path[half - 1]);
      if (lunch) out.splice(half, 0, lunch);
      const dinner = nearest(["eat"], out.at(-1)!);
      if (dinner) out.push(dinner);
      if (o.interests.includes("Nightlife")) {
        const bar = nearest(["drink"], out.at(-1)!, /bar|club|pub|cocktail|beer|wine|music/i);
        if (bar) out.push(bar);
      }
    }
    return { title: group[0] ? titleFor(group, o.cityName) : `A free day in ${o.cityName}`, city: o.city, stops: schedule(out.map((p) => toStop(p, o.cost(p)))) };
  });
}

function titleFor(group: Place[], city: string) {
  const [a, b] = [...group].sort((x, y) => y.fame - x.fame).map((p) => p.name.replace(/\s*\(.*?\)/g, ""));
  const full = b ? `${a} and ${b}` : a;
  return full.length <= 60 ? full : a.length <= 60 ? a : `Around ${city}`;
}
