import { distanceKm, type Point } from "./geo";

export type City = Point & { name: string; country: string; iso: string; tz: string; code: string };
type Row = [string, string, string, number, number, number, string, string];
export type KnownCity = City & { people: number };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let loading: Promise<KnownCity[]> | null = null;

export function loadCities() {
  loading ??= fetch("/world/cities.json")
    .then((r) => r.json())
    .then((rows: Row[]) => rows.map(([name, country, iso, lat, lon, people, tz, code]) => ({ name, country, iso, lat, lon, people, tz, code })));
  loading.catch(() => (loading = null));
  return loading;
}

export function searchCities(cities: KnownCity[], text: string, limit = 6): KnownCity[] {
  const q = fold(text.trim());
  if (!q) return [];
  const exact: KnownCity[] = [];
  const starts: KnownCity[] = [];
  const country: KnownCity[] = [];
  for (const c of cities) {
    if (fold(c.name) === q) exact.push(c);
    else if (fold(c.name).startsWith(q)) starts.push(c);
    else if (q.length > 2 && (fold(c.country).startsWith(q) || fold(c.name).includes(` ${q}`))) country.push(c);
  }
  return [...exact, ...starts, ...country].slice(0, limit);
}

export function nearestCity(cities: KnownCity[], p: Point, bigFirst = 0) {
  let best = cities[0];
  let score = Infinity;
  for (const c of cities) {
    if (Math.abs(c.lat - p.lat) > 30) continue;
    const s = distanceKm(c, p) - bigFirst * Math.log10(1 + c.people);
    if (s < score) { score = s; best = c; }
  }
  return best;
}

/** A sensible starting city, from the device's time zone rather than its location. */
export const homeCity = (cities: KnownCity[]) => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Calcutta", "Kolkata");
  return cities.find((c) => c.tz === tz) ?? cities.find((c) => c.name === "London")!;
};

/** Places too small for our list, such as villages and islands. */
export async function searchAnywhere(text: string, cities: KnownCity[]): Promise<City[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(text)}`;
  const { results = [] } = await fetch(url, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
  return (results as { name: string; country?: string; country_code?: string; latitude: number; longitude: number; timezone?: string }[])
    .filter((r) => r.country && r.timezone)
    .map((r) => {
      const at = { lat: r.latitude, lon: r.longitude };
      return { ...at, name: r.name, country: r.country!, iso: r.country_code ?? "", tz: r.timezone!, code: nearestCity(cities, at).code };
    });
}
