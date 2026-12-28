export type Point = { lat: number; lon: number };
const RAD = Math.PI / 180;

export function distanceKm(a: Point, b: Point) {
  const s =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Half an hour to climb and land, the rest at 850 km/h. */
export const flightHours = (km: number) => (km < 1 ? 0 : 0.5 + km / 850);

export function hoursText(hours: number) {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
}

/** The point on Earth where the sun is straight overhead. Good to about half a degree. */
export function sunPoint(date: Date): Point {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date.getTime() - start) / 86_400_000;
  const g = ((2 * Math.PI) / 365.25) * (day - 81);
  const equation = 9.87 * Math.sin(2 * g) - 7.53 * Math.cos(g) - 1.5 * Math.sin(g); // minutes
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  let lon = -15 * (hours - 12 + equation / 60);
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat: 23.44 * Math.sin(g), lon };
}

export function offsetMinutes(timeZone: string, at = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(at).map((x) => [x.type, +x.value]),
  );
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

export const localTime = (timeZone: string, at = new Date()) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(at);
